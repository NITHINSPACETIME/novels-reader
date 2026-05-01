"use client";

export interface ReadingHistoryItem {
  id: string;
  kind: "novel" | "book";
  title: string;
  subtitle: string;
  href: string;
  seriesHref: string;
  cover: string;
  chapterIndex: number;
  scrollPct: number;
  lastRead: string;
}

export interface LibrarySnapshot {
  recent: ReadingHistoryItem[];
  seriesStarted: number;
  chaptersRead: number;
  bookmarks: string[];
  streak: number;
  readToday: boolean;
  week: boolean[];
}

const HISTORY_KEY = "nr_reading_history_v1";
const BOOKMARKS_KEY = "nr_bookmarks_v1";
const THEME_KEY = "nr_theme_v1";
const READER_PREFS_KEY = "nr_reader_prefs_v1";

function dayKey(t: number): string {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function getReadingHistory(): ReadingHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function upsertReadingHistory(item: Omit<ReadingHistoryItem, "lastRead">): void {
  if (typeof window === "undefined") return;
  const now = new Date().toISOString();
  const prev = getReadingHistory().filter((x) => x.id !== item.id);
  const next = [{ ...item, lastRead: now }, ...prev].slice(0, 50);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("nr-history-updated"));
  } catch {
    /* quota/private mode */
  }
}

export function getBookmarks(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

