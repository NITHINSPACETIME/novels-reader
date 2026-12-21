"use client";

export interface BookIndexItem {
  id: string;
  pgId: number;
  title: string;
  author: string;
  authors?: Array<{ name: string; birthYear: number | null; deathYear: number | null }>;
  summary?: string;
  languages?: string[];
  subjects?: string[];
  bookshelves?: string[];
  year: string;
  genre: string;
  popularity: number;
  cover: string;
  externalUrl: string;
}

export interface BookPageResult {
  items: BookIndexItem[];
  count: number;
  page: number;
  hasNext: boolean;
}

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

function mapGutendexBook(b: GutendexBook): BookIndexItem {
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

const TTL_MS = 24 * 60 * 60 * 1000;
const pageCache = new Map<string, BookPageResult>();
const pageInflight = new Map<string, Promise<BookPageResult>>();
const itemCache = new Map<string, BookIndexItem | null>();

/** Direct browser-CORS metadata lookup from Gutendex (metadata only; zero book prose fetched). */
export async function fetchBooksPage(opts: { page?: number; query?: string; topic?: string } = {}): Promise<BookPageResult> {
  const page = Math.max(1, opts.page || 1);
  const query = (opts.query || "").trim();
  const topic = (opts.topic || "").trim();

  const upstream = new URL("https://gutendex.com/books/");
  upstream.searchParams.set("page", String(page));
  upstream.searchParams.set("sort", "popular");
  if (query) upstream.searchParams.set("search", query);
  if (topic) upstream.searchParams.set("topic", topic);

  const key = upstream.toString();
  const mem = pageCache.get(key);
  if (mem) return mem;

  const storageKey = `nr_bk_${page}_${query}_${topic}`;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { ts: number; data: BookPageResult } | null;
      if (saved && Date.now() - saved.ts < TTL_MS && saved.data) {
        for (const it of saved.data.items) itemCache.set(it.id, it);
        pageCache.set(key, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }

  const inflight = pageInflight.get(key);
  if (inflight) return inflight;

  const task = fetch(key, { headers: { Accept: "application/json" } })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const d = await res.json();
      const items = (Array.isArray(d?.results) ? d.results : []).map(mapGutendexBook);
      const data: BookPageResult = {
        items,
        count: Number(d?.count || items.length),
        page,
        hasNext: Boolean(d?.next),
      };
      for (const it of items) itemCache.set(it.id, it);
      pageCache.set(key, data);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          /* ignore */
        }
      }
      return data;
    })
    .catch(() => ({ items: [], count: 0, page, hasNext: false }))
    .finally(() => {
      pageInflight.delete(key);
    });

  pageInflight.set(key, task);
  return task;
}

export async function lookupBookMetadata(id: string): Promise<BookIndexItem | null> {
  if (itemCache.has(id)) return itemCache.get(id) ?? null;
  const num = Number(id.replace(/^pg-/, ""));
  if (!Number.isInteger(num) || num <= 0) return null;
  const storageKey = `nr_bk_item_${num}`;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { ts: number; data: BookIndexItem } | null;
      if (saved && Date.now() - saved.ts < TTL_MS && saved.data) {
        itemCache.set(id, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }
  try {
    const res = await fetch(`https://gutendex.com/books/${num}`, { headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    const raw = (await res.json()) as GutendexBook;
    if (!raw?.id) return null;
    const mapped = mapGutendexBook(raw);
    itemCache.set(id, mapped);
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data: mapped }));
      } catch {
        /* ignore */
      }
    }
    return mapped;
  } catch {
    return null;
  }
}
