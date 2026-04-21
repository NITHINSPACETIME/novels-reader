import { NextResponse } from "next/server";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
const HEADERS = {
  "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
};

interface GutendexBook {
  id: number;
  title?: string;
  authors?: Array<{ name?: string; birth_year?: number | null; death_year?: number | null }>;
  summaries?: string[];
  languages?: string[];
  subjects?: string[];
  bookshelves?: string[];
  download_count?: number;
  formats?: Record<string, string>;
}

export function mapGutendexBook(b: GutendexBook) {
  const author = b.authors?.[0]?.name || "Unknown";
  const genre =
    (b.bookshelves?.[0] || b.subjects?.[0] || "Classic")
      .replace(/^Browsing:\s*/i, "")
      .replace(/^Category:\s*/i, "")
      .split("--")[0]
      .trim() || "Classic";
  return {
    id: `pg-${b.id}`,
    pgId: b.id,
    title: b.title || `Book #${b.id}`,
    author,
    authors: (b.authors || []).map((a) => ({
      name: a.name || "Unknown",
      birthYear: a.birth_year ?? null,
      deathYear: a.death_year ?? null,
    })),
    summary: b.summaries?.[0] || "",
    languages: b.languages || [],
    subjects: b.subjects || [],
    bookshelves: (b.bookshelves || []).map((s) => s.replace(/^Browsing:\s*/i, "").replace(/^Category:\s*/i, "")),
    year: b.authors?.[0]?.birth_year ? String(b.authors[0].birth_year) : "—",
    genre,
    popularity: Number(b.download_count || 0),
    cover: b.formats?.["image/jpeg"] || `https://www.gutenberg.org/cache/epub/${b.id}/pg${b.id}.cover.medium.jpg`,
    externalUrl: `https://www.gutenberg.org/ebooks/${b.id}`,
  };
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const query = (searchParams.get("q") || "").trim();
  const topic = (searchParams.get("topic") || "").trim();

  const upstream = new URL("https://gutendex.com/books/");
  upstream.searchParams.set("page", String(page));
  upstream.searchParams.set("sort", "popular");
  if (query) upstream.searchParams.set("search", query);
  if (topic) upstream.searchParams.set("topic", topic);

  const key = upstream.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return NextResponse.json(hit.data, { headers: HEADERS });
  }

  try {
    let task = inflight.get(key);
    if (!task) {
      task = fetch(key, {
        next: { revalidate: 86400 },
        headers: { Accept: "application/json" },
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`Gutendex HTTP ${res.status}`);
          const d = await res.json();
          const items = (Array.isArray(d?.results) ? d.results : []).map(mapGutendexBook);
          const payload = {
            items,
            count: Number(d?.count || items.length),
            page,
            hasNext: Boolean(d?.next),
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
      { error: err instanceof Error ? err.message : "Upstream error", items: [], count: 0, page, hasNext: false },
      { status: 502 }
    );
  }
}
