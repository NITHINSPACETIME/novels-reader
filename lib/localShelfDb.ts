"use client";

import type { ParsedEpubBook } from "@/lib/localBookParser";

export type ShelfStatus = "reading" | "queued" | "finished" | "favorite";
export type LocalBookKind = "novel" | "book";
export type LocalBookFormat = "epub" | "pdf" | "txt" | "md";

export interface StoredLocalBook extends ParsedEpubBook {
  lastChapter: number;
  lastScrollPct: number;
  lastOpenedAt: string;
  shelf?: ShelfStatus;
  kind?: LocalBookKind;
  format?: LocalBookFormat;
  fileSizeBytes?: number;
  tags?: string[];
  rating?: number;
  notes?: string;
  readingSeconds?: number;
  wordsRead?: number;
  chaptersCompleted?: number[];
  completedAt?: string;
}

export interface LocalBookmark {
  id: string;
  bookId: string;
  bookTitle: string;
  chapterIndex: number;
  chapterTitle: string;
  scrollPct: number;
  quote?: string;
  note?: string;
  createdAt: string;
}

export interface LocalReadingSession {
  id: string; // YYYY-MM-DD (local date)
  date: string; // YYYY-MM-DD
  secondsRead: number;
  wordsRead: number;
  chaptersRead: number;
  bookIds: string[];
}

export interface LocalReaderStats {
  totalBooks: number;
  novelsCount: number;
  booksCount: number;
  readingCount: number;
  queuedCount: number;
  finishedCount: number;
  favoriteCount: number;
  totalWordsInShelf: number;
  totalWordsRead: number;
  totalChaptersInShelf: number;
  totalChaptersCompleted: number;
  totalSecondsRead: number;
  todaySecondsRead: number;
  todayWordsRead: number;
  totalBookmarks: number;
  ratedCount: number;
  averageRating: number;
  streak: number;
  longestStreak: number;
  readToday: boolean;
  week: Array<{ date: string; label: string; seconds: number; active: boolean }>;
  heatmap: Array<{ date: string; seconds: number; level: 0 | 1 | 2 | 3 | 4 }>;
  formatCounts: Record<LocalBookFormat, number>;
  finishedThisYear: number;
  recentBooks: StoredLocalBook[];
}

export interface LocalBackupPayload {
  version: 2;
  exportedAt: string;
  profile?: Record<string, unknown>;
  progress: Array<{
    id: string;
    title: string;
    author: string;
    shelf?: ShelfStatus;
    kind?: LocalBookKind;
    tags?: string[];
    rating?: number;
    notes?: string;
    lastChapter: number;
    lastScrollPct: number;
    lastOpenedAt: string;
    readingSeconds?: number;
    wordsRead?: number;
    chaptersCompleted?: number[];
    completedAt?: string;
  }>;
  bookmarks: LocalBookmark[];
  sessions: LocalReadingSession[];
}

const DB_NAME = "novels_reader_local_shelf_v1";
const STORE_BOOKS = "books";
const STORE_BOOKMARKS = "bookmarks";
const STORE_SESSIONS = "sessions";
const DB_VERSION = 2;

export const LOCAL_DATA_EVENT = "nr-local-shelf-updated";

function emitUpdate() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(LOCAL_DATA_EVENT));
  }
}

export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function inferBookFormat(fileName?: string, author?: string): LocalBookFormat {
  const low = (fileName || "").toLowerCase();
  if (low.endsWith(".pdf")) return "pdf";
  if (low.endsWith(".md")) return "md";
  if (low.endsWith(".txt")) return "txt";
  if (low.endsWith(".epub")) return "epub";
  if (author === "Local PDF") return "pdf";
  if (author === "Local Markdown") return "md";
  if (author === "Local Text") return "txt";
  return "epub";
}

