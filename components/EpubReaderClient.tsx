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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  // Fast direct O(1) IndexedDB lookup when opening ?book=<id> (never flashes import page!)
  useEffect(() => {
    let alive = true;
    const chParam = Number(searchParams?.get("ch"));
    const pctParam = searchParams?.get("pct");

    if (requestedBookId) {
      setResolvingBook(true);
      getLocalBook(requestedBookId)
        .then((hit) => {
          if (!alive) return;
          if (hit) {
            setActiveBook(hit);
            setChapterIndex(Math.max(1, Number.isFinite(chParam) && chParam > 0 ? chParam : hit.lastChapter || 1));
            const restorePct =
              pctParam !== null && Number.isFinite(Number(pctParam))
                ? Number(pctParam)
                : hit.lastScrollPct || 0;
            if (restorePct > 2) pendingScrollPctRef.current = restorePct;
          } else {
            setActiveBook(null);
            setError("That local book could not be found in this browser's storage.");
          }
          setResolvingBook(false);
        })
        .catch(() => {
          if (!alive) return;
          setResolvingBook(false);
        });
      return () => {
        alive = false;
      };
    }

    setResolvingBook(false);
    listLocalBooks()
      .then((rows) => {
        if (alive) setBooks(rows);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [requestedBookId, searchParams]);

  // Load bookmarks for active book
  useEffect(() => {
    if (!activeBook) {
      setBookmarks([]);
      return;
    }
    listLocalBookmarks(activeBook.id).then(setBookmarks).catch(() => {});
  }, [activeBook]);

  // Reader settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"interface" | "readability" | "appearance">("appearance");
  const [readerLayoutUI, setReaderLayoutUI] = useState<"classic" | "pcdock" | "vortex">("vortex");
  const [customWidth, setCustomWidth] = useState(760);
  const [margins, setMargins] = useState<"narrow" | "normal" | "wide" | "custom">("normal");
  const [textAlign, setTextAlign] = useState<"left" | "justify" | "center" | "right">("left");
  const [showReadingTimePill, setShowReadingTimePill] = useState(true);
  const [hideIllustrations, setHideIllustrations] = useState(false);
  const [autoscrollActive, setAutoscrollActive] = useState(false);
  const [autoscrollSpeed, setAutoscrollSpeed] = useState(1);
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>("lora");
  const [fontSize, setFontSize] = useState(19);
  const [lineHeight, setLineHeight] = useState(1.85);
  const [fontWeight, setFontWeight] = useState(400);
  const [indentParagraphs, setIndentParagraphs] = useState(false);
  const [autoHyphenation, setAutoHyphenation] = useState(false);
  const [theme, setTheme] = useState<ReaderTheme>("dark");
  const [customAccentColor, setCustomAccentColor] = useState("#a8c7fa");
  const [fontColor, setFontColor] = useState("");
  const [isMobileSize, setIsMobileSize] = useState(false);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"toc" | "bookmarks">("toc");
  const [searchQuery, setSearchQuery] = useState("");
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [tocSortOrder, setTocSortOrder] = useState<"asc" | "desc">("asc");
  const [bookmarkFilterScope, setBookmarkFilterScope] = useState<"all" | "current">("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const {
    ttsOpen,
    setTtsOpen,
    ttsCollapsed,
    setTtsCollapsed,
    ttsPlaying,
    ttsRate,
    setTtsRate,
    ttsVoiceName,
    setTtsVoiceName,
    ttsVoices,
    ttsIndex,
    sliderValue,
    setSliderValue,
    subscribeTtsSentence,
    getTtsSentence,
    ttsPseudoParagraphs,
    loadVoices,
    stopTts,
    speakFrom,
    openTts,
  } = useReaderTts({ resetKey: `${activeBook?.id ?? ""}:${chapterIndex}`, selectFirstVoice: true });

  const readerContentRef = useRef<HTMLDivElement | null>(null);
  const chapterElapsedRef = useRef(0);
  const pctLabelRef = useRef<HTMLSpanElement | null>(null);
  const ringCircleRef = useRef<SVGCircleElement | null>(null);
  const seekbarRef = useRef<ReaderSeekbarHandle | null>(null);

  const paintSeekbar = useCallback((pct: number) => {
    const c = Math.max(0, Math.min(100, pct));
    if (pctLabelRef.current) pctLabelRef.current.textContent = String(Math.round(c));
    if (ringCircleRef.current) ringCircleRef.current.setAttribute("stroke-dashoffset", `${100 - c}`);
    seekbarRef.current?.paint(c);
  }, []);

  const themePalette = THEME_COLORS[theme] ?? THEME_COLORS.dark;
  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);
  const effectiveFontColor = fontColor || themePalette.fg;

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsMobileSize(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const savedTheme = getLocalReaderTheme() as ReaderTheme;
    if (savedTheme && ALL_THEMES.some((t) => t.id === savedTheme)) setTheme(savedTheme);
    const prefs = getLocalReaderUiPrefs();
    setReaderLayoutUI(prefs.readerLayoutUI);
    setCustomWidth(prefs.customWidth);
    setTextAlign(prefs.textAlign);
    setShowReadingTimePill(prefs.showReadingTimePill);
    setHideIllustrations(prefs.hideIllustrations);
    setAutoscrollSpeed(prefs.autoscrollSpeed);
    setFontFamily(prefs.fontFamily as ReaderFontFamily);
    setFontSize(prefs.fontSize);
    setLineHeight(prefs.lineHeight);
    setFontWeight(prefs.fontWeight);
    setIndentParagraphs(prefs.indentParagraphs);
    setAutoHyphenation(prefs.autoHyphenation);
    setCustomAccentColor(prefs.customAccentColor);
    setFontColor(prefs.fontColor);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Persist local reader preferences whenever changed
  useEffect(() => {
    saveLocalReaderUiPrefs({
      readerLayoutUI,
      customWidth,
      textAlign,
      showReadingTimePill,
      hideIllustrations,
      autoscrollSpeed,
      fontFamily,
      fontSize,
      lineHeight,
      fontWeight,
      indentParagraphs,
      autoHyphenation,
      customAccentColor,
      fontColor,
    });
  }, [
    readerLayoutUI,
    customWidth,
    textAlign,
    showReadingTimePill,
    hideIllustrations,
    autoscrollSpeed,
    fontFamily,
    fontSize,
    lineHeight,
    fontWeight,
    indentParagraphs,
    autoHyphenation,
    customAccentColor,
    fontColor,
  ]);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  const applyTheme = useCallback((next: ReaderTheme) => {
    setTheme(next);
    saveLocalReaderTheme(next);
  }, []);

  const handleFiles = async (fileList: FileList | null | undefined) => {
    if (!fileList?.length) return;
    const supported = Array.from(fileList).filter((f) => /\.(epub|pdf|txt|md)$/i.test(f.name));
    if (!supported.length) {
      setError("No supported .epub, .pdf, .txt, or .md files found in selection.");
      return;
    }
    setError(null);
    setParsing(true);
    let lastOpened: StoredLocalBook | null = null;
    try {
      for (let i = 0; i < supported.length; i++) {
        const file = supported[i];
        setImportProgress(`Importing ${i + 1} / ${supported.length}: ${file.name}`);
        try {
          const parsed = await parseLocalBookFile(file);
          const { stored } = await saveLocalBook(parsed, {
            fileName: file.name,
            fileSizeBytes: file.size,
          });
          setBooks((prev) => [stored, ...prev.filter((x) => x.id !== stored.id)]);
          lastOpened = stored;
        } catch {
          setError(`Skipped unreadable file: ${file.name}`);
        }
      }
      if (supported.length === 1 && lastOpened) {
        setActiveBook(lastOpened);
        setChapterIndex(1);
        window.scrollTo({ top: 0, behavior: "auto" });
      }
    } finally {
      setParsing(false);
      setImportProgress(null);
    }
  };

  const openStoredBook = (b: StoredLocalBook) => {
    setActiveBook(b);
    setChapterIndex(Math.max(1, b.lastChapter || 1));
    if ((b.lastScrollPct || 0) > 2) pendingScrollPctRef.current = b.lastScrollPct;
    else window.scrollTo({ top: 0, behavior: "auto" });
  };

  const removeStoredBook = async (id: string) => {
    await deleteLocalBook(id).catch(() => {});
    setBooks((prev) => prev.filter((x) => x.id !== id));
  };

  const filteredBooks = useMemo(() => {
    const q = shelfQuery.trim().toLowerCase();
    if (!q) return books;
    return books.filter((b) => b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q));
  }, [books, shelfQuery]);

  const currentChapter = useMemo(() => {
    if (!activeBook) return null;
    return activeBook.chapters.find((c) => c.index === chapterIndex) || activeBook.chapters[0] || null;
  }, [activeBook, chapterIndex]);

  const prevCh = activeBook && currentChapter ? activeBook.chapters.find((c) => c.index === currentChapter.index - 1) : null;
  const nextCh = activeBook && currentChapter ? activeBook.chapters.find((c) => c.index === currentChapter.index + 1) : null;

  const tocItems: TocItem[] = useMemo(
    () => (activeBook?.chapters || []).map((c) => ({ label: c.title, href: `#ch-${c.index}`, index: c.index })),
    [activeBook]
  );

  const filteredToc = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q ? tocItems.filter((t) => t.label.toLowerCase().includes(q) || String(t.index).includes(q)) : tocItems;
    return tocSortOrder === "desc" ? [...list].reverse() : list;
  }, [tocItems, searchQuery, tocSortOrder]);

  // Live local reading session timer (strictly IndexedDB local books & novels)
  useEffect(() => {
    if (!activeBook || !currentChapter) return;
    sessionStartRef.current = Date.now();
    const flush = () => {
      if (!sessionStartRef.current) return;
      const elapsedSec = Math.floor((Date.now() - sessionStartRef.current) / 1000);
      sessionStartRef.current = Date.now();
      if (elapsedSec >= 3) {
        recordLocalReadingDelta(activeBook.id, elapsedSec).catch(() => {});
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") flush();
      else sessionStartRef.current = Date.now();
    }, 15000);
    const onVis = () => {
      if (document.visibilityState === "hidden") flush();
      else sessionStartRef.current = Date.now();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [activeBook, currentChapter]);

  // Ref-driven progress ring, seekbar, restore scroll, and auto chapter completion
  useEffect(() => {
    if (!activeBook || !currentChapter) return;

    // Restore saved scroll position once content mounts
    if (pendingScrollPctRef.current !== null) {
      const targetPct = pendingScrollPctRef.current;
      pendingScrollPctRef.current = null;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          const scrollable = document.documentElement.scrollHeight - window.innerHeight;
          if (scrollable > 0) {
            window.scrollTo({ top: (targetPct / 100) * scrollable, behavior: "auto" });
          }
          paintSeekbar(targetPct);
        });
      });
    }

    let saveTimer = 0;
    let completedSent = false;
    const onScroll = () => {
      if (seekbarRef.current?.isSeeking()) return;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      const pct = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
      paintSeekbar(pct);
      if (!completedSent && pct >= 90) {
        completedSent = true;
        markLocalChapterCompleted(activeBook.id, currentChapter.index, currentChapter.wordCount).catch(() => {});
      }
      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        updateLocalBookProgress(activeBook.id, currentChapter.index, pct).catch(() => {});
        setBooks((prev) =>
          prev.map((x) =>
            x.id === activeBook.id ? { ...x, lastChapter: currentChapter.index, lastScrollPct: Math.round(pct) } : x
          )
        );
      }, 600);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.clearTimeout(saveTimer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [activeBook, currentChapter, paintSeekbar]);

  // Autoscroll
  useAutoscroll(autoscrollActive && Boolean(activeBook), autoscrollSpeed);

  // Keyboard shortcuts
  useEffect(() => {
    if (!activeBook) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA|SELECT/.test(target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if ((k === "arrowleft" || k === "h") && prevCh) {
        setChapterIndex(prevCh.index);
        window.scrollTo({ top: 0, behavior: "auto" });
      } else if ((k === "arrowright" || k === "l") && nextCh) {
        setChapterIndex(nextCh.index);
        window.scrollTo({ top: 0, behavior: "auto" });
      } else if (k === "m") setSidebarOpen((v) => !v);
      else if (k === "s") setSettingsOpen((v) => !v);
      else if (k === "t") {
        const i = ALL_THEMES.findIndex((t) => t.id === theme);
        applyTheme(ALL_THEMES[(i + 1) % ALL_THEMES.length].id);
      } else if (k === "f") {
        if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        else document.documentElement.requestFullscreen?.().catch(() => {});
      } else if (k === "+" || k === "=") setFontSize((v) => Math.min(36, v + 1));
      else if (k === "-") setFontSize((v) => Math.max(12, v - 1));
      else if (k === "/") {
        e.preventDefault();
        setSidebarOpen(true);
        setSidebarTab("toc");
        setFocusSearchTrigger((n) => n + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeBook, prevCh, nextCh, theme, applyTheme]);

  const openReadAloud = () => {
    if (!currentChapter) return;
    const parts = currentChapter.text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 2);
    openTts(parts.length ? parts : [currentChapter.title]);
    setMenuOpen(false);
  };

  const handleBookmarkCurrent = async () => {
    if (!activeBook || !currentChapter) return;
    const scrollable = document.documentElement.scrollHeight - window.innerHeight;
    const pct = scrollable > 0 ? Math.max(0, Math.min(100, (window.scrollY / scrollable) * 100)) : 0;
    const selection = window.getSelection?.()?.toString().trim().slice(0, 240) || "";
    const created = await addLocalBookmark({
      bookId: activeBook.id,
      bookTitle: activeBook.title,
      chapterIndex: currentChapter.index,
      chapterTitle: currentChapter.title,
      scrollPct: Math.round(pct),
      quote: selection || undefined,
    });
    setBookmarks((prev) => [created, ...prev]);
    showToast(`Saved bookmark at Ch ${currentChapter.index} (${Math.round(pct)}%)`);
  };

  const handleRateBook = async (stars: number) => {
    if (!activeBook) return;
    const next = activeBook.rating === stars ? 0 : stars;
    const updated = await updateLocalBookMeta(activeBook.id, { rating: next });
    if (updated) {
      setActiveBook(updated);
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    }
    showToast(next ? `Rated ${next}/5 stars` : "Rating cleared");
  };

  const handleToggleFinished = async () => {
    if (!activeBook) return;
    const nextShelf = activeBook.shelf === "finished" ? "reading" : "finished";
    const updated = await updateLocalBookMeta(activeBook.id, { shelf: nextShelf });
    if (updated) {
      setActiveBook(updated);
      setBooks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)));
    }
    showToast(nextShelf === "finished" ? "Marked as Finished!" : "Moved back to Reading");
  };

  const jumpChapter = (idx: number, advanceFromPrev = false) => {
    if (advanceFromPrev && activeBook && currentChapter && idx > currentChapter.index) {
      markLocalChapterCompleted(activeBook.id, currentChapter.index, currentChapter.wordCount).catch(() => {});
    }
    setChapterIndex(idx);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "auto" });
  };

  const sliderTrackBackground = (pct: number) =>
    `linear-gradient(to right, var(--m3-primary) ${pct}%, var(--m3-surface-container-highest) ${pct}%)`;

  const resolvedFont = FONT_FAMILY_MAP[fontFamily] || "var(--font-lora), Georgia, serif";

  // Dedicated M3 Expressive loading skeleton while resolving ?book=<id> (prevents import page flash)
  if (!activeBook && resolvingBook) {
    return (
      <div
        data-reader-viewport="true"
        className={cn("min-h-screen flex flex-col font-m3-brand", scheme)}
        style={{ backgroundColor: themePalette.bg, color: effectiveFontColor }}
      >
        <header className="fixed top-[max(0.65rem,env(safe-area-inset-top,0px))] inset-x-3 sm:inset-x-0 sm:mx-auto sm:w-[92%] max-w-4xl z-40 h-14 px-3 rounded-full bg-m3-surface-container-high/95 shadow-m3-3 ring-1 ring-m3-outline-variant/35 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full m3-skeleton shrink-0" />
            <div className="space-y-1.5">
              <div className="h-2.5 w-28 rounded-full m3-skeleton" />
              <div className="h-3 w-40 rounded-full m3-skeleton" />
            </div>
          </div>
          <div className="w-9 h-9 rounded-full m3-skeleton shrink-0" />
        </header>

        <main className="flex-1 w-full max-w-[760px] mx-auto px-5 sm:px-8 pt-28 pb-24 flex flex-col items-center gap-8">
          <ExpressiveLoader size={52} label="Opening book" />
          <div className="w-full space-y-3">
            <div className="h-8 w-3/4 mx-auto rounded-full m3-skeleton" />
            <div className="h-3 w-36 mx-auto rounded-full m3-skeleton" />
          </div>
          <div className="w-full space-y-3 pt-4">
            <div className="h-4 w-full rounded-full m3-skeleton" />
            <div className="h-4 w-[94%] rounded-full m3-skeleton" />
            <div className="h-4 w-[88%] rounded-full m3-skeleton" />
            <div className="h-4 w-[96%] rounded-full m3-skeleton" />
            <div className="h-4 w-2/3 rounded-full m3-skeleton" />
          </div>
        </main>
      </div>
    );
  }

  // Importer / Library View when no EPUB is open
  if (!activeBook) {
    return (
      <div className={cn("relative min-h-screen flex flex-col overflow-x-clip bg-m3-surface-container-lowest text-m3-on-surface font-m3-brand", scheme)}>
        {/* Ambient hero backdrop */}
        <AmbientBackdrop className="h-[480px] sm:h-[580px]" />

        <header className="sticky top-0 z-40 h-16 px-4 sm:px-6 bg-m3-surface-container/90 backdrop-blur-md border-b border-m3-outline-variant/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/library" className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[40px] shrink-0">
              <ArrowLeft className="w-4 h-4" />
              <span>My Library</span>
            </Link>
            <h1 className="font-semibold text-base sm:text-lg truncate">Local Book Reader</h1>
          </div>
          <UserMenu profileMode="local" />
        </header>

        <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="text-center space-y-3">
            <M3Shape shape="cookie9" morphTo="sunny8" className="mx-auto w-16 h-16 bg-m3-primary-container text-m3-on-primary-container">
              <FileUp className="w-7 h-7" />
            </M3Shape>
            <h2 className="m3-display text-3xl sm:text-4xl font-bold tracking-tight">Import Any Book or Light Novel</h2>
            <p className="text-sm text-m3-on-surface-variant max-w-xl mx-auto">
              Open any DRM-free <code className="px-1.5 py-0.5 rounded bg-m3-surface-container-highest">.epub</code>,{" "}
              <code className="px-1.5 py-0.5 rounded bg-m3-surface-container-highest">.pdf</code>,{" "}
              <code className="px-1.5 py-0.5 rounded bg-m3-surface-container-highest">.txt</code>, or{" "}
              <code className="px-1.5 py-0.5 rounded bg-m3-surface-container-highest">.md</code> file from your device. Parsed <strong>100% locally inside your browser</strong>—never uploaded or stored on any server.
            </p>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-secondary-container text-m3-on-secondary-container text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Client-side only · Zero uploads
            </span>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={cn(
              "rounded-[32px] border-2 border-dashed p-10 sm:p-14 text-center space-y-4 transition-colors",
              dragging
                ? "border-m3-primary bg-m3-primary-container/30"
                : "border-m3-outline-variant/50 bg-m3-surface-container-low"
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".epub,.pdf,.txt,.md,application/epub+zip,application/pdf,text/plain,text/markdown"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <input
              ref={folderInputRef}
              type="file"
              multiple
              {...({ webkitdirectory: "", directory: "" } as React.InputHTMLAttributes<HTMLInputElement>)}
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
            <Upload className="w-10 h-10 mx-auto text-m3-primary" />
            <div className="space-y-1">
              <p className="text-base font-semibold">{importProgress || (parsing ? "Parsing files…" : "Drag & drop .epub, .pdf, .txt, or .md files here")}</p>
              <p className="text-xs text-m3-on-surface-variant">Saved locally in IndexedDB — supports full nested folders, never uploaded</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                disabled={parsing}
                onClick={() => fileInputRef.current?.click()}
                className="m3-btn m3-btn-filled m3-btn-md font-semibold cursor-pointer"
              >
                {parsing ? "Importing…" : "Import Book Files"}
              </button>
              <button
                type="button"
                disabled={parsing}
                onClick={() => folderInputRef.current?.click()}
                className="m3-btn m3-btn-tonal m3-btn-md font-semibold cursor-pointer"
              >
                Import Folder
              </button>
            </div>
            {error && <p className="text-xs text-m3-error font-medium">{error}</p>}
          </div>

          {books.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-m3-on-surface uppercase tracking-wider">
                  Your Local Bookshelf ({books.length})
                </h3>
                <div className="flex items-center gap-2 min-w-0">
                  <div className="m3-search !h-11 !pl-3 !pr-3 min-w-[160px] flex-1 sm:w-56">
                    <Search className="w-4 h-4 shrink-0 text-m3-on-surface-variant pointer-events-none" aria-hidden="true" />
                    <input
                      type="search"
                      value={shelfQuery}
                      onChange={(e) => setShelfQuery(e.target.value)}
                      placeholder="Filter shelf…"
                      aria-label="Filter shelf"
                      className="text-sm sm:text-xs"
                    />
                  </div>
                  <NovelViewToggle value={shelfView} onChange={setShelfView} />
                </div>
              </div>

              {shelfView === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-5">
                  {filteredBooks.map((b, i) => (
                    <div key={b.id} className="group relative flex flex-col rounded-[24px] sm:rounded-[28px] overflow-hidden bg-m3-surface-container border border-m3-outline-variant/25 [@media(hover:hover)]:hover:border-m3-primary/45 transition-[transform,border-color,box-shadow] duration-300 ease-m3-bouncy [@media(hover:hover)]:hover:-translate-y-1">
                      <button
                        type="button"
                        onClick={() => openStoredBook(b)}
                        className="relative aspect-[3/4] w-full overflow-hidden text-left cursor-pointer flex flex-col justify-end p-3 sm:p-4"
                      >
                        <div className="absolute inset-0 z-0 bg-m3-surface-container-high">
                          {b.coverDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={b.coverDataUrl} alt={b.title} className="w-full h-full object-cover transition-transform duration-500 ease-m3-spatial [@media(hover:hover)]:group-hover:scale-[1.03]" />
                          ) : (
                            <div className="w-full h-full grid place-items-center">
                              <BookOpen className="w-8 h-8 opacity-40" />
                            </div>
                          )}
                          <div className="absolute inset-0 pointer-events-none" style={CARD_GRADIENT_STYLE} />
                        </div>
                        <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/55 text-white backdrop-blur-sm ring-1 ring-white/15 text-[10px] font-semibold tabular-nums">
                          Ch {b.lastChapter || 1}/{b.chapters.length}
                        </span>
                        <span className="absolute top-2.5 right-2.5 z-10 bg-m3-primary-container text-m3-on-primary-container rounded-full min-w-[1.6rem] h-[1.6rem] px-1.5 flex items-center justify-center text-[11px] font-sans tabular-nums font-semibold">
                          {i + 1}
                        </span>
                        <div className="relative z-10">
                          <div className="m3-headline text-xs sm:text-sm font-semibold line-clamp-2 text-m3-on-surface">{b.title}</div>
                          <div className="text-[11px] text-m3-on-surface-variant truncate">{b.author}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${b.title}`}
                        onClick={() => removeStoredBook(b.id)}
                        className="absolute bottom-2.5 right-2.5 z-20 w-9 h-9 rounded-full bg-black/55 text-white backdrop-blur-sm ring-1 ring-white/15 grid place-items-center opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredBooks.map((b) => (
                    <div key={b.id} className="rounded-[24px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-3 flex items-center gap-3">
                      {b.coverDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={b.coverDataUrl} alt={b.title} className="w-12 aspect-[2/3] rounded-[12px] object-cover shrink-0" />
                      ) : (
                        <div className="w-12 aspect-[2/3] rounded-[12px] bg-m3-surface-container-highest grid place-items-center shrink-0">
                          <BookOpen className="w-5 h-5 opacity-50" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-sm font-semibold truncate">{b.title}</div>
                        <div className="text-xs text-m3-on-surface-variant truncate">{b.author}</div>
                        <div className="text-[11px] text-m3-on-surface-variant tabular-nums">
                          Ch {b.lastChapter || 1}/{b.chapters.length} · {b.lastScrollPct || 0}% · {b.totalWords.toLocaleString()} words
                        </div>
                      </div>
                      <button type="button" onClick={() => openStoredBook(b)} className="m3-btn m3-btn-filled m3-btn-sm !min-h-[44px] text-xs cursor-pointer">
                        {(b.lastChapter || 1) > 1 || (b.lastScrollPct || 0) > 2 ? "Resume" : "Read"}
                      </button>
                      <button type="button" aria-label={`Remove ${b.title}`} onClick={() => removeStoredBook(b.id)} className="w-11 h-11 rounded-full grid place-items-center [@media(hover:hover)]:hover:bg-m3-surface-container-highest cursor-pointer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </main>
        <NovelShellFooter mode="reader" backHref="/library" backLabel="My Library" />
      </div>
    );
  }

  // Active EPUB Reader View (100% same full production M3 Expressive reader!)
  return (
    <div
      data-reader-viewport="true"
      className={cn("min-h-screen transition-colors duration-300", scheme)}
      style={{ backgroundColor: themePalette.bg, color: effectiveFontColor }}
    >
      <header
        className={cn(
          "fixed z-40 select-none flex items-center justify-between gap-1.5 sm:gap-2 bg-m3-surface-container-high/95 text-m3-on-surface shadow-m3-3 backdrop-blur-md",
          readerLayoutUI === "pcdock"
            ? "top-0 left-0 right-0 pt-[env(safe-area-inset-top,0px)] h-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:h-[calc(4rem+env(safe-area-inset-top,0px))] px-2 sm:px-4 md:px-6 rounded-none border-b border-m3-outline-variant/25"
            : "top-[max(0.75rem,env(safe-area-inset-top,0px))] inset-x-3 sm:inset-x-0 sm:mx-auto sm:w-[92%] max-w-3xl h-16 pl-1.5 pr-2 sm:px-2 rounded-full ring-1 ring-m3-outline-variant/30"
        )}
      >
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 sm:flex-initial">
          <button
            type="button"
            onClick={() => {
              stopTts();
              setActiveBook(null);
              if (requestedBookId) router.replace("/epub");
            }}
            aria-label="Back to EPUB library"
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 grid place-items-center shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <Link
            href="/library"
            aria-label="My Library"
            className="hidden min-[420px]:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center shrink-0"
          >
            <Library className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left px-1 min-h-[44px] rounded-[16px] m3-focus-ring cursor-pointer group"
          >
            {activeBook.coverDataUrl && (
              <span className="hidden min-[360px]:block relative w-8 h-8 sm:w-10 sm:h-10 rounded-[12px] overflow-hidden shrink-0 shadow-m3-1 bg-m3-surface-container-highest">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={activeBook.coverDataUrl} alt="" className="w-full h-full object-cover" />
              </span>
            )}
            <span className="min-w-0 flex flex-col justify-center">
              <span className="text-[11px] font-medium leading-tight truncate font-sans text-m3-on-surface-variant">{activeBook.title}</span>
              <span className="m3-headline text-sm sm:text-[15px] leading-tight mt-0.5 truncate flex items-center gap-1">
                <span className="truncate">{currentChapter?.title}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60 [@media(hover:hover)]:group-hover:opacity-100 shrink-0" />
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {prevCh ? (
            <button
              type="button"
              onClick={() => jumpChapter(prevCh.index)}
              aria-label="Previous Chapter"
              className="hidden lg:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : null}
          {nextCh ? (
            <button
              type="button"
              onClick={() => jumpChapter(nextCh.index, true)}
              aria-label="Next Chapter"
              className="hidden lg:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Chapter progress. Open chapter list"
            className="hidden min-[380px]:grid relative w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 place-items-center cursor-pointer"
          >
            <svg viewBox="0 0 44 44" aria-hidden="true" className="absolute inset-0 w-full h-full -rotate-90">
              <circle cx="22" cy="22" r="16.5" fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="3.5" />
              <circle
                ref={ringCircleRef}
                cx="22"
                cy="22"
                r="16.5"
                fill="none"
                stroke="var(--m3-primary, currentColor)"
                strokeWidth="3.5"
                strokeLinecap="round"
                pathLength={100}
                strokeDasharray="100"
                strokeDashoffset="100"
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>
            <span className="relative text-[10px] font-semibold tabular-nums leading-none">
              <span ref={pctLabelRef}>0</span>
              <span className="opacity-60">%</span>
            </span>
          </button>
          <UserMenu profileMode="local" onOpenThemes={() => { setSettingsTab("appearance"); setSettingsOpen(true); }} />
        </div>
      </header>

      <main
        ref={readerContentRef}
        className={cn("mx-auto px-5 sm:px-8 pt-24 pb-48", readerLayoutUI === "pcdock" && "md:pr-24 lg:pr-28")}
        style={{ maxWidth: `${customWidth}px` }}
      >
        {currentChapter && (
          <>
            {!currentChapter.isImageOnly && (
              <div className="text-center space-y-4 mb-12 select-none">
                <M3Shape shape="cookie9" morphTo="sunny8" className="mx-auto w-16 h-16 bg-m3-primary-container text-m3-on-primary-container font-m3-brand text-xl font-bold">
                  {currentChapter.index}
                </M3Shape>
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-balance">
                  {currentChapter.title}
                </h1>
                {showReadingTimePill && (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium opacity-75">
                    <span className="px-2.5 py-1 rounded-full bg-current/10 tabular-nums">
                      {Math.max(1, Math.round(currentChapter.wordCount / 220))} min read
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-current/10 tabular-nums">
                      {currentChapter.wordCount.toLocaleString()} words
                    </span>
                  </div>
                )}
                <div className="m3-squiggle mx-auto w-24 opacity-60" aria-hidden="true" />
              </div>
            )}

            <article
              className={cn(
                "reader-content [&_p]:mb-[1.15em] [&_p:last-child]:mb-0 [&_h1]:text-2xl [&_h1]:font-serif [&_h1]:font-semibold [&_h1]:my-6 [&_h2]:text-xl [&_h2]:font-serif [&_h2]:font-semibold [&_h2]:my-5 [&_h3]:text-lg [&_h3]:font-semibold [&_h3]:my-4 [&_blockquote]:border-l-2 [&_blockquote]:border-m3-primary/50 [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:my-5 [&_hr]:my-8 [&_hr]:border-current/20 [&_em]:italic [&_i]:italic [&_strong]:font-semibold [&_b]:font-semibold",
                hideIllustrations && "[&_img]:hidden [&_svg]:hidden",
                indentParagraphs && "[&_p+p]:indent-[1.5em]"
              )}
              style={{
                fontFamily: resolvedFont,
                fontSize: `${fontSize}px`,
                lineHeight,
                fontWeight,
                textAlign,
                hyphens: autoHyphenation ? "auto" : "none",
              }}
              dangerouslySetInnerHTML={{ __html: currentChapter.html }}
            />

            <div className="mt-16 mb-8 flex flex-col gap-4 font-m3-brand">
              <div className="flex flex-col items-center gap-2 text-center opacity-70">
                <M3Shape shape="sunny8" className="w-10 h-10 bg-m3-primary-container text-m3-on-primary-container">
                  <BookOpen className="w-4 h-4" />
                </M3Shape>
                <span className="text-xs font-semibold uppercase tracking-widest">End of chapter</span>
              </div>

              <div className="rounded-[24px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-m3-on-surface-variant mr-1.5">Rate:</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => handleRateBook(n)}
                      aria-label={`Rate ${n} stars`}
                      className="w-11 h-11 rounded-full grid place-items-center [@media(hover:hover)]:hover:bg-m3-surface-container-highest cursor-pointer"
                    >
                      <Star className={cn("w-4 h-4", (activeBook.rating || 0) >= n ? "fill-amber-400 text-amber-400" : "text-m3-on-surface-variant")} />
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={handleBookmarkCurrent} className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[44px] text-xs font-semibold cursor-pointer">
                    <Bookmark className="w-3.5 h-3.5" /> Bookmark
                  </button>
                  <button type="button" onClick={handleToggleFinished} className={cn("m3-btn m3-btn-sm !min-h-[44px] text-xs font-semibold cursor-pointer", activeBook.shelf === "finished" ? "m3-btn-filled" : "m3-btn-outlined")}>
                    <CheckCircle2 className="w-3.5 h-3.5" /> {activeBook.shelf === "finished" ? "Finished" : "Mark Finished"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {prevCh ? (
                <button
                  type="button"
                  onClick={() => jumpChapter(prevCh.index)}
                  className="rounded-[24px] bg-m3-surface-container [@media(hover:hover)]:hover:bg-m3-surface-container-high p-5 flex items-center gap-3 ring-1 ring-m3-outline-variant/25 text-left cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider text-m3-on-surface-variant">Previous</div>
                    <div className="text-sm font-semibold truncate">{prevCh.title}</div>
                  </div>
                </button>
              ) : (
                <div />
              )}
              {nextCh && (
                <button
                  type="button"
                  onClick={() => jumpChapter(nextCh.index, true)}
                  className="rounded-[24px] bg-m3-primary-container text-m3-on-primary-container p-5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider opacity-80">Up next</div>
                    <div className="text-sm font-bold truncate">{nextCh.title}</div>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-m3-primary text-m3-on-primary grid place-items-center shrink-0">
                    <ArrowRight className="w-5 h-5" />
                  </span>
                </button>
              )}
            </div>
            </div>
          </>
        )}
      </main>

      <ReaderFloatingToolbar
        layout={readerLayoutUI}
        scheme={scheme}
        chapterLabel={currentChapter?.index || 1}
        hasPrev={Boolean(prevCh)}
        onPrev={() => prevCh && jumpChapter(prevCh.index)}
        hasNext={Boolean(nextCh)}
        onNext={() => nextCh && jumpChapter(nextCh.index, true)}
        extraButton={
          <button type="button" onClick={handleBookmarkCurrent} aria-label="Bookmark position" className="m3-toolbar-btn m3-toolbar-icon shrink-0 cursor-pointer">
            <Bookmark className="w-4 h-4" />
          </button>
        }
        onOpenTts={openReadAloud}
        onOpenMenu={() => setMenuOpen(true)}
        onOpenChapters={() => setSidebarOpen(true)}
      />

      {toast && (
        <div role="status" className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-m3-inverse-surface text-m3-inverse-on-surface text-xs font-semibold shadow-m3-3 font-m3-brand pointer-events-none">
          {toast}
        </div>
      )}

      {/* Progress seekbar with split track and drag tooltip */}
      <ReaderSeekbar ref={seekbarRef} scheme={scheme} />

      <ReaderSidebar
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        focusSearchTrigger={focusSearchTrigger}
        isLight={isLight}
        isSepia={isSepia}
        {...READER_CHROME_CLASSES.sidebar}
        tocProgressInfo={{
          current: currentChapter?.index || 1,
          total: activeBook.chapters.length,
          percent: Math.round(((currentChapter?.index || 1) / Math.max(1, activeBook.chapters.length)) * 100),
        }}
        activeTab={sidebarTab}
        setActiveTab={setSidebarTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        tocSortOrder={tocSortOrder}
        setTocSortOrder={setTocSortOrder}
        toc={tocItems}
        filteredToc={filteredToc}
        chapterIndex={currentChapter?.index || 1}
        volumeId={activeBook.id}
        baseReadPath="/epub"
        bookmarks={bookmarks.map((bm) => ({
          id: bm.id,
          volumeId: bm.bookId,
          chapterIndex: bm.chapterIndex,
          chapterTitle: bm.chapterTitle,
          textSnippet: bm.quote || `Saved at ${Math.round(bm.scrollPct)}%`,
          note: bm.note || "",
          color: "amber",
          createdAt: bm.createdAt,
        }))}
        bookmarkFilterScope={bookmarkFilterScope}
        setBookmarkFilterScope={setBookmarkFilterScope}
        deleteBookmark={(id) => {
          deleteLocalBookmark(id).catch(() => {});
          setBookmarks((prev) => prev.filter((x) => x.id !== id));
        }}
        scrollToHighlight={(bmId) => {
          const hit = bookmarks.find((x) => x.id === bmId);
          if (hit) {
            pendingScrollPctRef.current = hit.scrollPct;
            jumpChapter(hit.chapterIndex);
          }
        }}
        readingMode="vertical"
        readerContentRef={readerContentRef}
        navigateReader={(href) => {
          const m = href.match(/#ch-(\d+)/);
          if (m) jumpChapter(Number(m[1]));
        }}
        novelSlug={activeBook.id}
      />

      <SettingsDrawer
        settingsOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        isMobileSize={isMobileSize}
        isLight={isLight}
        isSepia={isSepia}
        {...READER_CHROME_CLASSES.settings}
        sliderTrackBackground={sliderTrackBackground}
        settingsTab={settingsTab}
        setSettingsTab={setSettingsTab}
        readerLayoutUI={readerLayoutUI}
        onSelectReaderLayoutUI={setReaderLayoutUI}
        novelSlug={activeBook.id}
        customWidth={customWidth}
        setCustomWidth={setCustomWidth}
        margins={margins}
        setMargins={setMargins}
        updateMarginsForWidth={(w) => setMargins(w <= 640 ? "narrow" : w >= 920 ? "wide" : "normal")}
        textAlign={textAlign}
        setTextAlign={setTextAlign}
        showReadingTimePill={showReadingTimePill}
        setShowReadingTimePill={setShowReadingTimePill}
        hideIllustrations={hideIllustrations}
        setHideIllustrations={setHideIllustrations}
        autoscrollActive={autoscrollActive}
        setAutoscrollActive={setAutoscrollActive}
        autoscrollSpeed={autoscrollSpeed}
        setAutoscrollSpeed={setAutoscrollSpeed}
        fullPageLang="en"
        translateFullPage={() => {}}
        fontFamily={fontFamily}
        setFontFamily={setFontFamily}
        fontSize={fontSize}
        setFontSize={setFontSize}
        lineHeight={lineHeight}
        setLineHeight={setLineHeight}
        fontWeight={fontWeight}
        setFontWeight={setFontWeight}
        indentParagraphs={indentParagraphs}
        setIndentParagraphs={setIndentParagraphs}
        autoHyphenation={autoHyphenation}
        setAutoHyphenation={setAutoHyphenation}
        hasWikiLinks={false}
        enableWikiLinks={false}
        setEnableWikiLinks={() => {}}
        theme={theme}
        setTheme={applyTheme}
        allThemes={ALL_THEMES}
        customAccentColor={customAccentColor}
        handleColorChange={setCustomAccentColor}
        fontColor={fontColor}
        effectiveFontColor={effectiveFontColor}
        handleFontColorChange={setFontColor}
        chapterElapsedRef={chapterElapsedRef}
        resetSettings={() => {
          setReaderLayoutUI("vortex");
          setCustomWidth(760);
          setFontFamily("lora");
          setFontSize(19);
          setLineHeight(1.85);
          setFontWeight(400);
          setIndentParagraphs(false);
          setAutoHyphenation(false);
          setFontColor("");
          applyTheme("dark");
        }}
      />

      <TTSPlayer
        ttsActive={ttsOpen}
        ttsCollapsed={ttsCollapsed}
        setTtsCollapsed={setTtsCollapsed}
        ttsPlaying={ttsPlaying}
        ttsParagraphs={ttsPseudoParagraphs}
        ttsCurrentIndex={ttsIndex}
        sliderValue={sliderValue}
        setSliderValue={setSliderValue}
        ttsVoice={ttsVoiceName}
        ttsVoices={ttsVoices}
        ttsRate={ttsRate}
        isLight={isLight}
        isSepia={isSepia}
        schemeClass={scheme}
        subscribeTtsSentence={subscribeTtsSentence}
        getTtsSentence={getTtsSentence}
        {...READER_CHROME_CLASSES.tts}
        sliderTrackBackground={sliderTrackBackground}
        stopTts={() => {
          stopTts();
          setTtsOpen(false);
        }}
        toggleTtsPlay={() => {
          if (ttsPlaying) stopTts();
          else speakFrom(ttsIndex);
        }}
        prevTtsParagraph={() => speakFrom(ttsIndex - 1)}
        nextTtsParagraph={() => speakFrom(ttsIndex + 1)}
        onSeekParagraph={(idx) => speakFrom(idx)}
        changeTtsVoice={(v) => setTtsVoiceName(v)}
        changeTtsRate={(r) => setTtsRate(r)}
        loadVoices={loadVoices}
      />

      <ShortcutsModal isOpen={shortcutsOpen} onClose={() => setShortcutsOpen(false)} isLight={isLight} isSepia={isSepia} theme={theme} />

      <ReaderQuickMenuSheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        theme={theme}
        onApplyTheme={applyTheme}
        tiles={
          <>
            <button type="button" onClick={openReadAloud} className="m3-qtile cursor-pointer">
              <Volume2 className="w-5 h-5" />
              <span>Read aloud</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); setSettingsOpen(true); }} className="m3-qtile cursor-pointer">
              <Settings2 className="w-5 h-5" />
              <span>Settings</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); setSidebarOpen(true); }} className="m3-qtile cursor-pointer">
              <List className="w-5 h-5" />
              <span>Chapters</span>
              <span className="m3-qtile-count">{activeBook.chapters.length}</span>
            </button>
            <button type="button" onClick={() => { setAutoscrollActive((v) => !v); setMenuOpen(false); }} className="m3-qtile cursor-pointer">
              <Play className="w-5 h-5" />
              <span>{autoscrollActive ? "Stop scroll" : "Auto scroll"}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
                else document.documentElement.requestFullscreen?.().catch(() => {});
              }}
              className="m3-qtile cursor-pointer"
            >
              <Maximize2 className="w-5 h-5" />
              <span>Fullscreen</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); setShortcutsOpen(true); }} className="m3-qtile cursor-pointer">
              <Keyboard className="w-5 h-5" />
              <span>Shortcuts</span>
            </button>
          </>
        }
        extraItems={
          <>
            <button type="button" onClick={() => { setMenuOpen(false); handleBookmarkCurrent(); }} className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm cursor-pointer">
              <Bookmark className="w-4 h-4 text-m3-primary" />
              <span>Save bookmark here</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); stopTts(); setActiveBook(null); if (requestedBookId) router.replace("/epub"); }} className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm cursor-pointer">
              <BookOpen className="w-4 h-4" />
              <span>Open another local file</span>
            </button>
            <Link href="/library" onClick={() => setMenuOpen(false)} className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm">
              <Library className="w-4 h-4" />
              <span>My Library</span>
            </Link>
            <Link href="/library/profile" onClick={() => setMenuOpen(false)} className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm">
              <User className="w-4 h-4" />
              <span>Local Profile &amp; Stats ({formatReadingDuration(activeBook.readingSeconds || 0)})</span>
            </Link>
          </>
        }
      />
    </div>
  );
}
