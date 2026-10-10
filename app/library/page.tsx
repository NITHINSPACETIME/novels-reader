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

