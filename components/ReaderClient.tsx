"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  ExternalLink,
  Heart,
  Home,
  Keyboard,
  Maximize2,
  Settings2,
  Star,
  Volume2,
} from "lucide-react";
import { ReaderSidebar, type TocItem } from "@/components/ReaderSidebar";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { ShortcutsModal } from "@/components/ShortcutsModal";
import { TTSPlayer } from "@/components/TTSPlayer";
import { UserMenu } from "@/components/UserMenu";
import { M3Shape } from "@/components/ui/expressive";
import { READER_CHROME_CLASSES, ReaderFloatingToolbar, ReaderQuickMenuSheet, useAutoscroll, useReaderTts } from "@/components/reader/ReaderChrome";
import { ReaderSeekbar, type ReaderSeekbarHandle } from "@/components/reader/ReaderSeekbar";
import { READER_THEME_COLORS as THEME_COLORS, READER_THEMES as ALL_THEMES } from "@/components/ui/ThemePickerSheet";
import { lookupBookMetadata } from "@/lib/booksIndex";
import { FONT_FAMILY_MAP } from "@/lib/readerFonts";
import type { ReaderFontFamily, ReaderTheme } from "@/lib/readerTypes";
import { fetchRanobeDetail, loadRanobeIndex, type RanobeIndexItem } from "@/lib/ranobedb";
import {
  getBookmarks,
  getChapterLike,
  getChapterRating,
  saveTheme,
  setChapterRating,
  toggleBookmark,
  toggleChapterLike,
  upsertReadingHistory,
} from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

interface LoadedChapter {
  number: number;
  title: string;
  paragraphs: string[];
}