export function inferBookKind(title: string, author: string, chapterCount: number): LocalBookKind {
  const hay = `${title} ${author}`.toLowerCase();
  if (
    /\b(vol\.?|volume|light novel|web novel|wn|ln|isekai|re:zero|cote|monogatari|mushoku|slime|overlord|sword art|classroom of the elite|apothecary|lord of the mysteries|shadow slave|orv|omniscient)\b/.test(
      hay
    )
  ) {
    return "novel";
  }
  if (chapterCount > 0 && chapterCount <= 20 && /\b(arc|part|side story|prologue|epilogue)\b/.test(hay)) {
    return "novel";
  }
  return "book";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_BOOKS)) {
        db.createObjectStore(STORE_BOOKS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_BOOKMARKS)) {
        const bmStore = db.createObjectStore(STORE_BOOKMARKS, { keyPath: "id" });
        bmStore.createIndex("bookId", "bookId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function normalizeBook(raw: StoredLocalBook): StoredLocalBook {
  const format = raw.format || inferBookFormat(undefined, raw.author);
  const kind = raw.kind || inferBookKind(raw.title, raw.author, raw.chapters?.length || 0);
  return {
    ...raw,
    shelf: raw.shelf || "reading",
    format,
    kind,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    readingSeconds: raw.readingSeconds || 0,
    wordsRead: raw.wordsRead || 0,
    chaptersCompleted: Array.isArray(raw.chaptersCompleted) ? raw.chaptersCompleted : [],
  };
}

export async function listLocalBooks(): Promise<StoredLocalBook[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, "readonly");
    const req = tx.objectStore(STORE_BOOKS).getAll();
    req.onsuccess = () => {
      const rows = ((req.result as StoredLocalBook[]) || []).map(normalizeBook);
      rows.sort((a, b) => Date.parse(b.lastOpenedAt || b.importedAt) - Date.parse(a.lastOpenedAt || a.importedAt));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function getLocalBook(id: string): Promise<StoredLocalBook | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, "readonly");
    const req = tx.objectStore(STORE_BOOKS).get(id);
    req.onsuccess = () => resolve(req.result ? normalizeBook(req.result as StoredLocalBook) : null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalBook(
  book: ParsedEpubBook,
  meta?: { fileName?: string; fileSizeBytes?: number; kind?: LocalBookKind }
): Promise<{ stored: StoredLocalBook; duplicate: boolean }> {
  const existing = await listLocalBooks().catch(() => []);
  const dup = existing.find(
    (x) =>
      x.title.trim().toLowerCase() === book.title.trim().toLowerCase() &&
      x.author.trim().toLowerCase() === book.author.trim().toLowerCase() &&
      Math.abs(x.totalWords - book.totalWords) < 50
  );
  if (dup) return { stored: dup, duplicate: true };
  const stored: StoredLocalBook = normalizeBook({
    ...book,
    lastChapter: 1,
    lastScrollPct: 0,
    lastOpenedAt: new Date().toISOString(),
    shelf: "reading",
    format: inferBookFormat(meta?.fileName, book.author),
    kind: meta?.kind || inferBookKind(book.title, book.author, book.chapters.length),
    fileSizeBytes: meta?.fileSizeBytes,
    readingSeconds: 0,
    wordsRead: 0,
    chaptersCompleted: [],
    tags: [],
  });
  if (typeof window === "undefined" || !("indexedDB" in window)) return { stored, duplicate: false };
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, "readwrite");
    tx.objectStore(STORE_BOOKS).put(stored);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
  return { stored, duplicate: false };
}

export async function updateLocalBookProgress(
  id: string,
  chapter: number,
  scrollPct: number
): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, "readwrite");
    const store = tx.objectStore(STORE_BOOKS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as StoredLocalBook | undefined;
      if (!existing) return;
      store.put({
        ...existing,
        lastChapter: chapter,
        lastScrollPct: Math.max(0, Math.min(100, Math.round(scrollPct))),
        lastOpenedAt: new Date().toISOString(),
      });
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function updateLocalBookMeta(
  id: string,
  patch: Partial<Pick<StoredLocalBook, "title" | "author" | "shelf" | "kind" | "tags" | "rating" | "notes" | "completedAt">>
): Promise<StoredLocalBook | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  const db = await openDb();
  let updated: StoredLocalBook | null = null;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKS, "readwrite");
    const store = tx.objectStore(STORE_BOOKS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result as StoredLocalBook | undefined;
      if (!existing) return;
      const next: StoredLocalBook = normalizeBook({
        ...existing,
        ...patch,
        completedAt:
          patch.shelf === "finished"
            ? existing.completedAt || new Date().toISOString()
            : patch.shelf
            ? undefined
            : patch.completedAt ?? existing.completedAt,
      });
      updated = next;
      store.put(next);
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
  return updated;
}

