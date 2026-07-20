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

