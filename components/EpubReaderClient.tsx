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
