import { NextResponse } from "next/server";
import { formatRanobeDate, type RanobeDetail } from "@/lib/ranobedb";

export const revalidate = 86400;

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const serverCache = new Map<number, { ts: number; data: RanobeDetail }>();
const inflight = new Map<number, Promise<RanobeDetail | null>>();
const RESPONSE_HEADERS = {
  "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const numId = Number(String(id).replace(/^rdb-/, ""));
  if (!Number.isInteger(numId) || numId <= 0) {
    return NextResponse.json({ error: "Invalid RanobeDB series id" }, { status: 400 });
  }

  const cached = serverCache.get(numId);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return NextResponse.json(cached.data, { headers: RESPONSE_HEADERS });
  }

  try {
    let task = inflight.get(numId);
    if (!task) {
      task = (async () => {
        const res = await fetch(`https://ranobedb.org/api/v0/series/${numId}`, {
          next: { revalidate: 86400 },
          headers: { Accept: "application/json" },
        });
        if (!res.ok) return null;
        const data = await res.json();
        const s = data?.series;
        if (!s) return null;

        const rawStaff: Array<{ name?: string; romaji?: string | null; role_type?: string; lang?: string | null }> =
          Array.isArray(s.staff) ? s.staff : [];
        const staffDetails = rawStaff
          .filter((p) => p?.name)
          .map((p) => ({
            name: String(p.name).trim(),
            romaji: p.romaji ? String(p.romaji).trim() : null,
            role: String(p.role_type || "staff"),
            lang: p.lang ? String(p.lang) : null,
          }));

        const displayStaff = (role: string) =>
          Array.from(
            new Set(
              staffDetails
                .filter((p) => p.role === role)
                .map((p) => p.romaji || p.name)
            )
          );

        const rawPubs: Array<{ name?: string; romaji?: string | null; publisher_type?: string; lang?: string }> =
          Array.isArray(s.publishers) ? s.publishers : [];
        const publisherDetails = rawPubs
          .filter((p) => p?.name)
          .map((p) => ({
            name: String(p.name).trim(),
            romaji: p.romaji ? String(p.romaji).trim() : null,
            type: String(p.publisher_type || "publisher"),
            lang: String(p.lang || "ja"),
          }));

        const tags = Array.from(
          new Set(
            (Array.isArray(s.tags) ? s.tags : [])
              .map((t: { name?: string }) => t?.name?.trim())
              .filter(Boolean) as string[]
          )
        ).map((t) => t.replace(/\b\w/g, (c) => c.toUpperCase()));

        const rawBooks = Array.isArray(s.books) ? s.books : [];
        const volumes = rawBooks
          .map((b: {
            id: number;
            title?: string;
            title_orig?: string;
            book_type?: string;
            c_release_date?: number;
            c_release_dates?: { en?: number; ja?: number };
            sort_order?: number;
            image?: { filename?: string; nsfw?: boolean } | null;
          }, i: number) => {
            const en = formatRanobeDate(b.c_release_dates?.en);
            const ja = formatRanobeDate(b.c_release_dates?.ja ?? b.c_release_date);
            return {
              id: b.id,
              title: b.title || b.title_orig || `Volume ${i + 1}`,
              titleOrig: b.title_orig || null,
              bookType: b.book_type || "main",
              releaseDate: en || ja,
              releaseDateEn: en,
              releaseDateJa: ja,
              sortOrder: Number(b.sort_order ?? i + 1),
              cover: b.image?.filename && !b.image?.nsfw ? `https://images.ranobedb.org/${b.image.filename}` : null,
            };
          })
          .sort((a: { sortOrder: number }, b: { sortOrder: number }) => a.sortOrder - b.sortOrder);

