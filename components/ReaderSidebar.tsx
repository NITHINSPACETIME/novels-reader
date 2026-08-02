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

