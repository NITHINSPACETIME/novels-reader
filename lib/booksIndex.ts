"use client";

import "react";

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

const TTL_MS = 24 * 60 * 60 * 1000;
const pageCache = new Map<string, BookPageResult>();
const pageInflight = new Map<string, Promise<BookPageResult>>();
const itemCache = new Map<string, BookIndexItem | null>();

/** Live paginated metadata lookup from Gutendex (metadata only; zero book prose fetched). */
export async function fetchBooksPage(opts: { page?: number; query?: string; topic?: string } = {}): Promise<BookPageResult> {
  const page = Math.max(1, opts.page || 1);
  const query = (opts.query || "").trim();
  const topic = (opts.topic || "").trim();
  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set("q", query);
  if (topic) params.set("topic", topic);

  const key = params.toString();
  const mem = pageCache.get(key);
  if (mem) return mem;

  const storageKey = `nr_bk_${key}`;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { ts: number; data: BookPageResult } | null;
      if (saved && Date.now() - saved.ts < TTL_MS && saved.data) {
        pageCache.set(key, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }

  const inflight = pageInflight.get(key);
  if (inflight) return inflight;

  const task = fetch(`/api/books?${key}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as BookPageResult;
      for (const it of data.items) itemCache.set(it.id, it);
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
  try {
    const res = await fetch(`/api/books/${num}`);
    if (!res.ok) return null;
    const mapped = (await res.json()) as BookIndexItem;
    itemCache.set(id, mapped);
    return mapped;
  } catch {
    return null;
  }
}
