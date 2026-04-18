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

