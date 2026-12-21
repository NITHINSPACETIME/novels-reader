"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Database,
  FolderOpen,
  Library,
  Palette,
  ShieldCheck,
} from "lucide-react";
import { CountUp, M3Shape, TileDeco } from "@/components/ui/expressive";
import { InstallAppButton } from "@/components/pwa/PwaInstall";
import { ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { getSavedTheme, saveTheme } from "@/lib/localLibrary";
import { listLocalBooks } from "@/lib/localShelfDb";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn, withBasePath } from "@/lib/utils";

export default function HomePage() {
  const [theme, setTheme] = useState("dark");
  const [themeOpen, setThemeOpen] = useState(false);
  const [localCount, setLocalCount] = useState<number | null>(null);

  useEffect(() => {
    setTheme(getSavedTheme());
    listLocalBooks()
      .then((rows) => setLocalCount(rows.length))
      .catch(() => setLocalCount(0));
  }, []);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  return (
    <div
      className={cn(
        "relative min-h-screen flex flex-col overflow-x-clip bg-m3-surface text-m3-on-surface font-m3-brand",
        scheme
      )}
    >
      {/* Subtle ambient M3 expressive background shapes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full opacity-[0.12] blur-3xl"
          style={{ background: "var(--m3-primary)" }}
        />
        <div
          className="absolute top-1/3 -right-28 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full opacity-[0.1] blur-3xl"
          style={{ background: "var(--m3-tertiary)" }}
        />
      </div>

      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-[max(1.25rem,env(safe-area-inset-top,0px))] flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2.5 py-1.5 pl-1.5 pr-3.5 rounded-full bg-m3-surface-container/80 backdrop-blur-sm ring-1 ring-m3-outline-variant/25 shadow-m3-1">
          <button
            type="button"
            aria-label="Novels Reader"
            className="m3-logo-egg shrink-0 rounded-full m3-focus-ring cursor-pointer"
            onClick={(e) => {
              const el = e.currentTarget;
              el.removeAttribute("data-spin");
              void el.offsetWidth;
              el.setAttribute("data-spin", "");
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={withBasePath("/icon-192.png")} alt="" width={28} height={28} className="w-7 h-7 rounded-full" />
          </button>
          <span className="text-sm font-semibold tracking-tight">Novels Reader</span>
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <InstallAppButton variant="pill" />
          <button
            type="button"
            onClick={() => setThemeOpen(true)}
            aria-label="Change color theme"
            className="m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring !min-h-[42px] px-3.5 text-xs font-semibold cursor-pointer shadow-m3-1"
          >
            <Palette className="w-4 h-4 text-m3-primary" />
            <span className="hidden sm:inline">Themes</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col items-center justify-center gap-8 sm:gap-11">
        {/* Hero */}
        <div style={{ "--i": 0 } as React.CSSProperties} className="m3-tile-in text-center space-y-3.5 max-w-2xl">
          <div className="mx-auto w-fit">
            <M3Shape
              shape="cookie9"
              morphTo="circle"
              className="m3-shape-press-only w-16 h-16 sm:w-[72px] sm:h-[72px] bg-m3-primary-container text-m3-on-primary-container shadow-m3-2"
            >
              <BookOpen className="w-7 h-7 sm:w-8 sm:h-8" />
            </M3Shape>
          </div>

          <h1 className="m3-display text-[2.25rem] sm:text-5xl font-bold tracking-[-0.03em] leading-[1.05]">
            Choose your{" "}
            <span className="text-m3-primary m3-name-shimmer">workspace</span>
          </h1>
          <span className="m3-squiggle w-28 text-m3-primary mx-auto block" aria-hidden="true" />
          <p className="text-sm sm:text-base text-m3-on-surface-variant max-w-lg mx-auto leading-relaxed">
            Two focused spaces—explore live metadata or read your own books privately offline.
          </p>
        </div>

        {/* Expressive Workspace Cards */}
        <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {/* Metadata Database Card */}
          <Link
            href="/database"
            style={{ "--i": 1 } as React.CSSProperties}
            className="group relative isolate overflow-hidden m3-tile-in m3-tile-glow m3-tile-edge m3-state m3-focus-ring rounded-[32px] sm:rounded-[36px] p-6 sm:p-8 bg-m3-primary-container text-m3-on-primary-container ring-1 ring-m3-outline-variant/25 shadow-m3-2 flex flex-col justify-between gap-7 min-h-[290px] sm:min-h-[340px] active:scale-[0.98] transition-[transform,box-shadow] duration-300 ease-m3-bouncy motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-m3-3"
          >
            {/* Expressive corner shapes */}
            <TileDeco
              shape="clover4"
              className="-right-12 -bottom-14 w-48 h-48 sm:w-56 sm:h-56 opacity-[0.12] transition-transform duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:rotate-12 [@media(hover:hover)]:group-hover:scale-105"
            />
            <TileDeco
              shape="pentagon"
              className="-top-10 -right-8 w-24 h-24 opacity-[0.09] transition-transform duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:-rotate-12"
            />

            {/* Header & decorative mini card stack */}
            <div className="relative z-10 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <M3Shape
                  shape="cookie9"
                  morphTo="circle"
                  className="m3-shape-press-only w-16 h-16 bg-m3-primary text-m3-on-primary shadow-m3-2"
                >
                  <Database className="w-7 h-7" />
                </M3Shape>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-on-primary-container/10 ring-1 ring-m3-on-primary-container/15 text-[11px] font-semibold">
                  Online Catalog
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-[1.65rem] sm:text-[1.85rem] font-bold tracking-[-0.02em] leading-tight">
                  Metadata Database
                </h2>
                <p className="text-[13px] sm:text-sm opacity-85 leading-relaxed max-w-sm">
                  Light novels &amp; books from AniList and Gutenberg—staff, tags, release dates, ratings, and where to buy.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="px-3 py-1 rounded-full bg-m3-on-primary-container/12 ring-1 ring-m3-on-primary-container/10">
                  AniList
                </span>
                <span className="px-3 py-1 rounded-full bg-m3-on-primary-container/12 ring-1 ring-m3-on-primary-container/10">
                  Gutendex
                </span>
                <span className="px-3 py-1 rounded-full bg-m3-on-primary-container/12 ring-1 ring-m3-on-primary-container/10">
                  Metadata only
                </span>
              </div>
            </div>

            {/* Expressive CTA footer */}
            <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center h-11 px-4 rounded-full bg-m3-on-primary-container/12 text-xs sm:text-sm font-bold tracking-tight">
                Open Database
              </span>
              <M3Shape
                shape="sunny8"
                morphTo="circle"
                className="m3-shape-press-only w-14 h-14 bg-m3-primary text-m3-on-primary shadow-m3-2 shrink-0 transition-transform duration-300 ease-m3-bouncy [@media(hover:hover)]:group-hover:scale-105"
              >
                <ArrowUpRight className="w-6 h-6 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5" />
              </M3Shape>
            </div>
          </Link>

          {/* Local Reader & Shelf Card */}
          <Link
            href="/library"
            style={{ "--i": 2 } as React.CSSProperties}
            className="group relative isolate overflow-hidden m3-tile-in m3-tile-glow m3-tile-edge m3-state m3-focus-ring rounded-[32px] sm:rounded-[36px] p-6 sm:p-8 bg-m3-tertiary-container text-m3-on-tertiary-container ring-1 ring-m3-outline-variant/25 shadow-m3-2 flex flex-col justify-between gap-7 min-h-[290px] sm:min-h-[340px] active:scale-[0.98] transition-[transform,box-shadow] duration-300 ease-m3-bouncy motion-reduce:transition-none [@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:shadow-m3-3"
          >
            {/* Expressive corner shapes */}
            <TileDeco
              shape="burst10"
              className="-right-12 -bottom-14 w-48 h-48 sm:w-56 sm:h-56 opacity-[0.12] transition-transform duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:-rotate-12 [@media(hover:hover)]:group-hover:scale-105"
            />
            <TileDeco
              shape="cookie12"
              className="-top-10 -right-8 w-24 h-24 opacity-[0.09] transition-transform duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover:rotate-12"
            />

            <div className="relative z-10 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <M3Shape
                  shape="cookie12"
                  morphTo="circle"
                  className="m3-shape-press-only w-16 h-16 bg-m3-tertiary text-m3-on-tertiary shadow-m3-2"
                >
                  <Library className="w-7 h-7" />
                </M3Shape>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-on-tertiary-container/10 ring-1 ring-m3-on-tertiary-container/15 text-[11px] font-semibold tabular-nums">
                  {localCount !== null && localCount > 0 ? (
                    <>
                      <CountUp value={localCount} delay={250} /> saved
                    </>
                  ) : (
                    "Offline Ready"
                  )}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-[1.65rem] sm:text-[1.85rem] font-bold tracking-[-0.02em] leading-tight">
                  Local Reader &amp; Shelf
                </h2>
                <p className="text-[13px] sm:text-sm opacity-85 leading-relaxed max-w-sm">
                  Import .epub, .pdf, .txt, .md files or whole folders. Stored in IndexedDB with local profile stats, bookmarks, themes, and TTS.
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-m3-on-tertiary-container/12 ring-1 ring-m3-on-tertiary-container/10">
                  <ShieldCheck className="w-3.5 h-3.5" /> Zero uploads
                </span>
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-m3-on-tertiary-container/12 ring-1 ring-m3-on-tertiary-container/10">
                  <FolderOpen className="w-3.5 h-3.5" /> Folder import
                </span>
                <span className="px-3 py-1 rounded-full bg-m3-on-tertiary-container/12 ring-1 ring-m3-on-tertiary-container/10">
                  IndexedDB
                </span>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center h-11 px-4 rounded-full bg-m3-on-tertiary-container/12 text-xs sm:text-sm font-bold tracking-tight">
                Open Local Library
              </span>
              <M3Shape
                shape="cookie9"
                morphTo="circle"
                className="m3-shape-press-only w-14 h-14 bg-m3-tertiary text-m3-on-tertiary shadow-m3-2 shrink-0 transition-transform duration-300 ease-m3-bouncy [@media(hover:hover)]:group-hover:scale-105"
              >
                <ArrowUpRight className="w-6 h-6 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-0.5 [@media(hover:hover)]:group-hover:-translate-y-0.5" />
              </M3Shape>
            </div>
          </Link>
        </div>
      </main>

      <ThemePickerSheet
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        theme={theme}
        title="Expressive Themes"
        onSelect={(id) => {
          setTheme(id);
          saveTheme(id);
        }}
      />

      <NovelShellFooter mode="home" homeHref="/" homeLabel="Home" />
    </div>
  );
}
