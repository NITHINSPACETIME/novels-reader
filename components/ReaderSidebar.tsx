"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X, BookOpen, Bookmark, Search, ArrowUpDown, Lock, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { smoothScrollTo } from "@/lib/scrollUtils";
import { M3Shape } from "@/components/ui/expressive";
import { SmartLink } from "@/components/SmartLink";

const prefersReducedMotion = () =>
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;


/**
 * Display-only tidy-up for scraped chapter labels. Gutenberg TOCs often glue an illustration
 * caption onto the heading ("He rode a black horse. CHAPTER III."): show "Chapter III" with the
 * caption as a subtitle. Labels that don't end in a chapter heading are shown unchanged.
 */
function splitTocLabel(label: string): { title: string; caption: string | null } {
    const raw = String(label || "").trim();
    const m = /^(.*?)\s*\b(CHAPTER|Chapter)\s+([IVXLCDM]+|\d+)\.?$/.exec(raw);
    if (!m) return { title: raw, caption: null };
    const title = `Chapter ${m[3].toUpperCase()}`;
    const caption = m[1].replace(/[\s.]+$/, "").trim();
    return { title, caption: caption ? `${caption}.`.replace(/([.!?\u201d])\.$/, "$1") : null };
}

export interface TocItem {
    label: string;
    href: string;
    index: number;
    isLocked?: boolean;
}

export interface ReaderSidebarProps {
    sidebarOpen: boolean;
    onClose: () => void;
    focusSearchTrigger: number;
    isLight: boolean;
    isSepia: boolean;
    sidebarAsideStyle?: React.CSSProperties;
    chromeHeaderSurfaceClass: string;
    chromeBadgeClass: string;
    chromeIconBtnClass: string;
    chromeDividerBorderClass: string;
    chromeTabTrackClass: string;
    chromeTabActiveTextClass: string;
    chromeTabInactiveClass: string;
    chromeTabActivePillClass: string;
    chromeSurfaceBtnClass: string;
    chromeCardSurfaceClass: string;
    tocProgressInfo: { current: number; total: number; percent: number };
    activeTab: 'toc' | 'bookmarks';
    setActiveTab: (tab: 'toc' | 'bookmarks') => void;
    searchQuery: string;
    setSearchQuery: (q: string) => void;
    tocSortOrder: 'asc' | 'desc';
    setTocSortOrder: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
    toc?: TocItem[];
    filteredToc: TocItem[];
    currentSpineIndex?: number;
    chapterIndex: number;
    volumeId: string;
    isOrv?: boolean;
    isWorld?: boolean;
    baseReadPath: string;
    bookmarks: any[];
    bookmarkFilterScope: 'all' | 'current';
    setBookmarkFilterScope: (scope: 'all' | 'current') => void;
    deleteBookmark: (id: string) => void;
    scrollToHighlight: (id: string) => void;
    readingMode: 'vertical' | 'horizontal';
    readerContentRef: React.RefObject<HTMLDivElement | null>;
    navigateReader: (href: string) => void;
    /** Series key used by useReadingProgress for `${novelSlug}-read-chapters` (chapters already opened). */
    novelSlug?: string;
}