export async function updateLocalBookShelf(id: string, shelf: ShelfStatus): Promise<void> {
  await updateLocalBookMeta(id, { shelf });
}

export async function markLocalChapterCompleted(
  bookId: string,
  chapterIndex: number,
  wordCount: number
): Promise<boolean> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return false;
  const db = await openDb();
  let newlyCompleted = false;
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_SESSIONS], "readwrite");
    const booksStore = tx.objectStore(STORE_BOOKS);
    const sessionsStore = tx.objectStore(STORE_SESSIONS);
    const getBookReq = booksStore.get(bookId);
    getBookReq.onsuccess = () => {
      const book = getBookReq.result as StoredLocalBook | undefined;
      if (!book) return;
      const done = new Set(Array.isArray(book.chaptersCompleted) ? book.chaptersCompleted : []);
      if (done.has(chapterIndex)) return;
      newlyCompleted = true;
      done.add(chapterIndex);
      const isAllDone = book.chapters?.length > 0 && done.size >= book.chapters.length;
      booksStore.put({
        ...book,
        chaptersCompleted: Array.from(done).sort((a, b) => a - b),
        wordsRead: (book.wordsRead || 0) + Math.max(0, wordCount),
        ...(isAllDone
          ? {
              shelf: "finished" as ShelfStatus,
              completedAt: book.completedAt || new Date().toISOString(),
            }
          : {}),
      });

      const key = localDateKey();
      const getSess = sessionsStore.get(key);
      getSess.onsuccess = () => {
        const s = (getSess.result as LocalReadingSession | undefined) || {
          id: key,
          date: key,
          secondsRead: 0,
          wordsRead: 0,
          chaptersRead: 0,
          bookIds: [],
        };
        const ids = new Set(s.bookIds || []);
        ids.add(bookId);
        sessionsStore.put({
          ...s,
          wordsRead: (s.wordsRead || 0) + Math.max(0, wordCount),
          chaptersRead: (s.chaptersRead || 0) + 1,
          bookIds: Array.from(ids),
        });
      };
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  if (newlyCompleted) emitUpdate();
  return newlyCompleted;
}

export async function recordLocalReadingDelta(
  bookId: string,
  secondsDelta: number
): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window) || secondsDelta <= 0) return;
  const safeSec = Math.min(300, Math.round(secondsDelta));
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_SESSIONS], "readwrite");
    const booksStore = tx.objectStore(STORE_BOOKS);
    const sessionsStore = tx.objectStore(STORE_SESSIONS);

    const getBookReq = booksStore.get(bookId);
    getBookReq.onsuccess = () => {
      const book = getBookReq.result as StoredLocalBook | undefined;
      if (!book) return;
      booksStore.put({
        ...book,
        readingSeconds: (book.readingSeconds || 0) + safeSec,
        lastOpenedAt: new Date().toISOString(),
      });
    };

    const key = localDateKey();
    const getSessReq = sessionsStore.get(key);
    getSessReq.onsuccess = () => {
      const s = (getSessReq.result as LocalReadingSession | undefined) || {
        id: key,
        date: key,
        secondsRead: 0,
        wordsRead: 0,
        chaptersRead: 0,
        bookIds: [],
      };
      const ids = new Set(s.bookIds || []);
      ids.add(bookId);
      sessionsStore.put({
        ...s,
        secondsRead: (s.secondsRead || 0) + safeSec,
        bookIds: Array.from(ids),
      });
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
}

