"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  ExternalLink,
  Layers,
  Library,
  Search,
  Star,
  X,
} from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { M3Shape } from "@/components/ui/expressive";
import { NovelShellFooter, NovelShellHeader, NovelViewToggle } from "@/components/ui/NovelShellChrome";
import { lookupBookMetadata, type BookIndexItem } from "@/lib/booksIndex";
import {
  fetchAniListEnrichment,
  fetchRanobeDetail,
  loadRanobeIndex,
  ranobeYear,
  type AniListEnrichment,
  type RanobeDetail,
  type RanobeIndexItem,
} from "@/lib/ranobedb";
import { getBookmarks, getSavedTheme, toggleBookmark } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

export function SeriesLandingClient({ slug }: { slug: string }) {
  const isRanobe = slug.startsWith("rdb-");
  const isBook = slug.startsWith("pg-") || slug.startsWith("nf-");

  const [theme, setTheme] = useState("dark");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [filterType, setFilterType] = useState<"all" | "main" | "extra">("all");
  const [volQuery, setVolQuery] = useState("");
  const [descExpanded, setDescExpanded] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);

  const [indexNovel, setIndexNovel] = useState<RanobeIndexItem | null>(null);
  const [ranobeDetail, setRanobeDetail] = useState<RanobeDetail | null>(null);
  const [aniList, setAniList] = useState<AniListEnrichment | null>(null);
  const [bookMeta, setBookMeta] = useState<BookIndexItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setTheme(getSavedTheme());
    setBookmarked(getBookmarks().includes(slug));
  }, [slug]);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  // Metadata-only lookup: zero copyrighted prose or full-book text is ever fetched.
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setRanobeDetail(null);
    setAniList(null);
    setBookMeta(null);

    if (isRanobe) {
      const numId = slug.replace(/^rdb-/, "");
      Promise.all([loadRanobeIndex(), fetchRanobeDetail(numId)]).then(([idx, detail]) => {
        if (!alive) return;
        const found = idx.find((x) => x.id === slug) || null;
        setIndexNovel(found);
        setRanobeDetail(detail);
        setLoading(false);
        const searchTitle = detail?.romaji || detail?.title || found?.romaji || found?.title;
        if (detail?.anilistId || searchTitle) {
          fetchAniListEnrichment(detail?.anilistId, searchTitle).then((enr) => {
            if (alive && enr) setAniList(enr);
          });
        }
