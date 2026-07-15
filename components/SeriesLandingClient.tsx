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

  return (
    <div className={cn("min-h-screen flex flex-col bg-m3-surface text-m3-on-surface", scheme)}>
      <NovelShellHeader
        backHref="/database"
        backAriaLabel="Back to database"
        title={title}
        subtitle={countBadge}
        maxWidth="7xl"
        rightActions={
          <div className="flex items-center gap-2">
            <Link
              href="/database"
              prefetch={false}
              className="m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring !min-h-[40px] text-xs font-semibold"
            >
              <Library className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Database</span>
            </Link>
            <button
              type="button"
              onClick={() => setBookmarked(toggleBookmark(slug))}
              aria-pressed={bookmarked}
              aria-label={bookmarked ? "Remove bookmark" : "Bookmark title"}
              className={cn(
                "w-10 h-10 rounded-full grid place-items-center m3-state m3-focus-ring cursor-pointer",
                bookmarked
                  ? "bg-m3-primary-container text-m3-on-primary-container"
                  : "bg-m3-surface-container-highest text-m3-on-surface"
              )}
            >
              <Bookmark className={cn("w-4 h-4", bookmarked && "fill-current")} />
            </button>
            <UserMenu />
          </div>
        }
      />

      <main className="flex-1 w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] mx-auto px-3 sm:px-6 py-5 sm:py-8 space-y-7">
        {loading ? (
          <div className="m3-skeleton rounded-[32px] h-80 w-full" />
        ) : (
          <>
            {/* Blurred atmospheric banner hero */}
            <section className="relative rounded-[32px] overflow-hidden bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-5 sm:p-8 lg:p-10 shadow-m3-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={banner}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={(e) => recoverCoverImage(e.currentTarget)}
                className="absolute inset-0 w-full h-full object-cover opacity-35 blur-md scale-105 pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-r from-m3-surface/92 via-m3-surface/78 to-m3-surface/55 pointer-events-none"
              />

              <div className="relative z-10 grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 sm:gap-8 items-center">
                <div className="relative w-44 sm:w-52 md:w-full mx-auto">
                  <div className="aspect-[2/3] w-full rounded-[24px] overflow-hidden shadow-m3-3 ring-1 ring-white/15 bg-m3-surface-container-highest">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={cover}
                      alt={title}
                      referrerPolicy="no-referrer"
                      onError={(e) => recoverCoverImage(e.currentTarget)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-[10px] font-semibold border border-white/15 backdrop-blur-sm">
                    {isRanobe ? `${rawVolumes.length || indexNovel?.volumes || 1} Vols` : "Metadata"}
                  </span>
                </div>

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    {nativeTitle && <p className="text-xs font-medium text-m3-on-surface-variant">{nativeTitle}</p>}
                    <h1 className="m3-display font-m3-brand text-3xl sm:text-5xl font-bold tracking-tight text-m3-on-surface text-balance leading-[1.08]">
                      {title}
                    </h1>
                    <span className="m3-squiggle w-20 text-m3-primary mt-1 block opacity-75" aria-hidden="true" />
                    <p className="text-xs sm:text-sm text-m3-on-surface-variant">
                      {author} &middot; {year} &middot; {countBadge}
                      {ranobeDetail?.publishers?.[0] ? ` · ${ranobeDetail.publishers[0]}` : ""}
                    </p>
                  </div>

                  {genres.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {genres.map((g) => (
                        <span
                          key={g}
                          className="px-3 py-1 rounded-full text-xs font-medium bg-m3-surface-container-highest/90 text-m3-on-surface ring-1 ring-m3-outline-variant/25"
                        >
                          {g}
                        </span>
                      ))}
                      {(aniList?.score || ranobeDetail?.rating) && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-m3-primary-container text-m3-on-primary-container tabular-nums">
                          <Star className="w-3 h-3 fill-current" />
                          {aniList?.score ? `${aniList.score}%` : `${ranobeDetail?.rating?.toFixed(1)}/10`}
                        </span>
                      )}
                    </div>
                  )}

                  {description && (
                    <div className="space-y-1">
                      <p
                        className={cn(
                          "text-sm text-m3-on-surface-variant leading-relaxed whitespace-pre-line",
                          !descExpanded && "line-clamp-3"
                        )}
                      >
                        {description}
                      </p>
                      {description.length > 180 && (
                        <button
                          type="button"
                          onClick={() => setDescExpanded((v) => !v)}
                          className="text-xs font-semibold text-m3-primary hover:underline cursor-pointer"
                        >
                          {descExpanded ? "Show less" : "Read more..."}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <Link
                      href={`/read/${slug}/1`}
                      prefetch={false}
                      className="group m3-btn m3-btn-filled m3-btn-md m3-state m3-focus-ring !h-14 sm:!h-16 !rounded-[28px] active:!rounded-[16px] !pl-3.5 !pr-7 font-semibold shadow-m3-3 [@media(hover:hover)]:hover:shadow-m3-4 [@media(hover:hover)]:hover:-translate-y-0.5 active:scale-[0.97]"
                    >
                      <M3Shape shape="cookie9" morphTo="circle" className="m3-shape-press-only w-8 h-8 bg-m3-on-primary/15 text-m3-on-primary shrink-0">
                        <BookOpen className="w-4 h-4" />
                      </M3Shape>
                      <span>Open Reader UI</span>
                    </Link>
                    {isRanobe && (
                      <a
                        href="#volumes-section"
                        className="m3-btn m3-btn-tonal m3-btn-md m3-state m3-focus-ring !h-14 sm:!h-16 !rounded-[28px] font-medium"
                      >
                        <Layers className="w-4 h-4" />
                        <span>Browse Volumes ({rawVolumes.length || indexNovel?.volumes || 1})</span>
                      </a>
                    )}
                    <a
                      href={externalHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="m3-btn m3-btn-outlined m3-btn-md m3-state m3-focus-ring !h-14 sm:!h-16 !rounded-[28px] font-medium"
                    >
                      <span>{externalLabel}</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    {ranobeDetail?.malId && (
                      <a
                        href={`https://myanimelist.net/manga/${ranobeDetail.malId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="m3-btn m3-btn-outlined m3-btn-sm m3-state m3-focus-ring !min-h-[44px]"
                      >
                        <span>MAL</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Full Metadata: Publishers, Staff, Where to Buy & External Links */}
            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-[28px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-5 space-y-4">
                <h2 className="font-m3-brand text-base font-bold text-m3-on-surface">
                  {isRanobe ? "Publishing & Staff" : "Edition Details"}
                </h2>
                {isRanobe && ranobeDetail ? (
                  <div className="space-y-3 text-xs sm:text-sm">
                    {ranobeDetail.publisherDetails?.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-m3-on-surface-variant">Publishers &amp; Imprints</div>
                        <div className="flex flex-wrap gap-1.5">
                          {ranobeDetail.publisherDetails.map((p, i) => (
                            <span key={`${p.name}-${i}`} className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest text-m3-on-surface text-xs font-medium">
                              {p.romaji || p.name} <span className="opacity-60 uppercase">({p.lang})</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {ranobeDetail.authors?.length > 0 && (
                      <p><span className="text-m3-on-surface-variant">Author:</span> <span className="font-medium">{ranobeDetail.authors.join(", ")}</span></p>
                    )}
                    {ranobeDetail.illustrators?.length > 0 && (
                      <p><span className="text-m3-on-surface-variant">Illustrator:</span> <span className="font-medium">{ranobeDetail.illustrators.join(", ")}</span></p>
                    )}
                    {ranobeDetail.translators?.length > 0 && (
                      <p><span className="text-m3-on-surface-variant">Translator:</span> <span className="font-medium">{ranobeDetail.translators.join(", ")}</span></p>
                    )}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-on-surface-variant pt-1">
                      <span>Status: <strong className="text-m3-on-surface capitalize">{ranobeDetail.status}</strong></span>
                      {ranobeDetail.startDate && <span>Started: <strong className="text-m3-on-surface">{ranobeDetail.startDate}</strong></span>}
                      {ranobeDetail.rating && (
                        <span>
                          Rating: <strong className="text-m3-on-surface">{ranobeDetail.rating.toFixed(2)}/10</strong>
                          {ranobeDetail.ratingCount ? ` (${ranobeDetail.ratingCount})` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                ) : bookMeta ? (
                  <div className="space-y-3 text-xs sm:text-sm">
                    {bookMeta.summary && <p className="text-m3-on-surface-variant leading-relaxed">{bookMeta.summary}</p>}
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-m3-on-surface-variant">
                      <span>Downloads: <strong className="text-m3-on-surface tabular-nums">{bookMeta.popularity.toLocaleString()}</strong></span>
                      {bookMeta.languages?.length ? (
                        <span>Language: <strong className="text-m3-on-surface uppercase">{bookMeta.languages.join(", ")}</strong></span>
                      ) : null}
                      <span>Gutenberg ID: <strong className="text-m3-on-surface tabular-nums">#{bookMeta.pgId}</strong></span>
                    </div>
                    {bookMeta.subjects && bookMeta.subjects.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {bookMeta.subjects.slice(0, 10).map((s) => (
                          <span key={s} className="px-2.5 py-1 rounded-full bg-m3-surface-container-highest text-[11px]">{s}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
              </div>

              <div className="rounded-[28px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-5 space-y-4">
                <h2 className="font-m3-brand text-base font-bold text-m3-on-surface">
                  {isRanobe ? "Where to Buy & Official Links" : "Official Formats on Gutenberg"}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {isRanobe ? (
                    <>
                      <a href={`https://ranobedb.org/series/${slug.replace(/^rdb-/, "")}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[40px] text-xs font-semibold">
                        RanobeDB <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      {ranobeDetail?.bookwalkerId && (
                        <a href={`https://global.bookwalker.jp/series/${ranobeDetail.bookwalkerId}/`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-filled m3-btn-sm !min-h-[40px] text-xs font-semibold">
                          BookWalker <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <a href={`https://www.amazon.com/s?k=${encodeURIComponent(`${title} light novel`)}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                        Amazon <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <a href={`https://www.barnesandnoble.com/s/${encodeURIComponent(`${title} light novel`)}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                        Barnes &amp; Noble <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      {ranobeDetail?.website && (
                        <a href={ranobeDetail.website} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          Official Site <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ranobeDetail?.webNovelUrl && (
                        <a href={ranobeDetail.webNovelUrl} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          Web Novel <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ranobeDetail?.anilistId && (
                        <a href={`https://anilist.co/manga/${ranobeDetail.anilistId}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          AniList <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ranobeDetail?.malId && (
                        <a href={`https://myanimelist.net/manga/${ranobeDetail.malId}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          MyAnimeList <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ranobeDetail?.anidbId && (
                        <a href={`https://anidb.net/anime/${ranobeDetail.anidbId}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          AniDB <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      {ranobeDetail?.wikidataId && (
                        <a href={`https://www.wikidata.org/wiki/Q${ranobeDetail.wikidataId}`} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-outlined m3-btn-sm !min-h-[40px] text-xs">
                          Wikidata <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </>
                  ) : bookMeta ? (
                    <>
                      <a href={bookMeta.externalUrl} target="_blank" rel="noopener noreferrer" className="m3-btn m3-btn-filled m3-btn-sm !min-h-[40px] text-xs font-semibold">
                        View on Gutenberg <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  ) : null}
                </div>
              </div>
            </section>

            {/* RanobeDB Volumes */}
            {isRanobe && (
              <section id="volumes-section" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-m3-brand text-xl sm:text-2xl font-bold text-m3-on-surface flex items-center gap-2">
                      <Layers className="w-5 h-5 text-m3-primary" />
                      <span>Available Volumes</span>
                    </h2>
                    <p className="text-xs text-m3-on-surface-variant">
                      Metadata &amp; covers from RanobeDB (no copyrighted prose included)
                    </p>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <label className="m3-search flex-1 sm:w-56 !h-11 !pl-3 !pr-1.5">
                      <Search className="w-4 h-4 text-m3-on-surface-variant shrink-0" />
                      <input
                        type="text"
                        value={volQuery}
                        onChange={(e) => setVolQuery(e.target.value)}
                        placeholder="Filter volumes..."
                        aria-label="Filter volumes"
                        className="text-xs sm:text-sm"
                      />
                      {volQuery && (
                        <button
                          type="button"
                          onClick={() => setVolQuery("")}
                          aria-label="Clear filter"
                          className="w-8 h-8 rounded-full grid place-items-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </label>
                    <NovelViewToggle value={view} onChange={setView} />
                  </div>
                </div>

                {extraVolCount > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        ["all", `All Volumes (${rawVolumes.length})`],
                        ["main", `Main Series (${mainVolCount})`],
                        ["extra", `Spin-offs & Side Stories (${extraVolCount})`],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={filterType === id}
                        onClick={() => setFilterType(id)}
                        className={cn(
                          "m3-chip m3-state m3-focus-ring !min-h-[44px] cursor-pointer",
                          filterType === id && "font-semibold"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {filteredVolumes.length === 0 ? (
                  <div className="rounded-[24px] bg-m3-surface-container p-10 text-center text-sm text-m3-on-surface-variant">
                    No volumes match your filter.
                  </div>
                ) : view === "grid" ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-3 sm:gap-4 lg:gap-5">
                    {filteredVolumes.map((v, i) => (
                      <Link
                        key={v.id}
                        href={`/read/${slug}/${i + 1}`}
                        prefetch={false}
                        style={{ contentVisibility: "auto", containIntrinsicSize: "0 310px" }}
                        className="m3-card-interactive group flex flex-col rounded-[24px] overflow-hidden bg-m3-surface-container ring-1 ring-m3-outline-variant/20 m3-focus-ring [@media(hover:hover)]:hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200"
                      >
                        <div className="relative aspect-[2/3] w-full overflow-hidden bg-m3-surface-container-highest">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={v.cover || cover}
                            alt={v.title}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={(e) => recoverCoverImage(e.currentTarget)}
                            className="w-full h-full object-cover transition-transform duration-300 [@media(hover:hover)]:group-hover:scale-105"
                          />
                          <div className="absolute top-2.5 left-2.5">
                            <M3Shape
                              shape="cookie9"
                              morphTo="circle"
                              className="m3-shape-press-only w-9 h-9 bg-m3-primary text-m3-on-primary text-xs font-bold tabular-nums shadow-m3-2"
                            >
                              {i + 1}
                            </M3Shape>
                          </div>
                          {v.bookType !== "main" && (
                            <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-semibold border border-white/15 uppercase tracking-wider">
                              {v.bookType}
                            </span>
                          )}
                        </div>
                        <div className="p-3 min-w-0 space-y-0.5">
                          <h3 className="font-m3-brand text-xs sm:text-sm font-semibold text-m3-on-surface line-clamp-2">
                            {v.title}
                          </h3>
                          {(v.releaseDateEn || v.releaseDateJa) && (
                            <p className="text-[10px] text-m3-on-surface-variant tabular-nums">
                              {v.releaseDateEn ? `EN ${v.releaseDateEn}` : ""}
                              {v.releaseDateEn && v.releaseDateJa ? " · " : ""}
                              {v.releaseDateJa ? `JP ${v.releaseDateJa}` : ""}
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {filteredVolumes.map((v, i) => (
                      <Link
                        key={v.id}
                        href={`/read/${slug}/${i + 1}`}
                        prefetch={false}
                        className="flex items-center justify-between gap-3 p-3 min-h-[60px] rounded-[22px] bg-m3-surface-container-low hover:bg-m3-surface-container-high m3-focus-ring"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-full bg-m3-primary-container text-m3-on-primary-container text-xs font-bold tabular-nums grid place-items-center shrink-0">
                            {i + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-m3-on-surface truncate">{v.title}</div>
                            {v.releaseDate && (
                              <div className="text-xs text-m3-on-surface-variant tabular-nums">{v.releaseDate}</div>
                            )}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-m3-on-surface-variant shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Characters (AniList enrichment) */}
            {aniList && aniList.characters.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-m3-brand text-xl font-bold text-m3-on-surface">Characters</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                  {aniList.characters.map((ch) => (
                    <div key={ch.id} className="rounded-[20px] bg-m3-surface-container ring-1 ring-m3-outline-variant/20 overflow-hidden">
                      <div className="aspect-[3/4] w-full bg-m3-surface-container-highest overflow-hidden">
                        {ch.image && (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img src={ch.image} alt={ch.name} loading="lazy" className="w-full h-full object-cover" />
                        )}
                      </div>
                      <p className="p-2 text-[11px] font-medium text-m3-on-surface truncate text-center">{ch.name}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Related (AniList enrichment) */}
            {aniList && aniList.related.length > 0 && (
              <section className="space-y-4">
                <h2 className="font-m3-brand text-xl font-bold text-m3-on-surface">Related Titles</h2>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3.5">
                  {aniList.related.map((rel) => (
                    <a
                      key={rel.id}
                      href={`https://anilist.co/${rel.type === "ANIME" ? "anime" : "manga"}/${rel.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="m3-card-interactive flex flex-col gap-2 p-2 rounded-[22px] bg-m3-surface-container/70 ring-1 ring-m3-outline-variant/20 m3-focus-ring"
                    >
                      <div className="relative aspect-[2/3] rounded-[16px] overflow-hidden bg-m3-surface-container-highest">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={rel.cover} alt={rel.title} loading="lazy" className="w-full h-full object-cover" />
                        {rel.score && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/65 text-white text-[10px] font-semibold">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-amber-400" />
                            {rel.score}%
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-m3-on-surface truncate px-1">{rel.title}</p>
                    </a>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <NovelShellFooter mode="database" backHref="/database" backLabel="Database" homeHref="/database" homeLabel="Database" />
    </div>
  );
}