export async function deleteLocalBook(id: string): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_BOOKMARKS], "readwrite");
    tx.objectStore(STORE_BOOKS).delete(id);
    const bmStore = tx.objectStore(STORE_BOOKMARKS);
    const idx = bmStore.index("bookId");
    const cursorReq = idx.openCursor(IDBKeyRange.only(id));
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
}

export async function listLocalBookmarks(bookId?: string): Promise<LocalBookmark[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKMARKS, "readonly");
    const store = tx.objectStore(STORE_BOOKMARKS);
    const req = bookId ? store.index("bookId").getAll(bookId) : store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as LocalBookmark[]) || [];
      rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function addLocalBookmark(input: Omit<LocalBookmark, "id" | "createdAt">): Promise<LocalBookmark> {
  const row: LocalBookmark = {
    ...input,
    id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  if (typeof window === "undefined" || !("indexedDB" in window)) return row;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    tx.objectStore(STORE_BOOKMARKS).put(row);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
  return row;
}

export async function deleteLocalBookmark(id: string): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_BOOKMARKS, "readwrite");
    tx.objectStore(STORE_BOOKMARKS).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
}

export async function listLocalSessions(): Promise<LocalReadingSession[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return [];
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SESSIONS, "readonly");
    const req = tx.objectStore(STORE_SESSIONS).getAll();
    req.onsuccess = () => {
      const rows = (req.result as LocalReadingSession[]) || [];
      rows.sort((a, b) => a.date.localeCompare(b.date));
      resolve(rows);
    };
    req.onerror = () => reject(req.error);
  });
}

