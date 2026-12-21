"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { HomeBento } from "@/components/HomeBento";
import { ExpressiveLoader } from "@/components/ui/expressive";
import { SurpriseToast } from "@/components/ui/SurpriseToast";
import { AmbientBackdrop, ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { M3Select, type M3SelectOption } from "@/components/ui/M3Select";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { CatalogCompactRowCard, CatalogSquircleCard } from "@/components/ui/CatalogCard";
import { fetchBooksPage, type BookIndexItem } from "@/lib/booksIndex";
import { fetchRanobePage, ranobeYear, type RanobeIndexItem } from "@/lib/ranobedb";
import { computeLibrarySnapshot, getSavedTheme, saveTheme } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

const BOOK_TOPIC_OPTIONS: M3SelectOption[] = [
  { value: "", label: "All Topics", short: "All topics" },
  { value: "Fiction", label: "Fiction" },
  { value: "Philosophy", label: "Philosophy" },
  { value: "History", label: "History" },
  { value: "Science", label: "Science" },
  { value: "Poetry", label: "Poetry" },
  { value: "Drama", label: "Drama" },
  { value: "Adventure", label: "Adventure" },
  { value: "Mystery", label: "Mystery" },
];

const SORT_OPTIONS: M3SelectOption[] = [
  { value: "popular", label: "Featured & Popular", short: "Popular" },
  { value: "az", label: "Title (A - Z)", short: "A - Z" },
  { value: "za", label: "Title (Z - A)", short: "Z - A" },
  { value: "year-desc", label: "Year (Newest)", short: "Newest" },
  { value: "year-asc", label: "Year (Oldest)", short: "Oldest" },
];

const ALPHABET_LETTERS = [
  "ALL",
  "#",
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
];

type QuickMatch = {
  id: string;
  title: string;
  subtitle: string;
  cover: string;
  href: string;
  index: number;
};

export function LibraryHomeClient() {
  const router = useRouter();
  const [tab, setTab] = useState<"novels" | "books">("novels");
  const [view, setView] = useState<"grid" | "compact">("grid");
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [letterFilter, setLetterFilter] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [isMac, setIsMac] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [surprise, setSurprise] = useState<{ id: string; title: string; subtitle: string; cover?: string; href: string } | null>(null);
  const [readingMap, setReadingMap] = useState<Map<string, number>>(() => new Map());

  const [novels, setNovels] = useState<RanobeIndexItem[]>([]);
  const [novelCount, setNovelCount] = useState(0);
  const [novelPage, setNovelPage] = useState(1);
  const [novelTotalPages, setNovelTotalPages] = useState(1);
  const [novelsLoading, setNovelsLoading] = useState(true);

  const [books, setBooks] = useState<BookIndexItem[]>([]);
  const [bookCount, setBookCount] = useState(0);
  const [bookPage, setBookPage] = useState(1);
  const [bookHasNext, setBookHasNext] = useState(false);
  const [booksLoading, setBooksLoading] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);
  const searchScopeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTheme(getSavedTheme());
    if (typeof navigator !== "undefined" && /(Mac|iPhone|iPod|iPad)/i.test(navigator.userAgent || navigator.platform || "")) {
      setIsMac(true);
    }
    try {
      const savedView = localStorage.getItem("nr_db_view_mode");
      if (savedView === "grid" || savedView === "compact") setView(savedView);
    } catch {
      /* ignore */
    }
    const syncHistory = () => {
      const snap = computeLibrarySnapshot();
      const map = new Map<string, number>();
      for (const h of snap.recent) {
        if (h.id && h.chapterIndex > 0) map.set(h.id, h.chapterIndex);
      }
      setReadingMap(map);
    };
    syncHistory();
    window.addEventListener("nr-history-updated", syncHistory);
    return () => window.removeEventListener("nr-history-updated", syncHistory);
  }, []);

  // Debounce search so APIs are never spammed while typing
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(queryInput.trim()), 320);
    return () => window.clearTimeout(t);
  }, [queryInput]);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  // Collapse discovery bar on outside click
  useEffect(() => {
    if (!searchFocused) return;
    const onDown = (e: PointerEvent) => {
      if (searchScopeRef.current && !searchScopeRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("pointerdown", onDown, { passive: true });
    return () => document.removeEventListener("pointerdown", onDown);
  }, [searchFocused]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" || target?.isContentEditable;
      if ((e.key === "/" && !isInput) || ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "k" || e.key.toLowerCase() === "f"))) {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if (e.key === "Escape" && surprise) {
        setSurprise(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [surprise]);

  // Fetch paginated Light Novels from AniList GraphQL (CORS-open)
  useEffect(() => {
    let alive = true;
    setNovelsLoading(true);
    fetchRanobePage({ page: 1, query, limit: 24 }).then((res) => {
      if (!alive) return;
      setNovels(res.items);
      setNovelCount(res.count);
      setNovelPage(res.page);
      setNovelTotalPages(res.totalPages);
      setNovelsLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [query]);

  // Prefetch Books page 1 once on mount so the Books tab count & grid are ready immediately
  useEffect(() => {
    let alive = true;
    fetchBooksPage({ page: 1 }).then((res) => {
      if (!alive || !res.items.length) return;
      setBooks((prev) => (prev.length ? prev : res.items));
      setBookCount((prev) => prev || res.count);
      setBookHasNext(res.hasNext);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Fetch paginated Books from cached /api/books proxy when searching/filtering
  useEffect(() => {
    if (tab !== "books") return;
    let alive = true;
    setBooksLoading(true);
    fetchBooksPage({ page: 1, query, topic }).then((res) => {
      if (!alive) return;
      setBooks(res.items);
      setBookCount(res.count);
      setBookPage(res.page);
      setBookHasNext(res.hasNext);
      setBooksLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [tab, query, topic]);

  const loadMoreNovels = () => {
    if (novelsLoading || novelPage >= novelTotalPages) return;
    setNovelsLoading(true);
    fetchRanobePage({ page: novelPage + 1, query, limit: 24 }).then((res) => {
      setNovels((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...res.items.filter((x) => !seen.has(x.id))];
      });
      setNovelPage(res.page);
      setNovelTotalPages(res.totalPages);
      setNovelsLoading(false);
    });
  };

  const loadMoreBooks = () => {
    if (booksLoading || !bookHasNext) return;
    setBooksLoading(true);
    fetchBooksPage({ page: bookPage + 1, query, topic }).then((res) => {
      setBooks((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...res.items.filter((x) => !seen.has(x.id))];
      });
      setBookPage(res.page);
      setBookHasNext(res.hasNext);
      setBooksLoading(false);
    });
  };

  const filteredNovels = useMemo(() => {
    let list = novels;
    if (letterFilter !== "all") {
      list = list.filter((n) => {
        const ch = n.title.trim().charAt(0).toUpperCase();
        return letterFilter === "#" ? /^[0-9]/.test(ch) : ch === letterFilter;
      });
    }
    if (sortBy === "az") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "za") return [...list].sort((a, b) => b.title.localeCompare(a.title));
    if (sortBy === "year-desc") return [...list].sort((a, b) => (parseInt(String(ranobeYear(b.startDate)), 10) || 0) - (parseInt(String(ranobeYear(a.startDate)), 10) || 0));
    if (sortBy === "year-asc") return [...list].sort((a, b) => (parseInt(String(ranobeYear(a.startDate)), 10) || 9999) - (parseInt(String(ranobeYear(b.startDate)), 10) || 9999));
    return list;
  }, [novels, letterFilter, sortBy]);

  const filteredBooks = useMemo(() => {
    let list = books;
    if (letterFilter !== "all") {
      list = list.filter((b) => {
        const ch = b.title.trim().charAt(0).toUpperCase();
        return letterFilter === "#" ? /^[0-9]/.test(ch) : ch === letterFilter;
      });
    }
    if (sortBy === "az") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sortBy === "za") return [...list].sort((a, b) => b.title.localeCompare(a.title));
    if (sortBy === "year-desc") return [...list].sort((a, b) => (parseInt(String(b.year), 10) || 0) - (parseInt(String(a.year), 10) || 0));
    if (sortBy === "year-asc") return [...list].sort((a, b) => (parseInt(String(a.year), 10) || 9999) - (parseInt(String(b.year), 10) || 9999));
    return list;
  }, [books, letterFilter, sortBy]);

  const quickMatches: QuickMatch[] = useMemo(() => {
    const q = queryInput.trim().toLowerCase();
    if (!searchFocused || !q) return [];
    if (tab === "novels") {
      return novels
        .filter((n) => n.title.toLowerCase().includes(q) || (n.romaji || "").toLowerCase().includes(q))
        .slice(0, 8)
        .map((n, i) => ({
          id: n.id,
          title: n.title,
          subtitle: `${n.volumes} vol${n.volumes === 1 ? "" : "s"} · ${ranobeYear(n.startDate)}`,
          cover: n.cover || PLACEHOLDER_COVER,
          href: `/series?id=${encodeURIComponent(n.id)}`,
          index: i + 1,
        }));
    }
    return books
      .filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q))
      .slice(0, 8)
      .map((b, i) => ({
        id: b.id,
        title: b.title,
        subtitle: `${b.author} · ${b.genre}`,
        cover: b.cover || PLACEHOLDER_COVER,
        href: `/series?id=${encodeURIComponent(b.id)}`,
        index: i + 1,
      }));
  }, [searchFocused, queryInput, tab, novels, books]);

  const handleSurprise = () => {
    if (surprise) return;
    if (tab === "novels") {
      const pool = filteredNovels.length > 0 ? filteredNovels : novels;
      if (pool.length === 0) return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      const href = `/series?id=${encodeURIComponent(pick.id)}`;
      setSurprise({
        id: pick.id,
        title: pick.title,
        subtitle: `${pick.volumes} vol${pick.volumes === 1 ? "" : "s"} · AniList`,
        cover: pick.cover || undefined,
        href,
      });
      router.push(href);
      return;
    }
    const pool = filteredBooks.length > 0 ? filteredBooks : books;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const href = `/series?id=${encodeURIComponent(pick.id)}`;
    setSurprise({
      id: pick.id,
      title: pick.title,
      subtitle: `${pick.author} · ${pick.genre}`,
      cover: pick.cover || undefined,
      href,
    });
    router.push(href);
  };

  const setViewMode = (next: "grid" | "compact") => {
    setView(next);
    try {
      localStorage.setItem("nr_db_view_mode", next);
    } catch {
      /* ignore */
    }
  };

  const hasActiveFilters = sortBy !== "popular" || letterFilter !== "all" || (tab === "books" && topic !== "");
  const hasAnyReset = hasActiveFilters || queryInput.trim() !== "";
  const showDiscoveryBar = searchFocused || queryInput.trim().length > 0 || filtersOpen || letterFilter !== "all";

  const resetFilters = () => {
    setSortBy("popular");
    setLetterFilter("all");
    setTopic("");
  };

  const resetAll = () => {
    setQueryInput("");
    setQuery("");
    resetFilters();
  };

  const dailyPick = novels[2]
    ? { title: novels[2].title, href: `/series?id=${encodeURIComponent(novels[2].id)}`, cover: novels[2].cover || undefined }
    : null;
  const fallbackLatest = novels[0]
    ? {
        title: novels[0].title,
        subtitle: `${novels[0].volumes} volumes · ${ranobeYear(novels[0].startDate)}`,
        href: `/read?id=${encodeURIComponent(novels[0].id)}&ch=1`,
        seriesHref: `/series?id=${encodeURIComponent(novels[0].id)}`,
        cover: novels[0].cover || PLACEHOLDER_COVER,
        chapterIndex: 1,
        scrollPct: 12,
      }
    : null;
  const fallbackAlso = novels.slice(1, 3).map((n) => ({
    id: n.id,
    title: n.title,
    href: `/series?id=${encodeURIComponent(n.id)}`,
    cover: n.cover || PLACEHOLDER_COVER,
    chapterIndex: n.volumes,
  }));

  const activeItemsCount = tab === "novels" ? filteredNovels.length : filteredBooks.length;
  const totalBaseCount = tab === "novels" ? novelCount : bookCount;

  return (
    <div
      className={cn(
        "relative flex flex-col items-center min-h-screen w-full overflow-x-clip bg-m3-surface-container-lowest text-m3-on-surface font-m3-brand",
        scheme
      )}
    >
      {/* Ambient hero backdrop */}
      <AmbientBackdrop />

      {/* Workspace dashboard */}
      <HomeBento
        onSurprise={handleSurprise}
        onOpenThemes={() => setThemeSheetOpen(true)}
        dailyPick={dailyPick}
        fallbackLatest={fallbackLatest}
        fallbackAlso={fallbackAlso}
        novelCount={novelCount}
        bookCount={bookCount}
      />

      {/* Category tabs */}
      <div id="catalog" className="w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-3 sm:mb-4 flex items-center justify-center z-30 scroll-mt-4">
        <div
          id="books-section"
          role="group"
          aria-label="Library category"
          className="m3-btn-group max-w-full overflow-x-auto no-scrollbar p-1.5 rounded-full bg-m3-surface-container ring-1 ring-m3-outline-variant/25 shadow-m3-1"
        >
          <button
            type="button"
            aria-pressed={tab === "novels"}
            data-selected={tab === "novels" || undefined}
            onClick={() => setTab("novels")}
            className={cn(
              "m3-btn m3-btn-sm m3-state m3-focus-ring !h-11 !min-h-[44px] px-4 sm:px-5 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer",
              tab === "novels" ? "m3-btn-filled shadow-m3-1" : "m3-btn-surface text-m3-on-surface-variant"
            )}
          >
            <BookOpen className="!w-4 !h-4 shrink-0" />
            <span>Light Novels</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[11px] tabular-nums font-semibold",
                tab === "novels" ? "bg-m3-on-primary/15 text-m3-on-primary" : "bg-m3-surface-container-highest text-m3-on-surface-variant"
              )}
            >
              {novelCount.toLocaleString()}
            </span>
          </button>
          <button
            type="button"
            aria-pressed={tab === "books"}
            data-selected={tab === "books" || undefined}
            onClick={() => setTab("books")}
            className={cn(
              "m3-btn m3-btn-sm m3-state m3-focus-ring !h-11 !min-h-[44px] px-4 sm:px-5 text-xs sm:text-sm font-medium whitespace-nowrap cursor-pointer",
              tab === "books" ? "m3-btn-filled shadow-m3-1" : "m3-btn-surface text-m3-on-surface-variant"
            )}
          >
            <BookMarked className="!w-4 !h-4 shrink-0" />
            <span>Books</span>
            <span
              className={cn(
                "px-2 py-0.5 rounded-full text-[11px] tabular-nums font-semibold",
                tab === "books" ? "bg-m3-on-primary/15 text-m3-on-primary" : "bg-m3-surface-container-highest text-m3-on-surface-variant"
              )}
            >
              {bookCount.toLocaleString()}
            </span>
          </button>
        </div>
      </div>

      {/* Search, Filter & Collapsible A-Z Discovery Scope */}
      <div ref={searchScopeRef} className="w-full flex flex-col items-center z-30">
        <div className="z-30 w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-2.5 sm:mb-3.5 relative flex flex-col items-center">
          <div className="w-full flex items-center justify-center gap-2 sm:gap-3">
            <div className="relative flex-1 min-w-0 w-full sm:max-w-2xl lg:max-w-3xl group">
              <div className="m3-search relative overflow-hidden !pl-4">
                <Search className="h-5 w-5 shrink-0 text-m3-on-surface-variant group-focus-within:text-m3-primary transition-colors duration-200" />
                <input
                  ref={searchRef}
                  type="text"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={searchFocused && quickMatches.length > 0}
                  aria-controls="db-search-results"
                  aria-label={tab === "novels" ? "Search light novels" : "Search books"}
                  placeholder={tab === "novels" ? "Search light novels, titles, or genres..." : "Search books, authors, or topics..."}
                  value={queryInput}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setQueryInput(e.target.value);
                    setActiveIdx(-1);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setQueryInput("");
                      setQuery("");
                      setSearchFocused(false);
                      setActiveIdx(-1);
                      searchRef.current?.blur();
                    }
                    if (e.key === "ArrowDown" && quickMatches.length > 0) {
                      e.preventDefault();
                      setActiveIdx((prev) => (prev + 1) % quickMatches.length);
                    }
                    if (e.key === "ArrowUp" && quickMatches.length > 0) {
                      e.preventDefault();
                      setActiveIdx((prev) => (prev <= 0 ? quickMatches.length - 1 : prev - 1));
                    }
                    if (e.key === "Enter" && quickMatches.length > 0) {
                      const chosen = quickMatches[activeIdx >= 0 ? activeIdx : 0];
                      setSearchFocused(false);
                      router.push(chosen.href);
                    }
                  }}
                  className="w-full bg-transparent px-3 py-2 text-base text-m3-on-surface placeholder:text-m3-on-surface-variant focus:outline-none font-sans"
                />
                {queryInput ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryInput("");
                      setQuery("");
                      setActiveIdx(-1);
                      searchRef.current?.focus();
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

              {/* Live search results dropdown */}
              {searchFocused && queryInput.trim().length > 0 && quickMatches.length > 0 && (
                <div
                  id="db-search-results"
                  role="listbox"
                  className="absolute inset-x-0 top-full z-40 mt-2 overflow-hidden rounded-[28px] bg-m3-surface-container-high text-m3-on-surface p-2 shadow-m3-3 max-h-[min(440px,50dvh)] overflow-y-auto overscroll-contain no-scrollbar"
                >
                  <div className="flex items-center justify-between px-3 pt-2 pb-1 text-[11px] font-semibold text-m3-on-surface-variant select-none">
                    <span>QUICK RESULTS ({quickMatches.length})</span>
                    <span className="text-xs font-normal text-m3-outline">press ↵ to open top</span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    {quickMatches.map((m, i) => (
                      <Link
                        key={m.id}
                        role="option"
                        aria-selected={i === activeIdx}
                        prefetch={false}
                        href={m.href}
                        onMouseEnter={() => setActiveIdx(i)}
                        onClick={() => setSearchFocused(false)}
                        className={cn(
                          "m3-focus-ring flex items-center gap-3.5 rounded-[20px] px-3 py-2.5 outline-none transition-[background-color,border-radius] duration-200 group",
                          i === activeIdx
                            ? "bg-m3-secondary-container text-m3-on-secondary-container"
                            : "[@media(hover:hover)]:hover:bg-m3-surface-container-highest"
                        )}
                      >
                        <span className="relative h-12 w-8.5 shrink-0 overflow-hidden rounded-lg bg-m3-surface-container shadow-m3-1">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={m.cover}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => recoverCoverImage(e.currentTarget)}
                            className="w-full h-full object-cover"
                          />
                        </span>
                        <span className="flex min-w-0 flex-col text-left">
                          <span className="truncate text-sm font-medium text-m3-on-surface">{m.title}</span>
                          <span className="mt-0.5 text-xs text-m3-on-surface-variant truncate">{m.subtitle}</span>
                        </span>
                        <span className="ml-auto flex items-center gap-2 shrink-0">
                          <span className="text-xs font-sans tabular-nums px-2 py-0.5 rounded-full bg-m3-surface-container text-m3-on-surface-variant">
                            #{m.index}
                          </span>
                          <ArrowRight className="h-4 w-4 text-m3-outline" />
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {filtersOpen && (
              <div className="hidden sm:flex items-center gap-2 sm:gap-3 shrink-0 whitespace-nowrap">
                {tab === "books" && (
                  <M3Select
                    label="Topic"
                    value={topic}
                    onChange={setTopic}
                    options={BOOK_TOPIC_OPTIONS}
                    className={cn(
                      "h-14 rounded-[28px] pl-5 pr-4 text-sm font-medium min-w-[9.5rem]",
                      topic ? "bg-m3-secondary-container text-m3-on-secondary-container" : "bg-m3-surface-container-high text-m3-on-surface"
                    )}
                  />
                )}
                <M3Select
                  label="Sort by"
                  value={sortBy}
                  onChange={setSortBy}
                  options={SORT_OPTIONS}
                  className={cn(
                    "h-14 rounded-[28px] pl-5 pr-4 text-sm font-medium min-w-[10.5rem]",
                    sortBy !== "popular" ? "bg-m3-secondary-container text-m3-on-secondary-container" : "bg-m3-surface-container-high text-m3-on-surface"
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
              {hasActiveFilters && <span className="absolute top-3 right-3 w-2 h-2 rounded-full bg-m3-error" />}
            </button>
          </div>

          {/* Mobile Filter & Sort collapsible panel */}
          <div
            aria-hidden={!filtersOpen}
            inert={!filtersOpen || undefined}
            className={cn(
              "grid w-full sm:hidden transition-[grid-template-rows,opacity,transform] duration-200 ease-out z-20",
              filtersOpen ? "grid-rows-[1fr] opacity-100 translate-y-0 pt-2" : "grid-rows-[0fr] opacity-0 -translate-y-2 pointer-events-none"
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="flex flex-col gap-3 p-4 rounded-[28px] bg-m3-surface-container-high text-m3-on-surface shadow-m3-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <SlidersHorizontal className="w-[18px] h-[18px] text-m3-on-surface-variant shrink-0" />
                    <span className="m3-headline text-base text-m3-on-surface">Filter &amp; Sort</span>
                  </div>
                  <button type="button" onClick={() => setFiltersOpen(false)} className="m3-btn m3-btn-xs m3-btn-filled !min-h-[40px] cursor-pointer">
                    Done
                  </button>
                </div>
                <div className={cn("grid gap-2", tab === "books" ? "grid-cols-2" : "grid-cols-1")}>
                  {tab === "books" && (
                    <M3Select
                      label="Topic"
                      value={topic}
                      onChange={setTopic}
                      options={BOOK_TOPIC_OPTIONS}
                      className="w-full h-14 rounded-[28px] pl-4 pr-3.5 text-sm font-medium bg-m3-surface-container-highest text-m3-on-surface"
                    />
                  )}
                  <M3Select
                    label="Sort by"
                    value={sortBy}
                    onChange={setSortBy}
                    options={SORT_OPTIONS}
                    className="w-full h-14 rounded-[28px] pl-4 pr-3.5 text-sm font-medium bg-m3-surface-container-highest text-m3-on-surface"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Collapsible alphabet filter */}
        {showDiscoveryBar && (
          <div className="w-full max-w-4xl lg:max-w-5xl xl:max-w-6xl px-3 sm:px-4 mb-3 sm:mb-4 z-10">
            <div className="rounded-full bg-m3-surface-container px-2 py-1.5">
              <div role="group" aria-label="Filter by starting letter" className="flex items-center gap-0.5 overflow-x-auto no-scrollbar select-none">
                <span className="m3-label text-xs text-m3-on-surface-variant shrink-0 px-2 hidden sm:inline">A-Z</span>
                {ALPHABET_LETTERS.map((letter) => {
                  const isSelected = (letter === "ALL" && letterFilter === "all") || letter === letterFilter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setLetterFilter(letter === "ALL" ? "all" : letter)}
                      className={cn(
                        "m3-state m3-focus-ring shrink-0 min-h-[44px] min-w-[44px] px-2 rounded-full font-sans tabular-nums font-semibold text-xs transition-[background-color,color,border-radius] duration-300 ease-m3-bouncy-fast active:rounded-[8px] cursor-pointer flex items-center justify-center",
                        isSelected ? "bg-m3-primary text-m3-on-primary rounded-[12px]" : "text-m3-on-surface-variant"
                      )}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Results count and layout toggle */}
      <div className="w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] px-3 sm:px-6 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-4 sm:mb-5 z-10">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-sm text-m3-on-surface-variant font-sans tabular-nums min-w-0">
          <h2 className="font-m3-brand text-base sm:text-[1.375rem] leading-tight font-medium text-m3-on-surface whitespace-nowrap">
            {tab === "novels" ? "Light Novels" : "Books"}
          </h2>
          <span className="inline-flex items-center h-7 px-2.5 rounded-full bg-m3-surface-container-high ring-1 ring-m3-outline-variant/20 text-xs font-medium text-m3-on-surface-variant whitespace-nowrap">
            {activeItemsCount < totalBaseCount
              ? `${activeItemsCount.toLocaleString()} of ${totalBaseCount.toLocaleString()}`
              : totalBaseCount.toLocaleString()}
          </span>
          {letterFilter !== "all" && (
            <button type="button" onClick={() => setLetterFilter("all")} data-selected="true" className="m3-chip !min-h-[36px] text-xs cursor-pointer gap-1">
              <span>Letter: {letterFilter}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {tab === "books" && topic && (
            <button type="button" onClick={() => setTopic("")} data-selected="true" className="m3-chip !min-h-[36px] text-xs cursor-pointer gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{topic}</span>
              <X className="w-3 h-3" />
            </button>
          )}
          {hasAnyReset && (
            <button type="button" onClick={resetAll} className="m3-btn m3-btn-xs m3-btn-text m3-state m3-focus-ring !min-h-[44px] cursor-pointer">
              <RotateCcw className="!w-4 !h-4" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0 ml-auto">
          <button
            type="button"
            disabled={Boolean(surprise)}
            aria-busy={Boolean(surprise)}
            onClick={handleSurprise}
            title={surprise ? `Opening ${surprise.title}...` : "Open a random title from the current catalog"}
            className={cn(
              "m3-btn m3-btn-sm m3-btn-tonal m3-state m3-focus-ring !min-h-[44px] cursor-pointer",
              surprise && "!opacity-90 cursor-wait"
            )}
          >
            {surprise ? (
              <>
                <ExpressiveLoader size={18} bare className="text-current" label="Opening title" />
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

          <div className="m3-btn-group shrink-0" role="group" aria-label="Catalog layout view">
            <button
              type="button"
              aria-pressed={view === "grid"}
              onClick={() => setViewMode("grid")}
              className={cn(
                "m3-btn m3-icon-btn m3-btn-sm m3-btn-wide m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] cursor-pointer",
                view === "grid" ? "m3-btn-filled" : "m3-btn-surface"
              )}
              title="Grid View"
              aria-label="Grid View"
            >
              <LayoutGrid />
            </button>
            <button
              type="button"
              aria-pressed={view === "compact"}
              onClick={() => setViewMode("compact")}
              className={cn(
                "m3-btn m3-icon-btn m3-btn-sm m3-btn-wide m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] cursor-pointer",
                view === "compact" ? "m3-btn-filled" : "m3-btn-surface"
              )}
              title="Compact List View"
              aria-label="Compact List View"
            >
              <List />
            </button>
          </div>
        </div>
      </div>

      {/* Main Catalog Grid / Compact List */}
      <main className="flex-1 w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] px-3 sm:px-6 pb-16 space-y-6">
        {tab === "novels" ? (
          novelsLoading && novels.length === 0 ? (
            <CatalogSkeleton />
          ) : filteredNovels.length === 0 ? (
            <EmptyState onReset={resetAll} />
          ) : (
            <>
              {view === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-5 w-full justify-items-center">
                  {filteredNovels.map((n, i) => (
                    <CatalogSquircleCard
                      key={n.id}
                      href={`/series?id=${encodeURIComponent(n.id)}`}
                      index={i + 1}
                      enterIndex={i < 12 ? i : undefined}
                      eager={i < 6}
                      title={n.title}
                      meta={`${n.volumes} vol${n.volumes === 1 ? "" : "s"} · ${ranobeYear(n.startDate)}`}
                      badgeLabel={readingMap.get(n.id) !== undefined ? `Ch ${readingMap.get(n.id)}` : undefined}
                      cover={n.cover || PLACEHOLDER_COVER}
                      referrerPolicy="no-referrer"
                      onCoverError={recoverCoverImage}
                    />
                  ))}
                  <ExternalCatalogCard
                    href="https://anilist.co/search/manga?format=NOVEL"
                    title="Browse AniList"
                    desc="Explore full release calendars and official series entries."
                    cta="Open AniList →"
                    compact={false}
                  />
                </div>
              ) : (
                <div className="flex flex-col gap-2 w-full max-w-4xl mx-auto">
                  {filteredNovels.map((n, i) => (
                    <CatalogCompactRowCard
                      key={n.id}
                      href={`/series?id=${encodeURIComponent(n.id)}`}
                      index={i + 1}
                      title={n.title}
                      chipLabel={readingMap.get(n.id) !== undefined ? `Ch ${readingMap.get(n.id)}` : undefined}
                      metaPrimary={`${n.volumes} vol${n.volumes === 1 ? "" : "s"}`}
                      metaSecondary={String(ranobeYear(n.startDate))}
                      metaTertiary="AniList"
                      cover={n.cover || PLACEHOLDER_COVER}
                      referrerPolicy="no-referrer"
                      onCoverError={recoverCoverImage}
                    />
                  ))}
                  <ExternalCatalogCard
                    href="https://anilist.co/search/manga?format=NOVEL"
                    title="Browse AniList"
                    desc="Explore full release calendars and official series entries"
                    cta="Open AniList"
                    compact
                  />
                </div>
              )}
              {novelPage < novelTotalPages && (
                <LoadMoreRow loading={novelsLoading} shown={novels.length} total={novelCount} onMore={loadMoreNovels} />
              )}
            </>
          )
        ) : booksLoading && books.length === 0 ? (
          <CatalogSkeleton />
        ) : filteredBooks.length === 0 ? (
          <EmptyState onReset={resetAll} />
        ) : (
          <>
            {view === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-5 w-full justify-items-center">
                {filteredBooks.map((b, i) => (
                  <CatalogSquircleCard
                    key={b.id}
                    href={`/series?id=${encodeURIComponent(b.id)}`}
                    index={i + 1}
                    enterIndex={i < 12 ? i : undefined}
                    eager={i < 6}
                    title={b.title}
                    meta={`${b.author} · ${b.year}`}
                    badgeLabel={readingMap.get(b.id) !== undefined ? `Ch ${readingMap.get(b.id)}` : undefined}
                    cover={b.cover || PLACEHOLDER_COVER}
                    referrerPolicy="no-referrer"
                    onCoverError={recoverCoverImage}
                  />
                ))}
                <ExternalCatalogCard
                  href="https://www.gutenberg.org/"
                  title="Project Gutenberg"
                  desc="View official public-domain metadata and editions."
                  cta="Open Gutenberg →"
                  compact={false}
                />
              </div>
            ) : (
              <div className="flex flex-col gap-2 w-full max-w-4xl mx-auto">
                {filteredBooks.map((b, i) => (
                  <CatalogCompactRowCard
                    key={b.id}
                    href={`/series?id=${encodeURIComponent(b.id)}`}
                    index={i + 1}
                    title={b.title}
                    chipLabel={readingMap.get(b.id) !== undefined ? `Ch ${readingMap.get(b.id)}` : undefined}
                    metaPrimary={b.genre}
                    metaSecondary={String(b.year)}
                    metaTertiary={b.author}
                    cover={b.cover || PLACEHOLDER_COVER}
                    referrerPolicy="no-referrer"
                    onCoverError={recoverCoverImage}
                  />
                ))}
                <ExternalCatalogCard
                  href="https://www.gutenberg.org/"
                  title="Project Gutenberg"
                  desc="View official public-domain metadata and editions"
                  cta="Open Gutenberg"
                  compact
                />
              </div>
            )}
            {bookHasNext && (
              <LoadMoreRow loading={booksLoading} shown={books.length} total={bookCount} onMore={loadMoreBooks} />
            )}
          </>
        )}
      </main>

      <ThemePickerSheet
        open={themeSheetOpen}
        onClose={() => setThemeSheetOpen(false)}
        theme={theme}
        onSelect={(id) => {
          setTheme(id);
          saveTheme(id);
        }}
      />

      {surprise && (
        <SurpriseToast
          title={surprise.title}
          cover={surprise.cover}
          statusText={`Opening ${tab === "novels" ? "novel" : "book"}...`}
          onDismiss={() => setSurprise(null)}
        />
      )}

      <NovelShellFooter mode="database" homeHref="/database" homeLabel="Database" />
    </div>
  );
}

function ExternalCatalogCard({
  href,
  title,
  desc,
  cta,
  compact,
}: {
  href: string;
  title: string;
  desc: string;
  cta: string;
  compact: boolean;
}) {
  if (compact) {
    return (
      <article className="w-full">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="m3-card-interactive m3-state m3-focus-ring flex items-center gap-3 sm:gap-4 p-2 sm:p-2.5 rounded-[20px] bg-m3-surface-container-low text-m3-on-surface outline-2 -outline-offset-2 outline-dashed outline-m3-outline-variant group [@media(hover:hover)]:hover:-translate-y-0.5 cursor-pointer"
        >
          <div className="relative w-11 h-15 sm:w-13 sm:h-17 rounded-[12px] bg-m3-primary-container text-m3-on-primary-container shrink-0 flex items-center justify-center">
            <ExternalLink className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
            <h3 className="m3-headline text-[15px] sm:text-base text-m3-on-surface truncate">{title}</h3>
            <p className="text-xs text-m3-on-surface-variant font-sans truncate">{desc}</p>
          </div>
          <div className="shrink-0 text-m3-primary pr-1 flex items-center gap-1 text-xs font-medium">
            <span className="hidden sm:inline">{cta}</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </a>
      </article>
    );
  }
  return (
    <article className="group relative flex flex-col w-full h-full justify-self-center max-w-none sm:max-w-[380px]">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="m3-card-interactive block relative z-10 w-full h-full rounded-[24px] sm:rounded-[28px] m3-focus-ring"
      >
        <div className="relative aspect-[3/4] w-full rounded-[24px] sm:rounded-[28px] [a:active>&]:rounded-[18px] overflow-hidden bg-m3-surface-container text-m3-on-surface outline-2 -outline-offset-2 outline-dashed outline-m3-outline-variant transition-[transform,border-radius,background-color] duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:-translate-y-1 [@media(hover:hover)]:group-hover:bg-m3-surface-container-high flex flex-col items-center justify-center p-3 sm:p-6 text-center select-none">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-[16px] sm:rounded-[20px] bg-m3-primary-container text-m3-on-primary-container flex items-center justify-center">
            <ExternalLink className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <h3 className="mt-3 sm:mt-4 m3-headline text-base sm:text-xl text-m3-on-surface">{title}</h3>
          <p className="mt-1 text-xs sm:text-sm text-m3-on-surface-variant max-w-[220px] leading-snug line-clamp-2 sm:line-clamp-none">{desc}</p>
          <span className="mt-3 inline-flex items-center h-8 px-3 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-xs font-medium">{cta}</span>
        </div>
      </a>
    </article>
  );
}

function LoadMoreRow({ loading, shown, total, onMore }: { loading: boolean; shown: number; total: number; onMore: () => void }) {
  return (
    <div className="pt-6 flex flex-col items-center gap-2">
      <p className="text-xs text-m3-on-surface-variant tabular-nums">
        Showing {shown.toLocaleString()} of {total.toLocaleString()}
      </p>
      <button type="button" disabled={loading} onClick={onMore} className="m3-btn m3-btn-filled m3-btn-md m3-state m3-focus-ring font-semibold cursor-pointer disabled:opacity-60">
        {loading ? "Loading…" : "Load More (+24)"}
      </button>
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-5 w-full">
      {Array.from({ length: 14 }).map((_, i) => (
        <div key={i} className="m3-skeleton rounded-[24px] sm:rounded-[28px] aspect-[3/4] w-full" />
      ))}
    </div>
  );
}

function EmptyState({ onReset }: { onReset: () => void }) {
  return (
    <div className="py-12 px-6 my-4 rounded-[28px] bg-m3-surface-container text-center text-m3-on-surface-variant w-full max-w-md mx-auto flex flex-col items-center gap-3 shadow-m3-2">
      <div className="w-12 h-12 rounded-[20px] bg-m3-surface-container-high flex items-center justify-center">
        <Search className="w-5 h-5" />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-semibold text-m3-on-surface">No titles found</p>
        <p className="text-xs text-m3-on-surface-variant">Try another search term or clear active filters.</p>
      </div>
      <button type="button" onClick={onReset} className="m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring cursor-pointer">
        <RotateCcw className="!w-4 !h-4" />
        <span>Clear filters &amp; search</span>
      </button>
    </div>
  );
}
