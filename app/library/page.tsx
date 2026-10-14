"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronRight,
  FolderOpen,
  Heart,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { LocalHomeBento } from "@/components/LocalHomeBento";
import { ExpressiveLoader } from "@/components/ui/expressive";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { SurpriseToast } from "@/components/ui/SurpriseToast";
import { AmbientBackdrop, ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { M3Select, type M3SelectOption } from "@/components/ui/M3Select";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { CatalogCompactRowCard, CatalogSquircleCard } from "@/components/ui/CatalogCard";
import { parseLocalBookFile } from "@/lib/localBookParser";
import {
  DEFAULT_LOCAL_READER_PROFILE,
  getLocalReaderProfile,
  getLocalReaderTheme,
  LOCAL_PROFILE_EVENT,
  saveLocalReaderTheme,
  type LocalReaderProfile,
} from "@/lib/localProfileStore";
import {
  computeLocalReaderStats,
  deleteLocalBook,
  formatBytes,
  formatReadingDuration,
  listLocalBookmarks,
  listLocalBooks,
  listLocalSessions,
  LOCAL_DATA_EVENT,
  saveLocalBook,
  updateLocalBookMeta,
  updateLocalBookShelf,
  type LocalBookKind,
  type LocalReaderStats,
  type ShelfStatus,
  type StoredLocalBook,
} from "@/lib/localShelfDb";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

const SHELF_TABS: Array<{ id: "all" | ShelfStatus; label: string }> = [
  { id: "all", label: "All Books" },
  { id: "reading", label: "Reading" },
  { id: "queued", label: "Queue" },
  { id: "finished", label: "Finished" },
  { id: "favorite", label: "Favorites" },
];

const SORT_OPTIONS: M3SelectOption[] = [
  { value: "recent", label: "Recently Read", short: "Recent" },
  { value: "title", label: "Title (A - Z)", short: "A - Z" },
  { value: "progress", label: "Progress (%)", short: "Progress" },
  { value: "time", label: "Time Read", short: "Read time" },
  { value: "rating", label: "Highest Rated", short: "Rated" },
];

const TYPE_OPTIONS: M3SelectOption[] = [
  { value: "all", label: "All Types", short: "All types" },
  { value: "novel", label: "Light Novels", short: "Light Novels" },
  { value: "book", label: "Books", short: "Books" },
];

export default function LibraryPage() {
  const router = useRouter();
  const [books, setBooks] = useState<StoredLocalBook[]>([]);
  const [stats, setStats] = useState<LocalReaderStats | null>(null);
  const [profile, setProfile] = useState<LocalReaderProfile>(DEFAULT_LOCAL_READER_PROFILE);
  const [shelf, setShelf] = useState<"all" | ShelfStatus>("all");
  const [kindFilter, setKindFilter] = useState<"all" | LocalBookKind>("all");
  const [viewMode, setViewMode] = useState<"grid" | "compact">("grid");
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "title" | "progress" | "time" | "rating">("recent");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [isMac, setIsMac] = useState(false);

  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [storageLabel, setStorageLabel] = useState<string | null>(null);
  const [theme, setTheme] = useState("dark");
  const [themeOpen, setThemeOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [editingBook, setEditingBook] = useState<StoredLocalBook | null>(null);
  const [surprisePick, setSurprisePick] = useState<StoredLocalBook | null>(null);
  const [editDraft, setEditDraft] = useState<{
    title: string;
    author: string;
    kind: LocalBookKind;
    shelf: ShelfStatus;
    rating: number;
    notes: string;
  }>({
    title: "",
    author: "",
    kind: "book",
    shelf: "reading",
    rating: 0,
    notes: "",
  });

  const inputRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const loadLibrary = useCallback(async () => {
    const [allBooks, allSessions, allBms] = await Promise.all([
      listLocalBooks(),
      listLocalSessions(),
      listLocalBookmarks(),
    ]);
    setBooks(allBooks);
    setStats(computeLocalReaderStats(allBooks, allSessions, allBms));
  }, []);

  useEffect(() => {
    setTheme(getLocalReaderTheme());
    setProfile(getLocalReaderProfile());
    if (typeof navigator !== "undefined" && /(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent || navigator.platform || "")) {
      setIsMac(true);
    }
    try {
      const savedView = localStorage.getItem("nr_local_view_mode");
      if (savedView === "grid" || savedView === "compact") setViewMode(savedView);
    } catch {
      /* ignore */
    }
    loadLibrary().catch(() => {});
    navigator.storage
      ?.estimate?.()
      .then((est) => {
        if (est.usage) setStorageLabel(`${(est.usage / (1024 * 1024)).toFixed(1)} MB used`);
      })
      .catch(() => {});

    const onData = () => loadLibrary().catch(() => {});
    const onProf = () => {
      setProfile(getLocalReaderProfile());
      setTheme(getLocalReaderTheme());
    };
    window.addEventListener(LOCAL_DATA_EVENT, onData);
    window.addEventListener(LOCAL_PROFILE_EVENT, onProf);
    return () => {
      window.removeEventListener(LOCAL_DATA_EVENT, onData);
      window.removeEventListener(LOCAL_PROFILE_EVENT, onProf);
    };
  }, [loadLibrary]);

  const scheme = m3SchemeClass(
    theme === "light" || theme === "daylight" || theme === "sakura",
    theme === "sepia",
    theme
  );

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  // Press "/" or Ctrl/Cmd+F to jump straight to search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((e.key === "/" && !isInput) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f")) {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleImport = async (files: FileList | null) => {
    if (!files?.length) return;
    const supported = Array.from(files).filter((f) => /\.(epub|pdf|txt|md)$/i.test(f.name));
    if (!supported.length) {
      setNotice("No supported .epub, .pdf, .txt, or .md files found.");
      return;
    }
    setImporting(true);
    setNotice(null);
    let added = 0;
    let skippedDup = 0;
    let failed = 0;
    try {
      for (let i = 0; i < supported.length; i++) {
        const f = supported[i];
        setProgress(`${i + 1}/${supported.length}`);
        try {
          const parsed = await parseLocalBookFile(f);
          const { duplicate } = await saveLocalBook(parsed, {
            fileName: f.name,
            fileSizeBytes: f.size,
          });
          if (duplicate) skippedDup++;
          else added++;
        } catch {
          failed++;
        }
      }
      await loadLibrary();
      const parts = [`Added ${added}`];
      if (skippedDup) parts.push(`${skippedDup} duplicate${skippedDup === 1 ? "" : "s"} skipped`);
      if (failed) parts.push(`${failed} unreadable`);
      setNotice(parts.join(" · "));
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  const setBookShelf = async (id: string, next: ShelfStatus) => {
    await updateLocalBookShelf(id, next).catch(() => {});
  };

  const openEditor = (b: StoredLocalBook) => {
    setEditingBook(b);
    setEditDraft({
      title: b.title,
      author: b.author,
      kind: b.kind || "book",
      shelf: b.shelf || "reading",
      rating: b.rating || 0,
      notes: b.notes || "",
    });
  };

  const saveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBook) return;
    await updateLocalBookMeta(editingBook.id, {
      title: editDraft.title.trim() || editingBook.title,
      author: editDraft.author.trim() || editingBook.author,
      kind: editDraft.kind,
      shelf: editDraft.shelf,
      rating: editDraft.rating,
      notes: editDraft.notes.trim(),
    });
    setEditingBook(null);
    setNotice("Book details updated.");
  };

  const removeBook = async (id: string) => {
    const target = books.find((b) => b.id === id);
    if (target && !window.confirm(`Remove "${target.title}" from your local bookshelf?`)) return;
    await deleteLocalBook(id).catch(() => {});
    if (editingBook?.id === id) setEditingBook(null);
  };
