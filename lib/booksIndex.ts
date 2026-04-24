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
