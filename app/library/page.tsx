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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = books.filter((b) => {
      if (shelf !== "all" && (b.shelf || "reading") !== shelf) return false;
      if (kindFilter !== "all" && (b.kind || "book") !== kindFilter) return false;
      if (!q) return true;
      return (
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.notes || "").toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "progress") return (b.lastScrollPct || 0) - (a.lastScrollPct || 0);
      if (sortBy === "time") return (b.readingSeconds || 0) - (a.readingSeconds || 0);
      if (sortBy === "rating") return (b.rating || 0) - (a.rating || 0);
      return Date.parse(b.lastOpenedAt || b.importedAt) - Date.parse(a.lastOpenedAt || a.importedAt);
    });
  }, [books, shelf, kindFilter, query, sortBy]);

  const hasActiveFilters = kindFilter !== "all" || sortBy !== "recent";
  const hasAnyReset = hasActiveFilters || shelf !== "all" || query.trim() !== "";

  const resetFilters = () => {
    setKindFilter("all");
    setSortBy("recent");
  };

  const resetAll = () => {
    setQuery("");
    setShelf("all");
    setKindFilter("all");
    setSortBy("recent");
  };

  const handleSurprise = () => {
    if (surprisePick) return;
    const pool = filtered.length > 0 ? filtered : books;
    if (!pool.length) {
      inputRef.current?.click();
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setSurprisePick(pick);
    router.push(`/epub?book=${encodeURIComponent(pick.id)}`);
  };

  const setView = (next: "grid" | "compact") => {
    setViewMode(next);
    try {
      localStorage.setItem("nr_local_view_mode", next);
    } catch {
      /* ignore */
    }
  };

  const activeShelfLabel = SHELF_TABS.find((t) => t.id === shelf)?.label ?? "All Books";

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleImport(e.dataTransfer.files);
      }}
      className={cn(
        "relative flex flex-col items-center min-h-screen w-full overflow-x-clip bg-m3-surface-container-lowest text-m3-on-surface font-m3-brand",
        scheme
      )}
    >
      {/* Hidden file & folder inputs */}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".epub,.pdf,.txt,.md"
        className="hidden"
        onChange={(e) => {
          handleImport(e.target.files);
          e.currentTarget.value = "";
        }}
      />
      <input
        ref={folderRef}
        type="file"
        multiple
        {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
        className="hidden"
        onChange={(e) => {
          handleImport(e.target.files);
          e.currentTarget.value = "";
        }}
      />

      {/* Full-page drag overlay */}
      {dragOver && (
        <div className="fixed inset-0 z-50 bg-m3-surface/80 backdrop-blur-md flex items-center justify-center p-6 pointer-events-none">
          <div className="rounded-[32px] border-2 border-dashed border-m3-primary bg-m3-primary-container/60 text-m3-on-primary-container p-12 text-center space-y-3 shadow-m3-3">
            <Upload className="w-12 h-12 mx-auto" />
            <div className="text-xl font-bold">Drop books to add to My Library</div>
            <p className="text-xs opacity-80">.epub, .pdf, .txt, .md — stored 100% locally in IndexedDB</p>
          </div>
        </div>
      )}

      {/* Ambient hero backdrop */}
      <AmbientBackdrop />

      {/* Local workspace dashboard */}
      <LocalHomeBento
        books={books}
        stats={stats}
        profile={profile}
        storageLabel={storageLabel}
        importing={importing}
        importProgress={progress}
        onImportFiles={() => inputRef.current?.click()}
        onImportFolder={() => folderRef.current?.click()}
        onOpenThemes={() => setThemeOpen(true)}
        onSurprise={handleSurprise}
      />

      {notice && (
        <div className="w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-3 z-30">
          <div
            role="status"
            className="rounded-full bg-m3-secondary-container text-m3-on-secondary-container px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2 shadow-m3-1"
          >
            <span className="truncate">{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="m3-touch-target px-2 underline cursor-pointer shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Shelf filter tabs */}
      <div className="w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-3 sm:mb-4 flex items-center justify-center z-30">
        <div
          role="group"
          aria-label="Bookshelf category"
          className="m3-btn-group max-w-full overflow-x-auto no-scrollbar p-1.5 rounded-full bg-m3-surface-container ring-1 ring-m3-outline-variant/25 shadow-m3-1"
        >
          {SHELF_TABS.map((t) => {
            const count =
              t.id === "all"
                ? books.length
                : t.id === "reading"
                ? stats?.readingCount ?? 0
                : t.id === "queued"
                ? stats?.queuedCount ?? 0
                : t.id === "finished"
                ? stats?.finishedCount ?? 0
                : stats?.favoriteCount ?? 0;
            const active = shelf === t.id;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={active}
                data-selected={active || undefined}
                onClick={() => setShelf(t.id)}
                className={cn(
                  "m3-btn m3-btn-sm m3-state m3-focus-ring !h-11 !min-h-[44px] px-3.5 sm:px-5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer",
                  active ? "m3-btn-filled shadow-m3-1" : "m3-btn-surface text-m3-on-surface-variant"
                )}
              >
                <span>{t.label}</span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded-full text-[11px] tabular-nums font-semibold",
                    active
                      ? "bg-m3-on-primary/15 text-m3-on-primary"
                      : "bg-m3-surface-container-highest text-m3-on-surface-variant"
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Search and filter controls */}
      <div className="z-30 w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-3 sm:mb-4 relative flex flex-col items-center">
        <div className="w-full flex items-center justify-center gap-2 sm:gap-3">
          <div className="relative flex-1 min-w-0 w-full sm:max-w-2xl lg:max-w-3xl group">
            <div className="m3-search relative overflow-hidden !pl-4">
              <Search className="h-5 w-5 shrink-0 text-m3-on-surface-variant group-focus-within:text-m3-primary transition-colors duration-200" />
              <input
                ref={searchInputRef}
                type="text"
                aria-label="Search your local library"
                placeholder={`Search ${books.length} local ${books.length === 1 ? "book" : "books"}, authors, or notes...`}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setQuery("");
                    searchInputRef.current?.blur();
                  }
                }}
                className="w-full bg-transparent px-3 py-2 text-base text-m3-on-surface placeholder:text-m3-on-surface-variant focus:outline-none font-sans"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Clear search"
                  className="m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring shrink-0 cursor-pointer"
                >
                  <X className="!h-5 !w-5" />
                </button>
              ) : (
                <div className="mr-2.5 hidden shrink-0 items-center gap-1 sm:flex select-none pointer-events-none">
                  <kbd className="rounded-[8px] bg-m3-surface-container-highest px-2.5 py-1 font-sans text-xs font-medium text-m3-on-surface-variant">
                    {isMac ? "⌘F" : "Ctrl+F"}
                  </kbd>
                </div>
              )}
            </div>
          </div>

          {filtersOpen && (
            <div className="hidden sm:flex items-center gap-2 sm:gap-3 shrink-0 whitespace-nowrap">
              <M3Select
                label="Type"
                value={kindFilter}
                onChange={(v) => setKindFilter(v as "all" | LocalBookKind)}
                options={TYPE_OPTIONS}
                className={cn(
                  "h-14 rounded-[28px] pl-5 pr-4 text-sm font-medium min-w-[9.5rem]",
                  kindFilter !== "all"
                    ? "bg-m3-secondary-container text-m3-on-secondary-container"
                    : "bg-m3-surface-container-high text-m3-on-surface [@media(hover:hover)]:hover:bg-m3-surface-container-highest"
                )}
              />
              <M3Select
                label="Sort by"
                value={sortBy}
                onChange={(v) => setSortBy(v as typeof sortBy)}
                options={SORT_OPTIONS}
                className={cn(
                  "h-14 rounded-[28px] pl-5 pr-4 text-sm font-medium min-w-[10.5rem]",
                  sortBy !== "recent"
                    ? "bg-m3-secondary-container text-m3-on-secondary-container"
                    : "bg-m3-surface-container-high text-m3-on-surface [@media(hover:hover)]:hover:bg-m3-surface-container-highest"
                )}
              />
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="m3-btn m3-btn-md m3-btn-text m3-state m3-focus-ring shrink-0 !text-sm cursor-pointer"
                >
                  <RotateCcw className="!w-[18px] !h-[18px]" />
                  <span className="hidden md:inline">Reset</span>
                </button>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-pressed={filtersOpen}
            aria-label={filtersOpen ? "Hide filters" : "Filter and sort"}
            className={cn(
              "m3-btn m3-icon-btn m3-btn-md m3-state m3-focus-ring shrink-0 relative cursor-pointer",
              filtersOpen || hasActiveFilters ? "m3-btn-filled" : "m3-btn-surface"
            )}
          >
            {filtersOpen ? <X /> : <SlidersHorizontal />}
            {hasActiveFilters && (
              <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-m3-error" />
            )}
          </button>
        </div>

        {/* Mobile Filter & Sort collapsible panel */}
        <div
          aria-hidden={!filtersOpen}
          inert={!filtersOpen || undefined}
          className={cn(
            "grid w-full sm:hidden transition-[grid-template-rows,opacity,transform] duration-200 ease-out z-20",
            filtersOpen
              ? "grid-rows-[1fr] opacity-100 translate-y-0 pt-2"
              : "grid-rows-[0fr] opacity-0 -translate-y-2 pointer-events-none"
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-3 p-4 rounded-[28px] bg-m3-surface-container-high text-m3-on-surface shadow-m3-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-[18px] h-[18px] text-m3-on-surface-variant shrink-0" />
                  <span className="m3-headline text-base text-m3-on-surface">Filter &amp; Sort</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="m3-btn m3-btn-xs m3-btn-text m3-state m3-focus-ring !min-h-[44px] cursor-pointer"
                    >
                      <RotateCcw className="!w-4 !h-4" />
                      <span>Reset</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFiltersOpen(false)}
                    className="m3-btn m3-btn-xs m3-btn-filled m3-state m3-focus-ring !min-h-[44px] cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <M3Select
                  label="Type"
                  value={kindFilter}
                  onChange={(v) => setKindFilter(v as "all" | LocalBookKind)}
                  options={TYPE_OPTIONS}
                  className={cn(
                    "w-full h-14 rounded-[28px] pl-4 pr-3.5 text-sm font-medium",
                    kindFilter !== "all"
                      ? "bg-m3-secondary-container text-m3-on-secondary-container"
                      : "bg-m3-surface-container-highest text-m3-on-surface"
                  )}
                />
                <M3Select
                  label="Sort by"
                  value={sortBy}
                  onChange={(v) => setSortBy(v as typeof sortBy)}
                  options={SORT_OPTIONS}
                  className={cn(
                    "w-full h-14 rounded-[28px] pl-4 pr-3.5 text-sm font-medium",
                    sortBy !== "recent"
                      ? "bg-m3-secondary-container text-m3-on-secondary-container"
                      : "bg-m3-surface-container-highest text-m3-on-surface"
                  )}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Results count and layout toggle */}
      <div className="w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] px-3 sm:px-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4 sm:mb-5 z-10">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-sm text-m3-on-surface-variant font-sans tabular-nums min-w-0">
          <h2 className="font-m3-brand text-base sm:text-[1.375rem] leading-tight font-medium text-m3-on-surface whitespace-nowrap">
            {activeShelfLabel}
          </h2>
          <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-m3-surface-container-high ring-1 ring-m3-outline-variant/20 text-xs font-medium text-m3-on-surface-variant whitespace-nowrap">
            {filtered.length} {filtered.length === 1 ? "title" : "titles"}
          </span>
          {kindFilter !== "all" && (
            <button
              type="button"
              onClick={() => setKindFilter("all")}
              data-selected="true"
              className="m3-chip !min-h-[36px] text-xs cursor-pointer gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{kindFilter === "novel" ? "Light Novels" : "Books"}</span>
              <X className="w-3 h-3 opacity-75" />
            </button>
          )}
          {hasAnyReset && (
            <button
              type="button"
              onClick={resetAll}
              className="m3-btn m3-btn-xs m3-btn-text m3-state m3-focus-ring !min-h-[44px] cursor-pointer"
            >
              <RotateCcw className="!w-4 !h-4" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
          <button
            type="button"
            onClick={handleSurprise}
            disabled={books.length === 0 || Boolean(surprisePick)}
            aria-busy={Boolean(surprisePick)}
            className={cn(
              "m3-btn m3-btn-sm m3-btn-tonal m3-state m3-focus-ring !min-h-[44px] cursor-pointer disabled:opacity-50",
              surprisePick && "!opacity-90 cursor-wait"
            )}
            title={surprisePick ? `Opening ${surprisePick.title}...` : "Open a random book from your shelf"}
          >
            {surprisePick ? (
              <>
                <ExpressiveLoader size={18} bare className="text-current" label="Opening book" />
                <span>Opening...</span>
              </>
            ) : (
              <>
                <Shuffle className="m3-dice !w-[18px] !h-[18px]" />
                <span className="sm:hidden max-[389px]:sr-only">Surprise</span>
                <span className="hidden sm:inline">Surprise Me</span>
              </>
            )}
          </button>

          <div className="m3-btn-group shrink-0" role="group" aria-label="Library layout view">
            <button
              type="button"
              aria-pressed={viewMode === "grid"}
              onClick={() => setView("grid")}
              className={cn(
                "m3-btn m3-icon-btn m3-btn-sm m3-btn-wide m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] cursor-pointer",
                viewMode === "grid" ? "m3-btn-filled" : "m3-btn-surface"
              )}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid />
            </button>
            <button
              type="button"
              aria-pressed={viewMode === "compact"}
              onClick={() => setView("compact")}
              className={cn(
                "m3-btn m3-icon-btn m3-btn-sm m3-btn-wide m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] cursor-pointer",
                viewMode === "compact" ? "m3-btn-filled" : "m3-btn-surface"
              )}
              title="Compact List View"
              aria-label="Compact List View"
            >
              <List />
            </button>
          </div>
        </div>
      </div>

      {/* Library grid and compact list */}
      <main className="flex-1 w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] px-3 sm:px-6 pb-16">
        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-5 w-full justify-items-center">
            {filtered.map((b, idx) => {
              const isFav = b.shelf === "favorite";
              const pct = Math.max(0, Math.min(100, Math.round(b.lastScrollPct || 0)));
              return (
                <CatalogSquircleCard
                  key={b.id}
                  href={`/epub?book=${encodeURIComponent(b.id)}`}
                  index={idx + 1}
                  enterIndex={idx < 12 ? idx : undefined}
                  title={b.title}
                  meta={`${b.chapters.length} ch · ${b.author}`}
                  badgeLabel={`Ch ${b.lastChapter || 1}${pct > 0 ? ` · ${pct}%` : ""}`}
                  cover={b.coverDataUrl}
                  rating={b.rating}
                  linkAriaLabel={`Open ${b.title}, chapter ${b.lastChapter || 1}`}
                  actions={
                    <>
                      <button
                        type="button"
                        aria-label={isFav ? `Remove ${b.title} from favorites` : `Favorite ${b.title}`}
                        onClick={() => setBookShelf(b.id, isFav ? "reading" : "favorite")}
                        className={cn(
                          "w-10 h-10 rounded-full grid place-items-center backdrop-blur-sm ring-1 ring-white/15 transition-colors cursor-pointer m3-focus-ring",
                          isFav ? "bg-rose-500/85 text-white" : "bg-black/45 text-white/85 [@media(hover:hover)]:hover:bg-black/70"
                        )}
                      >
                        <Heart className={cn("w-4 h-4", isFav && "fill-current")} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Details for ${b.title}`}
                        onClick={() => openEditor(b)}
                        className="w-10 h-10 rounded-full grid place-items-center bg-black/45 text-white/85 backdrop-blur-sm ring-1 ring-white/15 [@media(hover:hover)]:hover:bg-black/70 transition-colors cursor-pointer m3-focus-ring"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </>
                  }
                />
              );
            })}

            {/* Import book card */}
            <article className="group relative flex flex-col w-full h-full justify-self-center max-w-none sm:max-w-[380px]">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                aria-label="Import books from your device"
                className="m3-card-interactive block relative z-10 w-full h-full rounded-[24px] sm:rounded-[28px] m3-focus-ring cursor-pointer text-left"
              >
                <div className="relative aspect-[3/4] w-full rounded-[24px] sm:rounded-[28px] [button:active>&]:rounded-[18px] overflow-hidden bg-m3-surface-container text-m3-on-surface outline-2 -outline-offset-2 outline-dashed outline-m3-outline-variant transition-[transform,border-radius,background-color] duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:-translate-y-1 [@media(hover:hover)]:group-hover:bg-m3-surface-container-high flex flex-col items-center justify-center p-3 sm:p-6 text-center select-none">
                  <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-[16px] sm:rounded-[20px] bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center transition-[border-radius,transform] duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:rotate-90">
                    <Plus className="w-5 h-5 sm:w-7 sm:h-7 stroke-[2]" />
                  </div>
                  <h3 className="mt-3 sm:mt-4 m3-headline text-base sm:text-xl text-m3-on-surface">
                    Import a Book
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-m3-on-surface-variant max-w-[220px] leading-snug line-clamp-2 sm:line-clamp-none">
                    Add .epub, .pdf, .txt, or .md files offline.
                  </p>
                  <span className="mt-3 inline-flex items-center h-8 px-3 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-xs font-medium">
                    Choose Files →
                  </span>
                </div>
              </button>
            </article>

            {filtered.length === 0 && books.length > 0 && (
              <div className="col-span-full py-12 px-6 my-4 rounded-[28px] bg-m3-surface-container text-center text-m3-on-surface-variant select-none w-full max-w-md mx-auto flex flex-col items-center gap-3 shadow-m3-2">
                <div className="w-12 h-12 rounded-[20px] bg-m3-surface-container-high flex items-center justify-center">
                  <Search className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-m3-on-surface">No local books found</p>
                  <p className="text-xs text-m3-on-surface-variant">
                    Try another search term or clear your active shelf filters.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="m3-btn m3-btn-sm m3-btn-tonal m3-state m3-focus-ring cursor-pointer"
                >
                  <RotateCcw className="!w-4 !h-4" />
                  <span>Clear filters &amp; search</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2 w-full max-w-4xl mx-auto">
            {filtered.map((b, idx) => {
              const isFav = b.shelf === "favorite";
              return (
                <CatalogCompactRowCard
                  key={b.id}
                  href={`/epub?book=${encodeURIComponent(b.id)}`}
                  index={idx + 1}
                  title={b.title}
                  chipLabel={`Ch ${b.lastChapter || 1}/${b.chapters.length}`}
                  metaPrimary={(b.format || "epub").toUpperCase()}
                  metaSecondary={b.readingSeconds ? formatReadingDuration(b.readingSeconds) : undefined}
                  metaTertiary={b.author}
                  cover={b.coverDataUrl}
                  actions={
                    <>
                      <button
                        type="button"
                        aria-label={isFav ? `Remove ${b.title} from favorites` : `Favorite ${b.title}`}
                        onClick={() => setBookShelf(b.id, isFav ? "reading" : "favorite")}
                        className={cn(
                          "w-11 h-11 rounded-full grid place-items-center [@media(hover:hover)]:hover:bg-m3-surface-container-highest cursor-pointer",
                          isFav && "text-rose-400"
                        )}
                      >
                        <Heart className={cn("w-4 h-4", isFav && "fill-current")} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Details for ${b.title}`}
                        onClick={() => openEditor(b)}
                        className="w-11 h-11 rounded-full grid place-items-center [@media(hover:hover)]:hover:bg-m3-surface-container-highest cursor-pointer"
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>
                    </>
                  }
                />
              );
            })}

            {/* Import book row */}
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="m3-card-interactive m3-state m3-focus-ring flex items-center gap-3 sm:gap-4 p-2 sm:p-2.5 rounded-[20px] bg-m3-surface-container-low text-m3-on-surface outline-2 -outline-offset-2 outline-dashed outline-m3-outline-variant group [@media(hover:hover)]:hover:-translate-y-0.5 active:scale-[0.98] active:rounded-[28px] cursor-pointer text-left"
            >
              <div className="relative w-11 h-15 sm:w-13 sm:h-17 rounded-[12px] bg-m3-primary-container text-m3-on-primary-container shrink-0 flex items-center justify-center">
                <Plus className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
                <h3 className="m3-headline text-[15px] sm:text-base text-m3-on-surface truncate">
                  Import a Book
                </h3>
                <p className="text-xs text-m3-on-surface-variant font-sans truncate">
                  Add .epub, .pdf, .txt, or .md files straight into IndexedDB
                </p>
              </div>
              <div className="shrink-0 text-m3-primary pr-1 flex items-center gap-1 text-xs font-medium">
                <span className="hidden sm:inline">Choose Files</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>

            {filtered.length === 0 && books.length > 0 && (
              <div className="py-10 px-6 my-4 rounded-[28px] bg-m3-surface-container text-center space-y-3">
                <p className="text-sm font-semibold text-m3-on-surface">No local books match your filters</p>
                <button type="button" onClick={resetAll} className="m3-btn m3-btn-sm m3-btn-tonal cursor-pointer">
                  Clear filters
                </button>
              </div>
            )}
          </div>
        )}

        {books.length === 0 && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => folderRef.current?.click()}
              className="m3-btn m3-btn-tonal m3-btn-md font-semibold cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Import Entire Folder</span>
            </button>
            <Link href="/library/profile" className="m3-btn m3-btn-outlined m3-btn-md font-semibold">
              <span>Local Profile &amp; Backup</span>
            </Link>
          </div>
        )}
      </main>

      {/* Book Details / Edit / Shelf / Rating / Delete Sheet */}
      <M3BottomSheet open={Boolean(editingBook)} onClose={() => setEditingBook(null)} label="Book details">
        {editingBook && (
          <form onSubmit={saveEditor} className="px-4 pb-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold truncate pr-2">Book Details</h2>
              <button
                type="button"
                onClick={() => setEditingBook(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold text-m3-on-surface-variant tabular-nums">
              <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest uppercase">
                {editingBook.format || "epub"}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest">
                {editingBook.chapters.length} chapters
              </span>
              <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest">
                {editingBook.totalWords.toLocaleString()} words
              </span>
              <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest">
                {formatReadingDuration(editingBook.readingSeconds || 0)} read
              </span>
              {editingBook.fileSizeBytes ? (
                <span className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest">
                  {formatBytes(editingBook.fileSizeBytes)}
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-m3-on-surface-variant">Title</span>
                <input
                  type="text"
                  value={editDraft.title}
                  onChange={(e) => setEditDraft({ ...editDraft, title: e.target.value })}
                  className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-m3-on-surface-variant">Author</span>
                <input
                  type="text"
                  value={editDraft.author}
                  onChange={(e) => setEditDraft({ ...editDraft, author: e.target.value })}
                  className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span className="text-m3-on-surface-variant">Type</span>
                <select
                  value={editDraft.kind}
                  onChange={(e) => setEditDraft({ ...editDraft, kind: e.target.value as LocalBookKind })}
                  className="w-full h-11 px-3 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none"
                >
                  <option value="novel">Light Novel</option>
                  <option value="book">Book</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs">
                <span className="text-m3-on-surface-variant">Shelf</span>
                <select
                  value={editDraft.shelf}
                  onChange={(e) => setEditDraft({ ...editDraft, shelf: e.target.value as ShelfStatus })}
                  className="w-full h-11 px-3 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none"
                >
                  <option value="reading">Reading</option>
                  <option value="queued">Queue</option>
                  <option value="finished">Finished</option>
                  <option value="favorite">Favorite</option>
                </select>
              </label>
            </div>
            <div className="space-y-1.5">
              <span className="text-xs text-m3-on-surface-variant">Personal Rating</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setEditDraft({ ...editDraft, rating: editDraft.rating === n ? 0 : n })}
                    aria-label={`Rate ${n} stars`}
                    className="w-11 h-11 rounded-full grid place-items-center hover:bg-m3-surface-container-highest cursor-pointer"
                  >
                    <Star
                      className={cn(
                        "w-5 h-5",
                        editDraft.rating >= n ? "fill-amber-400 text-amber-400" : "text-m3-on-surface-variant"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="text-m3-on-surface-variant">Personal Notes</span>
              <textarea
                rows={3}
                value={editDraft.notes}
                onChange={(e) => setEditDraft({ ...editDraft, notes: e.target.value })}
                placeholder="Thoughts, volume order, favorite arcs…"
                className="w-full p-3.5 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
              />
            </label>
            <div className="flex gap-2">
              <Link
                href={`/epub?book=${encodeURIComponent(editingBook.id)}`}
                className="m3-btn m3-btn-tonal m3-btn-md font-semibold"
              >
                <BookOpen className="w-4 h-4" />
                <span>Read</span>
              </Link>
              <button type="submit" className="flex-1 m3-btn m3-btn-filled m3-btn-md font-semibold cursor-pointer">
                Save Changes
              </button>
              <button
                type="button"
                aria-label={`Delete ${editingBook.title}`}
                onClick={() => removeBook(editingBook.id)}
                className="m3-btn m3-btn-outlined m3-btn-md text-m3-error cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </M3BottomSheet>

      <ThemePickerSheet
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        theme={theme}
        title="Local Reader Themes"
        onSelect={(id) => {
          setTheme(id);
          saveLocalReaderTheme(id);
        }}
      />

      {surprisePick && (
        <SurpriseToast
          title={surprisePick.title}
          cover={surprisePick.coverDataUrl}
          statusText="Opening book..."
          onDismiss={() => setSurprisePick(null)}
        />
      )}

      <NovelShellFooter mode="reader" backHref="/" backLabel="Home" />
    </div>
  );
}
