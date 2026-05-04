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

export function toggleBookmark(id: string): boolean {
  if (typeof window === "undefined") return false;
  const set = new Set(getBookmarks());
  const added = !set.has(id);
  if (added) set.add(id);
  else set.delete(id);
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(Array.from(set)));
    window.dispatchEvent(new Event("nr-bookmarks-updated"));
  } catch {
    /* ignore */
  }
  return added;
}

export function computeLibrarySnapshot(): LibrarySnapshot {
  const history = getReadingHistory();
  const bookmarks = getBookmarks();
  const days = new Set<string>();
  for (const h of history) {
    const t = Date.parse(h.lastRead || "");
    if (Number.isFinite(t)) days.add(dayKey(t));
  }
  const now = new Date();
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const readToday = days.has(dayKey(cursor.getTime()));
  const week: boolean[] = [];
  for (let back = 6; back >= 0; back--) {
    const d = new Date(cursor);
    d.setDate(d.getDate() - back);
    week.push(days.has(dayKey(d.getTime())));
  }
  if (!readToday) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor.getTime())) && streak < 3650) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    recent: history.slice(0, 3),
    seriesStarted: history.length,
    chaptersRead: history.reduce((acc, h) => acc + Math.max(1, h.chapterIndex || 1), 0),
    bookmarks,
    streak,
    readToday,
    week,
  };
}

export function getSavedTheme(): string {
  if (typeof window === "undefined") return "dark";
  try {
    return localStorage.getItem(THEME_KEY) || "dark";
  } catch {
    return "dark";
  }
}

export function saveTheme(theme: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* ignore */
  }
}

export interface ReaderPrefs {
  theme: string;
  font: "lora" | "playfair" | "sans" | "serif";
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  paragraphSpacing: number;
  maxWidth: number;
  align: "left" | "justify";
  indent: boolean;
  dropCaps: boolean;
  hyphenate: boolean;
  toolbarStyle: "floating" | "rail" | "classic";
}
