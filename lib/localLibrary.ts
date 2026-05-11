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

export const DEFAULT_READER_PREFS: ReaderPrefs = {
  theme: "dark",
  font: "lora",
  fontSize: 19,
  lineHeight: 1.85,
  letterSpacing: 0,
  paragraphSpacing: 1.25,
  maxWidth: 760,
  align: "left",
  indent: false,
  dropCaps: true,
  hyphenate: false,
  toolbarStyle: "floating",
};

export interface LocalProfile {
  displayName: string;
  username: string;
  bio: string;
  avatarUrl: string;
  bannerGradient: string;
  joinedAt: string;
}

export const BANNER_PRESETS = [
  { id: "aurora", label: "Aurora", css: "linear-gradient(135deg, #1e1b4b 0%, #312e81 35%, #581c87 70%, #0f172a 100%)" },
  { id: "ocean", label: "Ocean", css: "linear-gradient(135deg, #0c4a6e 0%, #0369a1 40%, #1d4ed8 75%, #0f172a 100%)" },
  { id: "sakura", label: "Sakura", css: "linear-gradient(135deg, #831843 0%, #be185d 40%, #f472b6 80%, #1f1422 100%)" },
  { id: "forest", label: "Forest", css: "linear-gradient(135deg, #064e3b 0%, #047857 45%, #0f766e 80%, #0b1615 100%)" },
  { id: "amber", label: "Sunset", css: "linear-gradient(135deg, #7c2d12 0%, #b45309 45%, #9333ea 85%, #19131c 100%)" },
];

const PROFILE_KEY = "nr_profile_v1";
const LIKES_KEY = "nr_likes_v1";
const RATINGS_KEY = "nr_ratings_v1";

export const DEFAULT_LOCAL_PROFILE: LocalProfile = {
  displayName: "Reader",
  username: "reader",
  bio: "Tracking light novels and public-domain books locally in this browser.",
  avatarUrl: "",
  bannerGradient: BANNER_PRESETS[0].css,
  joinedAt: "2026-01-01",
};

export function getLocalProfile(): LocalProfile {
  if (typeof window === "undefined") return DEFAULT_LOCAL_PROFILE;
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
    return { ...DEFAULT_LOCAL_PROFILE, ...raw };
  } catch {
    return DEFAULT_LOCAL_PROFILE;
  }
}

export function saveLocalProfile(next: LocalProfile): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("nr-profile-updated"));
  } catch {
    /* ignore */
  }
}

export function clearReadingHistory(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(HISTORY_KEY);
    window.dispatchEvent(new Event("nr-history-updated"));
  } catch {
    /* ignore */
  }
}

export function getChapterLike(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const map = JSON.parse(localStorage.getItem(LIKES_KEY) || "{}");
    return Boolean(map[key]);
  } catch {
    return false;
  }
}

export function toggleChapterLike(key: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    const map = JSON.parse(localStorage.getItem(LIKES_KEY) || "{}");
    const next = !map[key];
    map[key] = next;
    localStorage.setItem(LIKES_KEY, JSON.stringify(map));
    return next;
  } catch {
    return false;
  }
}

export function getChapterRating(key: string): number {
  if (typeof window === "undefined") return 0;
  try {
    const map = JSON.parse(localStorage.getItem(RATINGS_KEY) || "{}");
    return Number(map[key]) || 0;
  } catch {
    return 0;
  }
}

export function setChapterRating(key: string, stars: number): void {
  if (typeof window === "undefined") return;
  try {
    const map = JSON.parse(localStorage.getItem(RATINGS_KEY) || "{}");
    map[key] = stars;
    localStorage.setItem(RATINGS_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function getReaderPrefs(): ReaderPrefs {
  if (typeof window === "undefined") return DEFAULT_READER_PREFS;
  try {
    const saved = JSON.parse(localStorage.getItem(READER_PREFS_KEY) || "{}");
    return { ...DEFAULT_READER_PREFS, ...saved };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function saveReaderPrefs(prefs: ReaderPrefs): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(READER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    /* ignore */
  }
}
