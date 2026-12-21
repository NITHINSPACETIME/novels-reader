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
  const [externalUrl, setExternalUrl] = useState("https://anilist.co");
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
      const numId = slug.replace(/^(?:rdb|al)-/, "");
      setExternalUrl(`https://anilist.co/manga/${numId}`);
      Promise.all([loadRanobeIndex(), fetchRanobeDetail(numId)])
        .then(([idx, detail]) => {
          if (!alive) return;
          const found: RanobeIndexItem | undefined = idx.find((x) => x.id === slug);
          setTitle(detail?.title || found?.title || slug);
          setAuthor(detail?.authors?.join(", ") || "AniList");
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
                  `${detail?.title || found?.title || "This series"} is indexed from AniList (${vols.length} volume${vols.length === 1 ? "" : "s"}).`,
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
    () => chapters.map((c) => ({ label: c.title, href: `/read?id=${encodeURIComponent(slug)}&ch=${c.number}`, index: c.number })),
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
      href: `/read?id=${encodeURIComponent(slug)}&ch=${currentChapter.number}`,
      seriesHref: `/series?id=${encodeURIComponent(slug)}`,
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
      if ((k === "arrowleft" || k === "h") && prevCh) router.push(`/read?id=${encodeURIComponent(slug)}&ch=${prevCh.number}`);
      else if ((k === "arrowright" || k === "l") && nextCh) router.push(`/read?id=${encodeURIComponent(slug)}&ch=${nextCh.number}`);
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

  return (
    <div
      data-reader-viewport="true"
      className={cn("min-h-screen transition-colors duration-300", scheme)}
      style={{ backgroundColor: themePalette.bg, color: effectiveFontColor }}
    >
      {/* Reader top navigation bar */}
      <header
        className={cn(
          "fixed z-40 select-none flex items-center justify-between gap-1.5 sm:gap-2 bg-m3-surface-container-high/95 text-m3-on-surface shadow-m3-3 backdrop-blur-md",
          readerLayoutUI === "pcdock"
            ? "top-0 left-0 right-0 pt-[env(safe-area-inset-top,0px)] h-[calc(3.5rem+env(safe-area-inset-top,0px))] sm:h-[calc(4rem+env(safe-area-inset-top,0px))] px-2 sm:px-4 md:px-6 rounded-none border-b border-m3-outline-variant/25"
            : "top-[max(0.75rem,env(safe-area-inset-top,0px))] inset-x-3 sm:inset-x-0 sm:mx-auto sm:w-[92%] max-w-3xl h-16 pl-1.5 pr-2 sm:px-2 rounded-full ring-1 ring-m3-outline-variant/30"
        )}
      >
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 flex-1 sm:flex-initial">
          <Link href={`/series?id=${encodeURIComponent(slug)}`} aria-label="Back to series" className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 grid place-items-center shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <Link href="/database" aria-label="Database home" className="hidden min-[420px]:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center shrink-0">
            <Home className="w-4 h-4" />
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex items-center gap-2 sm:gap-2.5 min-w-0 text-left px-1 min-h-[44px] m3-focus-ring rounded-[16px] cursor-pointer group"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cover}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => recoverCoverImage(e.currentTarget)}
              className="hidden min-[360px]:block w-8 h-8 sm:w-10 sm:h-10 rounded-[12px] object-cover shrink-0 shadow-m3-1 bg-m3-surface-container-highest"
            />
            <span className="min-w-0 flex flex-col justify-center">
              <span className="text-[11px] font-medium leading-tight truncate font-sans text-m3-on-surface-variant">{title}</span>
              <span className="m3-headline text-sm sm:text-[15px] leading-tight mt-0.5 text-m3-on-surface truncate flex items-center gap-1">
                <span className="truncate">{currentChapter?.title || "Loading..."}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-60 [@media(hover:hover)]:group-hover:opacity-100 shrink-0" />
              </span>
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {prevCh ? (
            <Link href={`/read?id=${encodeURIComponent(slug)}&ch=${prevCh.number}`} aria-label="Previous Chapter" className="hidden lg:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center">
              <ArrowLeft className="w-4 h-4" />
            </Link>
          ) : null}
          {nextCh ? (
            <Link href={`/read?id=${encodeURIComponent(slug)}&ch=${nextCh.number}`} aria-label="Next Chapter" className="hidden lg:flex w-11 h-11 min-w-[44px] min-h-[44px] rounded-full m3-btn m3-btn-tonal !p-0 items-center justify-center">
              <ArrowRight className="w-4 h-4" />
            </Link>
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
          <UserMenu onOpenThemes={() => { setSettingsTab("appearance"); setSettingsOpen(true); }} />
        </div>
      </header>

      <main
        ref={readerContentRef}
        className={cn("mx-auto px-5 sm:px-8 pt-28 pb-44", isRail && "md:pr-24 lg:pr-28")}
        style={{ maxWidth: `${customWidth}px` }}
      >
        {loading ? (
          <div className="space-y-4">
            <div className="m3-skeleton h-10 w-2/3 mx-auto rounded-full" />
            <div className="m3-skeleton h-4 w-full rounded-full" />
            <div className="m3-skeleton h-4 w-11/12 rounded-full" />
            <div className="m3-skeleton h-4 w-5/6 rounded-full" />
          </div>
        ) : currentChapter ? (
          <>
            <div className="text-center space-y-4 mb-12 select-none">
              <M3Shape
                shape="cookie9"
                morphTo="sunny8"
                className="mx-auto w-16 h-16 bg-m3-primary-container text-m3-on-primary-container font-m3-brand text-xl font-bold"
              >
                {currentChapter.number}
              </M3Shape>
              <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight text-balance">
                {currentChapter.title}
              </h1>
              {showReadingTimePill && (
                <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium opacity-75">
                  <span className="px-2.5 py-1 rounded-full bg-current/10 tabular-nums">Metadata UI</span>
                  <span className="px-2.5 py-1 rounded-full bg-current/10 tabular-nums">{wordCount} words</span>
                  {author && <span className="truncate max-w-[200px]">{author}</span>}
                </div>
              )}
              <div className="m3-squiggle mx-auto w-24 opacity-60" aria-hidden="true" />
            </div>

            <article
              className="reader-content flex flex-col gap-5"
              style={{
                fontFamily: resolvedFont,
                fontSize: `${fontSize}px`,
                lineHeight,
                fontWeight,
                textAlign,
                hyphens: autoHyphenation ? "auto" : "none",
              }}
            >
              {currentChapter.paragraphs.map((text, idx) => (
                <p
                  key={idx}
                  className={idx === 0 ? "reader-opening-cap" : undefined}
                  style={idx > 0 && indentParagraphs ? { textIndent: "1.5em" } : undefined}
                >
                  {text}
                </p>
              ))}
            </article>

            {/* End of preview block */}
            <div className="mt-16 flex flex-col gap-5 font-m3-brand">
              <div className="flex flex-col items-center gap-2 text-center opacity-75">
                <M3Shape shape="sunny8" className="w-10 h-10 bg-m3-primary-container text-m3-on-primary-container">
                  <Star className="w-4 h-4 fill-current" />
                </M3Shape>
                <span className="text-xs font-semibold uppercase tracking-widest">End of preview</span>
              </div>

              <div className="rounded-[24px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-1" aria-label="Rate">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setRating(n);
                        setChapterRating(likeKey, n);
                      }}
                      aria-label={`Rate ${n} star${n === 1 ? "" : "s"}`}
                      className="w-11 h-11 rounded-full grid place-items-center cursor-pointer [@media(hover:hover)]:hover:bg-m3-surface-container-highest"
                    >
                      <Star className={cn("w-5 h-5", n <= rating ? "fill-amber-400 text-amber-400" : "text-m3-on-surface-variant")} />
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-pressed={liked}
                    onClick={() => setLiked(toggleChapterLike(likeKey))}
                    className={cn("m3-btn m3-btn-sm !min-h-[44px] cursor-pointer", liked ? "m3-btn-filled" : "m3-btn-tonal")}
                  >
                    <Heart className={cn("w-4 h-4", liked && "fill-current")} />
                    <span>{liked ? "Liked" : "Like"}</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={bookmarked}
                    onClick={() => setBookmarked(toggleBookmark(slug))}
                    className={cn("m3-btn m3-btn-sm !min-h-[44px] cursor-pointer", bookmarked ? "m3-btn-filled" : "m3-btn-tonal")}
                  >
                    <Bookmark className={cn("w-4 h-4", bookmarked && "fill-current")} />
                    <span>{bookmarked ? "Saved" : "Save"}</span>
                  </button>
                  <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[44px]">
                    <span>Source</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {prevCh ? (
                  <Link href={`/read?id=${encodeURIComponent(slug)}&ch=${prevCh.number}`} className="rounded-[24px] bg-m3-surface-container [@media(hover:hover)]:hover:bg-m3-surface-container-high p-5 flex items-center gap-3 ring-1 ring-m3-outline-variant/25">
                    <ArrowLeft className="w-5 h-5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-wider text-m3-on-surface-variant">Previous</div>
                      <div className="text-sm font-semibold text-m3-on-surface truncate">{prevCh.title}</div>
                    </div>
                  </Link>
                ) : (
                  <div />
                )}
                {nextCh && (
                  <Link href={`/read?id=${encodeURIComponent(slug)}&ch=${nextCh.number}`} className="rounded-[24px] bg-m3-primary-container text-m3-on-primary-container p-5 flex items-center justify-between gap-3 shadow-m3-1">
                    <div className="min-w-0">
                      <div className="text-[11px] uppercase tracking-wider opacity-80">Up next</div>
                      <div className="text-sm font-bold truncate">{nextCh.title}</div>
                    </div>
                    <span className="w-10 h-10 rounded-full bg-m3-primary text-m3-on-primary grid place-items-center shrink-0">
                      <ArrowRight className="w-5 h-5" />
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </>
        ) : null}
      </main>

      {/* Bottom Floating Toolbar (Vortex / Side Rail / Classic) */}
      <ReaderFloatingToolbar
        layout={readerLayoutUI}
        scheme={scheme}
        chapterLabel={currentChapter?.number || 1}
        hasPrev={Boolean(prevCh)}
        prevHref={prevCh ? `/read?id=${encodeURIComponent(slug)}&ch=${prevCh.number}` : undefined}
        hasNext={Boolean(nextCh)}
        nextHref={nextCh ? `/read?id=${encodeURIComponent(slug)}&ch=${nextCh.number}` : undefined}
        onOpenTts={openReadAloud}
        onOpenMenu={() => setMenuOpen(true)}
        onOpenChapters={() => setSidebarOpen(true)}
      />

      {/* Progress seekbar with split track and drag tooltip */}
      <ReaderSeekbar ref={seekbarRef} scheme={scheme} />

      {/* Real ReaderSidebar */}
      <ReaderSidebar
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        focusSearchTrigger={focusSearchTrigger}
        isLight={isLight}
        isSepia={isSepia}
        {...READER_CHROME_CLASSES.sidebar}
        tocProgressInfo={{
          current: currentChapter?.number || 1,
          total: Math.max(1, chapters.length),
          percent: Math.round(((currentChapter?.number || 1) / Math.max(1, chapters.length)) * 100),
        }}
        activeTab={sidebarTab}
        setActiveTab={setSidebarTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        tocSortOrder={tocSortOrder}
        setTocSortOrder={setTocSortOrder}
        toc={tocItems}
        filteredToc={filteredToc}
        chapterIndex={currentChapter?.number || 1}
        volumeId={slug}
        baseReadPath={`/read?id=${encodeURIComponent(slug)}`}
        bookmarks={[]}
        bookmarkFilterScope={bookmarkFilterScope}
        setBookmarkFilterScope={setBookmarkFilterScope}
        deleteBookmark={() => {}}
        scrollToHighlight={() => {}}
        readingMode="vertical"
        readerContentRef={readerContentRef}
        navigateReader={(href) => {
          setSidebarOpen(false);
          router.push(href);
        }}
        novelSlug={slug}
      />

      {/* Real SettingsDrawer */}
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
        novelSlug={slug}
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
        resetSettings={resetSettings}
      />

      {/* Real TTSPlayer */}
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

      <ShortcutsModal
        isOpen={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        isLight={isLight}
        isSepia={isSepia}
        theme={theme}
      />

      {/* Quick Menu 6-tile Grid */}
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
            <button type="button" onClick={() => setLiked(toggleChapterLike(likeKey))} className="m3-qtile cursor-pointer">
              <Heart className={cn("w-5 h-5", liked && "fill-current text-m3-primary")} />
              <span>{liked ? "Liked" : "Like"}</span>
            </button>
            <button type="button" onClick={() => setBookmarked(toggleBookmark(slug))} className="m3-qtile cursor-pointer">
              <Bookmark className={cn("w-5 h-5", bookmarked && "fill-current text-m3-primary")} />
              <span>{bookmarked ? "Saved" : "Bookmark"}</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); setSettingsOpen(true); }} className="m3-qtile cursor-pointer">
              <Settings2 className="w-5 h-5" />
              <span>Settings</span>
            </button>
            <button type="button" onClick={() => { setMenuOpen(false); setShortcutsOpen(true); }} className="m3-qtile cursor-pointer">
              <Keyboard className="w-5 h-5" />
              <span>Shortcuts</span>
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
          </>
        }
        extraItems={
          <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm">
            <ExternalLink className="w-4 h-4" />
            <span>Open source page</span>
          </a>
        }
      />
    </div>
  );
}
