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
