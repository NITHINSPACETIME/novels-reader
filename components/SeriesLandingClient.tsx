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
      });
    } else if (isBook) {
      lookupBookMetadata(slug).then((meta) => {
        if (!alive) return;
        setBookMeta(meta);
        setLoading(false);
      });
    } else {
      setLoading(false);
    }

    return () => {
      alive = false;
    };
  }, [slug, isRanobe, isBook]);

  const title = ranobeDetail?.title || indexNovel?.title || bookMeta?.title || slug;
  const nativeTitle = ranobeDetail?.titleOrig || indexNovel?.nativeTitle || null;
  const cover =
    ranobeDetail?.volumes?.[0]?.cover ||
    indexNovel?.cover ||
    bookMeta?.cover ||
    PLACEHOLDER_COVER;
  const banner = aniList?.banner || cover;
  const author = isRanobe
    ? [
        ranobeDetail?.authors?.join(", "),
        ranobeDetail?.illustrators?.length ? `Illus. ${ranobeDetail.illustrators.join(", ")}` : "",
      ]
        .filter(Boolean)
        .join(" · ") || "RanobeDB"
    : bookMeta?.author || "Unknown Author";
  const year = isRanobe
    ? ranobeYear(ranobeDetail?.startDate || indexNovel?.startDate)
    : bookMeta?.year || "—";
  const genres = isRanobe
    ? Array.from(new Set([...(aniList?.genres || []), ...(ranobeDetail?.tags || [])])).slice(0, 8)
    : [bookMeta?.genre || "Book"];
  const description = isRanobe
    ? ranobeDetail?.description ||
      aniList?.description ||
      "Metadata indexed from RanobeDB. No copyrighted prose is bundled or fetched."
    : bookMeta
    ? `Catalog entry for ${bookMeta.title} by ${bookMeta.author} (${bookMeta.year}). This repository stores metadata and UI only—no book text is bundled or fetched.`
    : "";

  const rawVolumes = useMemo(() => ranobeDetail?.volumes || [], [ranobeDetail]);
  const mainVolCount = useMemo(() => rawVolumes.filter((v) => v.bookType === "main").length, [rawVolumes]);
  const extraVolCount = rawVolumes.length - mainVolCount;

  const filteredVolumes = useMemo(() => {
    const q = volQuery.trim().toLowerCase();
    return rawVolumes.filter((v) => {
      if (filterType === "main" && v.bookType !== "main") return false;
      if (filterType === "extra" && v.bookType === "main") return false;
      if (!q) return true;
      return v.title.toLowerCase().includes(q) || (v.titleOrig || "").toLowerCase().includes(q);
    });
  }, [rawVolumes, filterType, volQuery]);

  const countBadge = isRanobe
    ? extraVolCount > 0
      ? `${mainVolCount} Volumes + ${extraVolCount} Extra`
      : `${rawVolumes.length || indexNovel?.volumes || 1} Volumes`
    : bookMeta?.genre || "Metadata Only";

  const externalHref = isRanobe
    ? `https://ranobedb.org/series/${slug.replace(/^rdb-/, "")}`
    : bookMeta?.externalUrl || "https://www.gutenberg.org";

  const externalLabel = isRanobe ? "RanobeDB" : "Gutenberg";

