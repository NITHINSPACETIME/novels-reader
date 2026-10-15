"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileUp,
  Keyboard,
  Library,
  List,
  Maximize2,
  Play,
  Search,
  Settings2,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  User,
  Volume2,
} from "lucide-react";
import { ReaderSidebar, type TocItem } from "@/components/ReaderSidebar";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { ShortcutsModal } from "@/components/ShortcutsModal";
import { TTSPlayer } from "@/components/TTSPlayer";
import { UserMenu } from "@/components/UserMenu";
import { ExpressiveLoader, M3Shape } from "@/components/ui/expressive";
import { READER_CHROME_CLASSES, ReaderFloatingToolbar, ReaderQuickMenuSheet, useAutoscroll, useReaderTts } from "@/components/reader/ReaderChrome";
import { ReaderSeekbar, type ReaderSeekbarHandle } from "@/components/reader/ReaderSeekbar";
import { AmbientBackdrop, READER_THEME_COLORS as THEME_COLORS, READER_THEMES as ALL_THEMES } from "@/components/ui/ThemePickerSheet";
import { parseLocalBookFile } from "@/lib/localBookParser";
import {
  getLocalReaderTheme,
  getLocalReaderUiPrefs,
  saveLocalReaderTheme,
  saveLocalReaderUiPrefs,
} from "@/lib/localProfileStore";
import {
  addLocalBookmark,
  deleteLocalBook,
  deleteLocalBookmark,
  formatReadingDuration,
  getLocalBook,
  listLocalBookmarks,
  listLocalBooks,
  markLocalChapterCompleted,
  recordLocalReadingDelta,
  saveLocalBook,
  updateLocalBookMeta,
  updateLocalBookProgress,
  type LocalBookmark,
  type StoredLocalBook,
} from "@/lib/localShelfDb";
import { NovelShellFooter, NovelViewToggle } from "@/components/ui/NovelShellChrome";
import { CARD_GRADIENT_STYLE } from "@/components/ui/CatalogCard";

import { FONT_FAMILY_MAP } from "@/lib/readerFonts";
import type { ReaderFontFamily, ReaderTheme } from "@/lib/readerTypes";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

export function EpubReaderClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedBookId = searchParams?.get("book") || null;

  const [books, setBooks] = useState<StoredLocalBook[]>([]);
  const [activeBook, setActiveBook] = useState<StoredLocalBook | null>(null);
  const [resolvingBook, setResolvingBook] = useState<boolean>(Boolean(requestedBookId));
  const [shelfView, setShelfView] = useState<"grid" | "list">("grid");
  const [shelfQuery, setShelfQuery] = useState("");
  const [chapterIndex, setChapterIndex] = useState(1);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const [bookmarks, setBookmarks] = useState<LocalBookmark[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const pendingScrollPctRef = useRef<number | null>(null);
  const sessionStartRef = useRef<number>(0);