export function ReaderSidebar({
    sidebarOpen,
    onClose,
    focusSearchTrigger,
    isLight,
    isSepia,
    sidebarAsideStyle,
    chromeBadgeClass,
    tocProgressInfo,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    tocSortOrder,
    setTocSortOrder,
    toc,
    filteredToc,
    currentSpineIndex,
    chapterIndex,
    volumeId,
    isOrv,
    isWorld,
    baseReadPath,
    bookmarks,
    bookmarkFilterScope,
    setBookmarkFilterScope,
    deleteBookmark,
    scrollToHighlight,
    readingMode,
    readerContentRef,
    navigateReader,
    novelSlug,
}: ReaderSidebarProps) {
    const m3Scheme = useMemo(() => {
        const token = chromeBadgeClass
            ?.split(/\s+/)
            .find((c) => c.startsWith("m3-theme-") || c.startsWith("m3-scheme-"));
        if (token) return token;
        return isLight ? (isSepia ? "m3-scheme-sepia" : "m3-scheme-light") : "";
    }, [chromeBadgeClass, isLight, isSepia]);
    const shouldReduceMotion = useReducedMotion();
    const searchInputRef = useRef<HTMLInputElement>(null);
    const navRef = useRef<HTMLElement>(null);
    const pendingJumpToCurrentRef = useRef(false);
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const [showAllChapters, setShowAllChapters] = useState(false);

    // Chapters of this volume the reader has opened before (useReadingProgress marks them on open),
    // re-read each time the list opens so the current chapter's mark shows up too.
    const readChapterIndexes = useMemo(() => {
        const set = new Set<number>();
        if (!sidebarOpen || !novelSlug || typeof window === "undefined") return set;
        try {
            const raw = localStorage.getItem(`${novelSlug}-read-chapters`);
            if (!raw) return set;
            const map = JSON.parse(raw) as Record<string, unknown>;
            const prefix = `${volumeId}-`;
            for (const key of Object.keys(map)) {
                if (!map[key] || !key.startsWith(prefix)) continue;
                const n = Number(key.slice(prefix.length));
                if (Number.isFinite(n)) set.add(n);
            }
        } catch {}
        return set;
    }, [sidebarOpen, novelSlug, volumeId]);

    useEffect(() => {
        if (!sidebarOpen) {
            setShowAllChapters(false);
        }
    }, [sidebarOpen]);

    const { visibleToc, windowStart, totalFiltered } = useMemo(() => {
        const list = filteredToc || [];
        const total = list.length;
        if (searchQuery.trim() || showAllChapters || total <= 120) {
            return { visibleToc: list, windowStart: 0, totalFiltered: total };
        }
        const rawActiveIdx = list.findIndex((item) =>
            currentSpineIndex != null ? item.index === currentSpineIndex : item.index === chapterIndex
        );
        const anchorIdx = rawActiveIdx >= 0 ? rawActiveIdx : 0;
        const windowSize = 100;
        let start = Math.max(0, anchorIdx - Math.floor(windowSize / 2));
        const end = Math.min(total, start + windowSize);
        if (end - start < windowSize) {
            start = Math.max(0, end - windowSize);
        }
        return {
            visibleToc: list.slice(start, end),
            windowStart: start,
            totalFiltered: total,
        };
    }, [filteredToc, searchQuery, showAllChapters, currentSpineIndex, chapterIndex]);

    const scrollNavToActiveChapter = useCallback(() => {
        const nav = navRef.current;
        if (!nav) return false;
        const activeEl = nav.querySelector<HTMLElement>('[data-active-chapter="true"]');
        if (!activeEl) return false;
        const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
        if (typeof nav.scrollTo === "function") {
            const navRect = nav.getBoundingClientRect();
            const activeRect = activeEl.getBoundingClientRect();
            const targetTop =
                nav.scrollTop +
                (activeRect.top - navRect.top) -
                nav.clientHeight / 2 +
                activeRect.height / 2;
            const maxScroll = Math.max(0, nav.scrollHeight - nav.clientHeight);
            nav.scrollTo({
                top: Math.max(0, Math.min(maxScroll, targetTop)),
                behavior,
            });
        } else {
            activeEl.scrollIntoView({ block: "center", behavior });
        }
        return true;
    }, []);

    useEffect(() => {
        if (!sidebarOpen) return;
        const delay = prefersReducedMotion() ? 0 : 340;
        const timer = setTimeout(() => {
            scrollNavToActiveChapter();
        }, delay);
        return () => clearTimeout(timer);
    }, [sidebarOpen, scrollNavToActiveChapter]);

    useEffect(() => {
        if (!sidebarOpen || activeTab !== "toc" || searchQuery.trim() || !pendingJumpToCurrentRef.current) {
            return;
        }
        pendingJumpToCurrentRef.current = false;
        const raf = requestAnimationFrame(() => {
            scrollNavToActiveChapter();
        });
        return () => cancelAnimationFrame(raf);
    }, [sidebarOpen, activeTab, searchQuery, visibleToc, scrollNavToActiveChapter]);

    const handleJumpToCurrent = useCallback(() => {
        if (activeTab !== "toc" || searchQuery.trim()) {
            pendingJumpToCurrentRef.current = true;
            if (activeTab !== "toc") setActiveTab("toc");
            if (searchQuery) setSearchQuery("");
            return;
        }
        scrollNavToActiveChapter();
    }, [activeTab, searchQuery, setActiveTab, setSearchQuery, scrollNavToActiveChapter]);

    useEffect(() => {
        if (sidebarOpen && focusSearchTrigger > 0) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 60);
            return () => clearTimeout(timer);
        }
    }, [sidebarOpen, focusSearchTrigger]);

    const currentChapterBookmarks = bookmarks.filter(
        (bm) => String(bm.volumeId) === String(volumeId) && Number(bm.chapterIndex) === Number(chapterIndex)
    );
    const visibleBookmarks = bookmarkFilterScope === 'current' ? currentChapterBookmarks : bookmarks;

    return (
        <AnimatePresence>
            {sidebarOpen && (
                <>
                    {/* Sidebar backdrop overlay */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={shouldReduceMotion ? { duration: 0.01 } : { type: "spring", stiffness: 380, damping: 32, mass: 0.8 }}
                        className="fixed inset-0 z-[55] bg-m3-scrim/40 print:hidden"
                        onClick={onClose}
                    />

                    <motion.aside
                        role="dialog"
                        aria-modal="true"
                        aria-label="Reader Menu"
                        initial={shouldReduceMotion ? { opacity: 0 } : { x: "-105%", opacity: 0.6, scale: 0.98 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { x: 0, opacity: 1, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { x: "-105%", opacity: 0, scale: 0.97 }}
                        transition={shouldReduceMotion ? { duration: 0.01 } : { type: "spring", stiffness: 420, damping: 36, mass: 0.85 }}
                        className={cn(
                            "fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] left-[max(0.75rem,env(safe-area-inset-left,0px))] bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-[60] w-[calc(100vw-24px)] max-w-[340px] sm:max-w-[380px] flex flex-col print:hidden font-sans rounded-[28px] shadow-m3-3",
                            m3Scheme,
                            "bg-m3-surface-container-low text-m3-on-surface"
                        )}
                        style={sidebarAsideStyle}
                    >
                        {/* Header */}
                        <div className="relative flex items-center justify-between gap-2 pl-5 pr-3 pt-4 pb-3 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <h2 className="font-m3-brand text-[22px] leading-7 font-normal shrink-0 text-m3-on-surface">Chapters</h2>
                                {tocProgressInfo.total > 0 && tocProgressInfo.current > 0 && (
                                    <span className="px-2.5 py-1 rounded-full text-xs font-semibold tabular-nums shrink-0 bg-m3-primary-container text-m3-on-primary-container">
                                        {tocProgressInfo.current} / {tocProgressInfo.total}
                                    </span>
                                )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                                {tocProgressInfo.total > 0 && tocProgressInfo.current > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleJumpToCurrent}
                                        className="m3-btn m3-btn-xs m3-btn-tonal m3-focus-ring m3-touch-target"
                                        title="Jump to active chapter in Table of Contents"
                                    >
                                        Current
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="m3-btn m3-icon-btn m3-btn-standard m3-focus-ring !w-11 !h-11 shrink-0"
                                    title="Close menu"
                                    aria-label="Close menu"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                            {tocProgressInfo.total > 0 && tocProgressInfo.percent > 0 && (
                                <div
                                    aria-hidden="true"
                                    className="absolute bottom-0 left-5 right-5 h-1 rounded-full overflow-hidden bg-m3-secondary-container"
                                >
                                    <div
                                        className="h-full w-full origin-left bg-m3-primary rounded-full transition-transform duration-300 ease-m3-spatial motion-reduce:transition-none"
                                        style={{ transform: `scaleX(${Math.max(0, Math.min(100, tocProgressInfo.percent)) / 100})` }}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Segmented Tab Switcher */}
                        <div className="px-4 pt-3 pb-2 shrink-0">
                            <div className="m3-btn-group grid grid-cols-2 w-full">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('toc')}
                                    aria-pressed={activeTab === 'toc'}
                                    className={cn("m3-btn m3-btn-sm !px-3", activeTab === 'toc' ? "m3-btn-filled" : "m3-btn-tonal")}
                                >
                                    <BookOpen className="shrink-0" />
                                    <span className="relative z-10">Chapters</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('bookmarks')}
                                    aria-pressed={activeTab === 'bookmarks'}
                                    className={cn("m3-btn m3-btn-sm !px-3", activeTab === 'bookmarks' ? "m3-btn-filled" : "m3-btn-tonal")}
                                >
                                    <Bookmark className="shrink-0" />
                                    <span className="truncate relative z-10">Bookmarks</span>
                                    {bookmarks.length > 0 && (
                                        <span className="text-xs opacity-80 tabular-nums">
                                            ({bookmarks.length})
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>

                        {activeTab === 'toc' ? (
                            <>
                                {/* Search Input Box & Sort Button */}
                                <div className="px-3 pt-1 pb-2 shrink-0 flex items-center gap-2">
                                    <div className={cn("m3-search flex-1 min-w-0 !h-[52px] !pl-3.5 !pr-1.5", isSearchFocused && "!rounded-[18px]")}>
                                        <Search className={cn("w-5 h-5 shrink-0 pointer-events-none transition-colors motion-reduce:transition-none", isSearchFocused ? "text-m3-primary" : "text-m3-on-surface-variant")} />
                                        <input
                                            ref={searchInputRef}
                                            type="text"
                                            placeholder="Search chapters"
                                            aria-label="Search chapters"
                                            value={searchQuery}
                                            onFocus={() => setIsSearchFocused(true)}
                                            onBlur={() => setIsSearchFocused(false)}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            className="text-base sm:text-sm"
                                        />
                                        {searchQuery ? (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                className="m3-state m3-focus-ring w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center text-xs text-m3-on-surface-variant opacity-75 [@media(hover:hover)]:hover:opacity-100 rounded-full cursor-pointer"
                                                aria-label="Clear search"
                                            >
                                                <X className="w-3.5 h-3.5" />
                                            </button>
                                        ) : (
                                            <kbd className={cn("hidden lg:inline-flex mr-1.5 text-[9px] font-mono px-1.5 py-0.5 rounded-full border pointer-events-none transition-opacity duration-150 motion-reduce:transition-none shrink-0", isSearchFocused ? "opacity-0" : "opacity-100", chromeBadgeClass)}>
                                                /
                                            </kbd>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => setTocSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                                        className={cn("m3-btn m3-btn-tonal m3-focus-ring shrink-0 !h-[52px]", (isSearchFocused || searchQuery) ? "m3-icon-btn !w-[52px]" : "!px-4")}
                                        aria-label={tocSortOrder === 'asc' ? "Sort newest chapters first" : "Sort oldest chapters first"}
                                        title={tocSortOrder === 'asc' ? "Showing oldest first (Click to show latest first)" : "Showing latest first (Click to show oldest first)"}
                                    >
                                        {!(isSearchFocused || searchQuery) && (
                                            <span className="text-sm font-medium whitespace-nowrap">
                                                <span className="min-[400px]:hidden">{tocSortOrder === 'asc' ? "Oldest" : "Latest"}</span>
                                                <span className="hidden min-[400px]:inline">{tocSortOrder === 'asc' ? "Oldest first" : "Latest first"}</span>
                                            </span>
                                        )}
                                        <ArrowUpDown className="shrink-0" />
                                    </button>
                                </div>

                                {/* Chapters Navigation List */}
                                <nav ref={navRef} className="flex-1 overflow-y-auto overscroll-contain px-3 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] scroll-py-3 space-y-1 min-h-0 no-scrollbar">
                                    {windowStart > 0 && (
                                        <div className="flex items-center justify-between gap-2 px-2 py-2 mb-1 rounded-[20px] bg-m3-surface-container">
                                            <span className="text-xs text-m3-on-surface-variant pl-2">
                                                Showing {windowStart + 1}–{windowStart + visibleToc.length} of {totalFiltered}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setShowAllChapters(true)}
                                                className="m3-btn m3-btn-xs m3-btn-tonal m3-focus-ring m3-touch-target shrink-0"
                                            >
                                                Show all
                                            </button>
                                        </div>
                                    )}

                                    {visibleToc.map((item, localIdx) => {
                                        const i = windowStart + localIdx;
                                        const isSelected = currentSpineIndex != null ? item.index === currentSpineIndex : item.index === chapterIndex;
                                        const isLocked = Boolean(item.isLocked);

                                        if (isLocked) {
                                            return (
                                                <div
                                                    key={`${item.index}-${i}`}
                                                    data-active-chapter={isSelected ? "true" : undefined}
                                                    style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 56px' }}
                                                    className={cn(
                                                        "group flex items-center justify-between pl-4 pr-3 py-2 min-h-[56px] rounded-[28px] text-[15px] sm:text-sm font-medium select-none cursor-not-allowed",
                                                        isSelected
                                                            ? "bg-m3-tertiary-container text-m3-on-tertiary-container font-bold"
                                                            : "text-m3-on-surface-variant opacity-50"
                                                    )}
                                                    title={`${item.label || `Chapter ${item.index}`} is locked / translation in progress`}
                                                >
                                                    <span className="line-clamp-2 leading-snug">{item.label || `Chapter ${item.index}`}</span>
                                                    <span className="flex items-center gap-1 text-[10px] text-m3-on-tertiary-container bg-m3-tertiary-container px-2 py-0.5 rounded-full font-mono font-medium shrink-0 ml-2">
                                                        <Lock className="w-3 h-3" />
                                                        Locked
                                                    </span>
                                                </div>
                                            );
                                        }

                                        return (
                                            <SmartLink
                                                isOrv={isOrv}
                                                key={`${item.index}-${i}`}
                                                prefetch={false}
                                                href={(item.href && item.href.startsWith('/')) ? item.href : (baseReadPath.includes('?') ? `${baseReadPath}&ch=${item.index}${item.href && item.href.includes('#') ? '#' + item.href.split('#')[1] : ''}` : ((isOrv || isWorld) ? `${baseReadPath}?c=${item.href}` : `${baseReadPath}/${volumeId}/${item.index}${item.href && item.href.includes('#') ? '#' + item.href.split('#')[1] : ''}`))}
                                                onClick={onClose}
                                                activeChapter={isSelected}
                                                style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 56px' }}
                                                className={cn(
                                                    "m3-state m3-focus-ring group flex items-center gap-3 pl-2 pr-4 py-2 min-h-[56px] text-[15px] sm:text-sm font-medium rounded-[28px] transition-[border-radius,background-color,color] duration-[420ms] ease-m3-bouncy-fast motion-reduce:transition-none active:rounded-[16px] cursor-pointer",
                                                    isSelected
                                                        ? "bg-m3-secondary-container text-m3-on-secondary-container font-semibold"
                                                        : "text-m3-on-surface"
                                                )}
                                            >
                                                {isSelected ? (
                                                    <M3Shape
                                                        shape="cookie9"
                                                        morphTo="circle"
                                                        className="m3-shape-press-only w-10 h-10 shrink-0 bg-m3-primary text-m3-on-primary text-xs font-bold tabular-nums"
                                                    >
                                                        <span>{i + 1}</span>
                                                    </M3Shape>
                                                ) : (
                                                    <span className="w-10 h-10 shrink-0 flex items-center justify-center text-xs font-semibold tabular-nums rounded-full bg-m3-surface-container-highest text-m3-on-surface-variant transition-[border-radius,background-color,color] duration-300 ease-m3-bouncy-fast motion-reduce:transition-none group-active:rounded-[12px]">
                                                        {i + 1}
                                                    </span>
                                                )}
                                                {(() => {
                                                    const { title: tocTitle, caption } = splitTocLabel(item.label || `Chapter ${item.index}`);
                                                    return (
                                                        <span className="min-w-0 flex flex-col">
                                                            <span className="line-clamp-2 leading-snug">{tocTitle}</span>
                                                            {caption && (
                                                                <span className="line-clamp-1 text-xs font-normal leading-snug opacity-70 mt-0.5">{caption}</span>
                                                            )}
                                                        </span>
                                                    );
                                                })()}
                                                {!isSelected && readChapterIndexes.has(item.index) && (
                                                    <span className="ml-auto shrink-0 flex items-center text-m3-primary" title="Opened before">
                                                        <Check className="w-4 h-4" aria-hidden="true" />
                                                        <span className="sr-only">(read)</span>
                                                    </span>
                                                )}
                                            </SmartLink>
                                        );
                                    })}

                                    {windowStart + visibleToc.length < totalFiltered && (
                                        <div className="pt-2 pb-1 flex justify-center">
                                            <button
                                                type="button"
                                                onClick={() => setShowAllChapters(true)}
                                                className="m3-btn m3-btn-sm m3-btn-tonal w-full"
                                            >
                                                Show all chapters ({totalFiltered})
                                            </button>
                                        </div>
                                    )}

                                    {(!toc || toc.length === 0) && (
                                        <p className="text-xs opacity-50 italic text-center py-6">Table of contents not available.</p>
                                    )}

                                    {toc && toc.length > 0 && filteredToc.length === 0 && (
                                        <div className="text-center py-6 space-y-2.5">
                                            <p className="text-xs opacity-60 italic">No matching chapters found.</p>
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                className="m3-btn m3-btn-sm m3-btn-tonal"
                                            >
                                                Clear search
                                            </button>
                                        </div>
                                    )}
                                </nav>
                            </>
                        ) : (
                            <div className="flex-1 overflow-y-auto space-y-2 min-h-0 px-2 pb-4 no-scrollbar">
                                {bookmarks.length > 0 && (
                                    <div className="m3-btn-group grid grid-cols-2 w-full mt-2" role="group" aria-label="Bookmark scope">
                                        {([['all', `All (${bookmarks.length})`], ['current', `This chapter (${currentChapterBookmarks.length})`]] as const).map(([scope, label]) => {
                                            const on = bookmarkFilterScope === scope;
                                            return (
                                                <button
                                                    key={scope}
                                                    type="button"
                                                    aria-pressed={on}
                                                    onClick={() => setBookmarkFilterScope(scope)}
                                                    className={cn(
                                                        "m3-btn m3-btn-sm m3-touch-target !px-3 truncate",
                                                        on ? "m3-btn-filled" : "m3-btn-tonal"
                                                    )}
                                                >
                                                    {label}
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                                {bookmarks.length === 0 ? (
                                    <div className="mt-3 px-6 py-8 rounded-[28px] text-center flex flex-col items-center gap-2 bg-m3-surface-container text-m3-on-surface">
                                        <M3Shape shape="sunny8" className="m3-shape-press-only w-14 h-14 bg-m3-primary-container text-m3-on-primary-container mb-1">
                                            <Bookmark className="w-7 h-7" />
                                        </M3Shape>
                                        <p className="text-lg font-medium">No bookmarks yet</p>
                                        <p className="text-sm text-m3-on-surface-variant leading-relaxed">
                                            Select any passage to highlight or add a note, or tap Bookmark to save your spot.
                                        </p>
                                    </div>
                                ) : visibleBookmarks.length === 0 ? (
                                    <div className="mt-2 p-6 rounded-[28px] text-center flex flex-col items-center gap-3 bg-m3-surface-container">
                                        <p className="text-sm text-m3-on-surface-variant">No bookmarks in this chapter yet.</p>
                                        <button
                                            type="button"
                                            onClick={() => setBookmarkFilterScope('all')}
                                            className="m3-btn m3-btn-sm m3-btn-tonal"
                                        >
                                            Show all ({bookmarks.length})
                                        </button>
                                    </div>
                                ) : (
                                    visibleBookmarks.map((bm) => {
                                        const isCurrentChapter = String(bm.volumeId) === String(volumeId) && Number(bm.chapterIndex) === Number(chapterIndex);
                                        return (
                                            <div
                                                key={bm.id}
                                                style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 96px' }}
                                                onMouseEnter={() => {
                                                    if (bm.type === 'highlight' && isCurrentChapter) {
                                                        const mark = document.querySelector(`[data-highlight-id="${bm.id}"]`);
                                                        if (mark) mark.classList.add('highlight-hovered');
                                                    }
                                                }}
                                                onMouseLeave={() => {
                                                    if (bm.type === 'highlight' && isCurrentChapter) {
                                                        const mark = document.querySelector(`[data-highlight-id="${bm.id}"]`);
                                                        if (mark) mark.classList.remove('highlight-hovered');
                                                    }
                                                }}
                                                onClick={() => {
                                                    if (isCurrentChapter) {
                                                        if (bm.type === 'highlight') {
                                                            scrollToHighlight(bm.id);
                                                        } else {
                                                            if (readingMode === 'horizontal' && readerContentRef.current) {
                                                                readerContentRef.current.scrollTo({ left: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
                                                            } else {
                                                                smoothScrollTo('top');
                                                            }
                                                        }
                                                        onClose();
                                                    } else {
                                                        const targetUrl = baseReadPath.includes('?') ? `${baseReadPath}&ch=${bm.chapterIndex}` : ((isOrv || isWorld) ? `${baseReadPath}?c=${bm.chapterIndex}` : `${baseReadPath}/${bm.volumeId}/${bm.chapterIndex}`);
                                                        navigateReader(targetUrl);
                                                        onClose();
                                                    }
                                                }}
                                                className={cn(
                                                    "m3-state pl-4 pr-1.5 py-3 rounded-[24px] active:rounded-[16px] flex flex-col gap-2 transition-[border-radius,background-color] duration-[420ms] ease-m3-bouncy-fast motion-reduce:transition-none cursor-pointer select-none font-m3-brand bg-m3-surface-container text-m3-on-surface"
                                                )}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="flex items-center gap-2 text-sm font-medium truncate text-m3-on-surface">
                                                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: bm.type === 'highlight' ? (bm.color || '#fef08a') : 'var(--m3-primary)' }} />
                                                        {bm.chapterTitle}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            deleteBookmark(bm.id);
                                                        }}
                                                        className="m3-btn m3-icon-btn m3-btn-standard m3-focus-ring !w-11 !h-11 -my-1 shrink-0"
                                                        title="Remove"
                                                        aria-label="Remove bookmark"
                                                    >
                                                        <X className="w-[18px] h-[18px]" />
                                                    </button>
                                                </div>
                                                {bm.type === 'highlight' && (
                                                    <div className="mr-2.5 px-3 py-2 rounded-[14px] bg-m3-surface-container-highest text-sm leading-relaxed line-clamp-3 text-m3-on-surface-variant text-left">
                                                        &ldquo;{bm.text}&rdquo;
                                                    </div>
                                                )}
                                                {bm.note && (
                                                    <p className="mr-2.5 text-sm px-3 py-2 rounded-[14px] text-left bg-m3-secondary-container text-m3-on-secondary-container">
                                                        {bm.note}
                                                    </p>
                                                )}
                                                <div className="flex items-center justify-between pr-2.5 text-xs">
                                                    <span className="text-m3-on-surface-variant">{new Date(bm.timestamp).toLocaleDateString()}</span>
                                                    {isCurrentChapter ? (
                                                        <span className="m3-btn m3-btn-xs m3-btn-tonal pointer-events-none">
                                                            Go to
                                                        </span>
                                                    ) : (
                                                        <div onClick={(e) => e.stopPropagation()}>
                                                            <SmartLink
                                                                prefetch={false}
                                                                href={(isOrv || isWorld) ? `${baseReadPath}?c=${bm.chapterIndex}` : `${baseReadPath}/${bm.volumeId}/${bm.chapterIndex}`}
                                                                onClick={onClose}
                                                                className="m3-btn m3-btn-xs m3-btn-tonal m3-focus-ring m3-touch-target"
                                                            >
                                                                Open
                                                            </SmartLink>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                            </div>
                        )}
                    </motion.aside>
                </>
            )}
        </AnimatePresence>
    );
}
