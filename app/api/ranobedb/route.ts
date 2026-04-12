import { NextResponse } from "next/server";

const CACHE_TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
const HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(48, Math.max(12, Number(searchParams.get("limit")) || 24));
  const query = (searchParams.get("q") || "").trim();
  const rl = searchParams.get("rl") === "all" ? "" : "en";

  const upstream = new URL("https://ranobedb.org/api/v0/series");
  upstream.searchParams.set("page", String(page));
  upstream.searchParams.set("limit", String(limit));
  if (rl) upstream.searchParams.set("rl", rl);
  if (query) upstream.searchParams.set("q", query);

  const key = upstream.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return NextResponse.json(hit.data, { headers: HEADERS });
  }

  try {
    let task = inflight.get(key);
    if (!task) {
      task = fetch(key, {
        next: { revalidate: 3600 },
        headers: { Accept: "application/json" },
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`RanobeDB HTTP ${res.status}`);
          const d = await res.json();
          const items = (Array.isArray(d?.series) ? d.series : [])
            .filter((s: { hidden?: boolean }) => !s.hidden)
            .map((s: {
              id: number;
              title?: string;
              romaji?: string;
              romaji_orig?: string;
              title_orig?: string;
              lang?: string;
              olang?: string;
              c_num_books?: number;
              volumes?: { count?: number };
              c_start_date?: number;
              c_end_date?: number;
              book?: { image?: { filename?: string; nsfw?: boolean } | null };
            }) => {
              const img = s.book?.image;
              return {
                id: `rdb-${s.id}`,
                ranobeId: s.id,
                title: s.title || s.romaji || s.romaji_orig || s.title_orig || `Series #${s.id}`,
                romaji: s.romaji_orig || s.romaji || null,
                nativeTitle: s.title_orig || null,
                lang: s.lang || "en",
                olang: s.olang || "ja",
                volumes: Number(s.c_num_books ?? s.volumes?.count ?? 1) || 1,
                startDate: s.c_start_date && s.c_start_date < 99990000 ? s.c_start_date : null,
                endDate: s.c_end_date && s.c_end_date < 99990000 ? s.c_end_date : null,
                cover: img?.filename && !img.nsfw ? `https://images.ranobedb.org/${img.filename}` : null,
              };
            });
          const payload = {
            items,
            count: Number(d?.count || items.length),
            page: Number(d?.currentPage || page),
            totalPages: Number(d?.totalPages || 1),
          };
          cache.set(key, { ts: Date.now(), data: payload });
          return payload;
        })
        .finally(() => {
          inflight.delete(key);
        });
      inflight.set(key, task);
    }

    const data = await task;
    return NextResponse.json(data, { headers: HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upstream error", items: [], count: 0, page, totalPages: 1 },
      { status: 502 }
    );
  }
}