export function ReaderClient({ slug, chapterNumber }: { slug: string; chapterNumber: number }) {
  const router = useRouter();
  const isRanobe = slug.startsWith("rdb-");
  const isBook = slug.startsWith("pg-") || slug.startsWith("nf-");

  // Full SettingsDrawer state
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

  // Sidebar / Menu / Shortcuts
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<"toc" | "bookmarks">("toc");
  const [searchQuery, setSearchQuery] = useState("");
  const [focusSearchTrigger, setFocusSearchTrigger] = useState(0);
  const [tocSortOrder, setTocSortOrder] = useState<"asc" | "desc">("asc");
  const [bookmarkFilterScope, setBookmarkFilterScope] = useState<"all" | "current">("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [liked, setLiked] = useState(false);
  const [rating, setRating] = useState(0);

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
  } = useReaderTts({ resetKey: `${slug}:${chapterNumber}` });

  // Content state (metadata-only UI)
  const [title, setTitle] = useState(slug);
  const [author, setAuthor] = useState("");
  const [cover, setCover] = useState(PLACEHOLDER_COVER);
  const [externalUrl, setExternalUrl] = useState("https://ranobedb.org");
  const [chapters, setChapters] = useState<LoadedChapter[]>([]);
  const [loading, setLoading] = useState(true);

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
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem("nr_theme_v1") as ReaderTheme | null;
      if (savedTheme && ALL_THEMES.some((t) => t.id === savedTheme)) setTheme(savedTheme);
    } catch {
      /* ignore */
    }
    setBookmarked(getBookmarks().includes(slug));
  }, [slug]);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  const likeKey = `${slug}:${chapterNumber}`;
  useEffect(() => {
    setLiked(getChapterLike(likeKey));
    setRating(getChapterRating(likeKey));
  }, [likeKey]);

  const applyTheme = useCallback((next: ReaderTheme) => {
    setTheme(next);
    saveTheme(next);
  }, []);

  const cycleTheme = useCallback(() => {
    const idx = ALL_THEMES.findIndex((t) => t.id === theme);
    applyTheme(ALL_THEMES[(idx + 1) % ALL_THEMES.length].id);
  }, [theme, applyTheme]);

  useAutoscroll(autoscrollActive, autoscrollSpeed);

  // Metadata-only loader (zero copyrighted prose or full-book text)
  useEffect(() => {
    let alive = true;
    setLoading(true);
    if (isRanobe) {
      const numId = slug.replace(/^rdb-/, "");
      setExternalUrl(`https://ranobedb.org/series/${numId}`);
      Promise.all([loadRanobeIndex(), fetchRanobeDetail(numId)])
        .then(([idx, detail]) => {
          if (!alive) return;
          const found: RanobeIndexItem | undefined = idx.find((x) => x.id === slug);
          setTitle(detail?.title || found?.title || slug);
          setAuthor(detail?.authors?.join(", ") || "RanobeDB");
          setCover(detail?.volumes?.[0]?.cover || found?.cover || PLACEHOLDER_COVER);
          const vols = detail?.volumes?.length
            ? detail.volumes
            : Array.from({ length: Math.max(1, found?.volumes || 1) }, (_, i) => ({
                id: i + 1,
                title: `Volume ${i + 1}`,
                releaseDate: null,
              }));
          setChapters(
            vols.map((v, i) => ({
              number: i + 1,
              title: v.title,
              paragraphs: [
                detail?.description ||
                  `${detail?.title || found?.title || "This series"} is indexed from RanobeDB (${vols.length} volume${vols.length === 1 ? "" : "s"}).`,
                v.releaseDate ? `Official release date: ${v.releaseDate}.` : "Metadata-only reader showcase.",
                "This UI repository contains zero copyrighted book or light novel prose. Test the full production SettingsDrawer (19 fonts, 3 tabs, Vortex/Side Rail/Classic layouts, themes, indent, hyphenation, autoscroll), ReaderSidebar, TTSPlayer, Quick Menu, and ShortcutsModal here.",
              ],
            }))
          );
        })
        .finally(() => alive && setLoading(false));
    } else if (isBook) {
      lookupBookMetadata(slug)
        .then((meta) => {
          if (!alive) return;
          setTitle(meta?.title || slug);
          setAuthor(meta?.author || "Unknown Author");
          setCover(meta?.cover || PLACEHOLDER_COVER);
          setExternalUrl(meta?.externalUrl || "https://www.gutenberg.org");
          setChapters([
            {
              number: 1,
              title: meta?.title || slug,
              paragraphs: [
                `${meta?.title || slug}${meta?.author ? ` by ${meta.author}` : ""}${meta?.year ? ` (${meta.year})` : ""} is listed with catalog metadata only.`,
                "This repository bundles zero book prose and never fetches copyrighted text. Use the Source link below to open the original archive.",
                "Test the full production SettingsDrawer, ReaderSidebar, TTSPlayer, Quick Menu, and ShortcutsModal right here.",
              ],
            },
          ]);
        })
        .finally(() => alive && setLoading(false));
    } else {
      setLoading(false);
    }
    return () => {
      alive = false;
    };
  }, [slug, isRanobe, isBook]);

  const currentChapter = useMemo(
    () => chapters.find((c) => c.number === chapterNumber) || chapters[0] || null,
    [chapters, chapterNumber]
  );
  const prevCh = currentChapter ? chapters.find((c) => c.number === currentChapter.number - 1) : null;
  const nextCh = currentChapter ? chapters.find((c) => c.number === currentChapter.number + 1) : null;

  const tocItems: TocItem[] = useMemo(
    () => chapters.map((c) => ({ label: c.title, href: `/read/${slug}/${c.number}`, index: c.number })),
    [chapters, slug]
  );

  const filteredToc = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q ? tocItems.filter((t) => t.label.toLowerCase().includes(q) || String(t.index).includes(q)) : tocItems;
    return tocSortOrder === "desc" ? [...list].reverse() : list;
  }, [tocItems, searchQuery, tocSortOrder]);

  useEffect(() => {
    if (!currentChapter || !title || loading) return;
    upsertReadingHistory({
      id: slug,
      kind: isRanobe ? "novel" : "book",
      title,
      subtitle: currentChapter.title,
      href: `/read/${slug}/${currentChapter.number}`,
      seriesHref: `/series/${slug}`,
      cover,
      chapterIndex: currentChapter.number,
      scrollPct: 2,
    });
  }, [slug, isRanobe, title, currentChapter, cover, loading]);

  // Ref-driven progress ring & seekbar (zero React setState on scroll)
  useEffect(() => {
    const onScroll = () => {
      if (seekbarRef.current?.isSeeking()) return;
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      paintSeekbar(scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [currentChapter, loading, paintSeekbar]);

  // Keyboard shortcuts
  useEffect(() => {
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
      if ((k === "arrowleft" || k === "h") && prevCh) router.push(`/read/${slug}/${prevCh.number}`);
      else if ((k === "arrowright" || k === "l") && nextCh) router.push(`/read/${slug}/${nextCh.number}`);
      else if (k === "m") setSidebarOpen((v) => !v);
      else if (k === "s") setSettingsOpen((v) => !v);
      else if (k === "t") cycleTheme();
      else if (k === "f") {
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
  }, [slug, prevCh, nextCh, router, cycleTheme]);

  const openReadAloud = () => {
    openTts(currentChapter?.paragraphs?.length ? currentChapter.paragraphs : [title]);
    setMenuOpen(false);
  };

  const wordCount = useMemo(
    () => (currentChapter?.paragraphs || []).join(" ").trim().split(/\s+/).filter(Boolean).length,
    [currentChapter]
  );

  const resolvedFont = FONT_FAMILY_MAP[fontFamily] || "var(--font-lora), Georgia, serif";
  const isRail = readerLayoutUI === "pcdock";
  const sliderTrackBackground = (pct: number) =>
    `linear-gradient(to right, var(--m3-primary) ${pct}%, var(--m3-surface-container-highest) ${pct}%)`;

  const resetSettings = () => {
    setReaderLayoutUI("vortex");
    setCustomWidth(760);
    setMargins("normal");
    setTextAlign("left");
    setFontFamily("lora");
    setFontSize(19);
    setLineHeight(1.85);
    setFontWeight(400);
    setIndentParagraphs(false);
    setAutoHyphenation(false);
    setFontColor("");
    applyTheme("dark");
  };