export function computeLocalReaderStats(
  books: StoredLocalBook[],
  sessions: LocalReadingSession[],
  bookmarks: LocalBookmark[]
): LocalReaderStats {
  const sessionMap = new Map<string, LocalReadingSession>();
  for (const s of sessions) sessionMap.set(s.date, s);

  const activeDates = new Set<string>();
  for (const s of sessions) {
    if (s.secondsRead > 0 || s.chaptersRead > 0 || s.wordsRead > 0) activeDates.add(s.date);
  }

  const now = new Date();
  const todayKey = localDateKey(now);
  const todaySess = sessionMap.get(todayKey);
  const readToday = activeDates.has(todayKey);

  // Current streak
  let streak = 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!readToday) cursor.setDate(cursor.getDate() - 1);
  while (activeDates.has(localDateKey(cursor)) && streak < 3650) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Longest streak
  const sortedDates = Array.from(activeDates).sort();
  let longestStreak = 0;
  let run = 0;
  let prevMs = 0;
  for (const ds of sortedDates) {
    const [y, m, d] = ds.split("-").map(Number);
    const ms = new Date(y, (m || 1) - 1, d || 1).getTime();
    if (prevMs && Math.round((ms - prevMs) / 86400000) === 1) run++;
    else run = 1;
    if (run > longestStreak) longestStreak = run;
    prevMs = ms;
  }

  // 7-day bar chart
  const dayNames = ["S", "M", "T", "W", "T", "F", "S"];
  const week: LocalReaderStats["week"] = [];
  for (let back = 6; back >= 0; back--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    const key = localDateKey(d);
    const s = sessionMap.get(key);
    week.push({
      date: key,
      label: dayNames[d.getDay()],
      seconds: s?.secondsRead || 0,
      active: activeDates.has(key),
    });
  }

  // 84-day (12-week) heatmap
  const heatmap: LocalReaderStats["heatmap"] = [];
  for (let back = 83; back >= 0; back--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back);
    const key = localDateKey(d);
    const sec = sessionMap.get(key)?.secondsRead || 0;
    const ch = sessionMap.get(key)?.chaptersRead || 0;
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (sec >= 3600 || ch >= 5) level = 4;
    else if (sec >= 1800 || ch >= 3) level = 3;
    else if (sec >= 600 || ch >= 2) level = 2;
    else if (sec > 0 || ch > 0) level = 1;
    heatmap.push({ date: key, seconds: sec, level });
  }

  const formatCounts: Record<LocalBookFormat, number> = { epub: 0, pdf: 0, txt: 0, md: 0 };
  let novelsCount = 0;
  let booksCount = 0;
  let readingCount = 0;
  let queuedCount = 0;
  let finishedCount = 0;
  let favoriteCount = 0;
  let totalWordsInShelf = 0;
  let totalWordsRead = 0;
  let totalChaptersInShelf = 0;
  let totalChaptersCompleted = 0;
  let totalSecondsRead = 0;
  let ratingSum = 0;
  let ratedCount = 0;
  const thisYear = String(now.getFullYear());
  let finishedThisYear = 0;

  for (const b of books) {
    const fmt = b.format || inferBookFormat(undefined, b.author);
    formatCounts[fmt] = (formatCounts[fmt] || 0) + 1;
    if (b.kind === "novel") novelsCount++;
    else booksCount++;
    const sh = b.shelf || "reading";
    if (sh === "reading") readingCount++;
    else if (sh === "queued") queuedCount++;
    else if (sh === "finished") {
      finishedCount++;
      if ((b.completedAt || b.lastOpenedAt || "").startsWith(thisYear)) finishedThisYear++;
    } else if (sh === "favorite") favoriteCount++;

    totalWordsInShelf += b.totalWords || 0;
    totalWordsRead += b.wordsRead || 0;
    totalChaptersInShelf += b.chapters?.length || 0;
    totalChaptersCompleted += Array.isArray(b.chaptersCompleted) ? b.chaptersCompleted.length : 0;
    totalSecondsRead += b.readingSeconds || 0;
    if (b.rating && b.rating > 0) {
      ratingSum += b.rating;
      ratedCount++;
    }
  }

  const sessionSecondsTotal = sessions.reduce((acc, s) => acc + (s.secondsRead || 0), 0);

  return {
    totalBooks: books.length,
    novelsCount,
    booksCount,
    readingCount,
    queuedCount,
    finishedCount,
    favoriteCount,
    totalWordsInShelf,
    totalWordsRead,
    totalChaptersInShelf,
    totalChaptersCompleted,
    totalSecondsRead: Math.max(totalSecondsRead, sessionSecondsTotal),
    todaySecondsRead: todaySess?.secondsRead || 0,
    todayWordsRead: todaySess?.wordsRead || 0,
    totalBookmarks: bookmarks.length,
    ratedCount,
    averageRating: ratedCount > 0 ? ratingSum / ratedCount : 0,
    streak,
    longestStreak,
    readToday,
    week,
    heatmap,
    formatCounts,
    finishedThisYear,
    recentBooks: books.slice(0, 6),
  };
}

export async function exportLocalBackup(profile?: Record<string, unknown>): Promise<LocalBackupPayload> {
  const [books, bookmarks, sessions] = await Promise.all([
    listLocalBooks(),
    listLocalBookmarks(),
    listLocalSessions(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile,
    progress: books.map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      shelf: b.shelf,
      kind: b.kind,
      tags: b.tags,
      rating: b.rating,
      notes: b.notes,
      lastChapter: b.lastChapter,
      lastScrollPct: b.lastScrollPct,
      lastOpenedAt: b.lastOpenedAt,
      readingSeconds: b.readingSeconds,
      wordsRead: b.wordsRead,
      chaptersCompleted: b.chaptersCompleted,
      completedAt: b.completedAt,
    })),
    bookmarks,
    sessions,
  };
}

