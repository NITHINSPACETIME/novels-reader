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