export async function importLocalBackup(payload: LocalBackupPayload): Promise<{ matchedBooks: number; bookmarksAdded: number; sessionsMerged: number }> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return { matchedBooks: 0, bookmarksAdded: 0, sessionsMerged: 0 };
  }
  const db = await openDb();
  let matchedBooks = 0;
  let bookmarksAdded = 0;
  let sessionsMerged = 0;

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_BOOKMARKS, STORE_SESSIONS], "readwrite");
    const booksStore = tx.objectStore(STORE_BOOKS);
    const bmStore = tx.objectStore(STORE_BOOKMARKS);
    const sessStore = tx.objectStore(STORE_SESSIONS);

    if (Array.isArray(payload.progress)) {
      const getAll = booksStore.getAll();
      getAll.onsuccess = () => {
        const allBooks = (getAll.result as StoredLocalBook[]) || [];
        for (const p of payload.progress) {
          const hit = allBooks.find(
            (b) =>
              b.id === p.id ||
              (b.title.trim().toLowerCase() === (p.title || "").trim().toLowerCase() &&
                b.author.trim().toLowerCase() === (p.author || "").trim().toLowerCase())
          );
          if (!hit) continue;
          matchedBooks++;
          booksStore.put({
            ...hit,
            shelf: p.shelf || hit.shelf,
            kind: p.kind || hit.kind,
            tags: p.tags || hit.tags,
            rating: p.rating ?? hit.rating,
            notes: p.notes ?? hit.notes,
            lastChapter: p.lastChapter || hit.lastChapter,
            lastScrollPct: p.lastScrollPct ?? hit.lastScrollPct,
            lastOpenedAt: p.lastOpenedAt || hit.lastOpenedAt,
            readingSeconds: Math.max(hit.readingSeconds || 0, p.readingSeconds || 0),
            wordsRead: Math.max(hit.wordsRead || 0, p.wordsRead || 0),
            chaptersCompleted: Array.from(new Set([...(hit.chaptersCompleted || []), ...(p.chaptersCompleted || [])])),
            completedAt: p.completedAt || hit.completedAt,
          });
        }
      };
    }

    if (Array.isArray(payload.bookmarks)) {
      for (const bm of payload.bookmarks) {
        if (!bm?.id || !bm?.bookId) continue;
        bmStore.put(bm);
        bookmarksAdded++;
      }
    }

    if (Array.isArray(payload.sessions)) {
      for (const s of payload.sessions) {
        if (!s?.id || !s?.date) continue;
        const req = sessStore.get(s.id);
        req.onsuccess = () => {
          const cur = req.result as LocalReadingSession | undefined;
          if (!cur) {
            sessStore.put(s);
          } else {
            sessStore.put({
              ...cur,
              secondsRead: Math.max(cur.secondsRead || 0, s.secondsRead || 0),
              wordsRead: Math.max(cur.wordsRead || 0, s.wordsRead || 0),
              chaptersRead: Math.max(cur.chaptersRead || 0, s.chaptersRead || 0),
              bookIds: Array.from(new Set([...(cur.bookIds || []), ...(s.bookIds || [])])),
            });
          }
        };
        sessionsMerged++;
      }
    }

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });

  emitUpdate();
  return { matchedBooks, bookmarksAdded, sessionsMerged };
}

export async function clearLocalReadingStats(): Promise<void> {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_BOOKS, STORE_SESSIONS, STORE_BOOKMARKS], "readwrite");
    tx.objectStore(STORE_SESSIONS).clear();
    tx.objectStore(STORE_BOOKMARKS).clear();
    const booksStore = tx.objectStore(STORE_BOOKS);
    const req = booksStore.getAll();
    req.onsuccess = () => {
      for (const b of (req.result as StoredLocalBook[]) || []) {
        booksStore.put({
          ...b,
          readingSeconds: 0,
          wordsRead: 0,
          chaptersCompleted: [],
          lastChapter: 1,
          lastScrollPct: 0,
          completedAt: undefined,
        });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  emitUpdate();
}

export function formatReadingDuration(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  if (sec < 60) return sec > 0 ? `${sec}s` : "0m";
  const mins = Math.floor(sec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
