"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUp, BookOpen, LayoutGrid, Library, List, Search, User, X } from "lucide-react";
import { InstallAppButton } from "@/components/pwa/PwaInstall";
import { cn } from "@/lib/utils";

const MAX_WIDTH_CLASSES = {
  "5xl": "max-w-5xl",
  "6xl": "max-w-6xl",
  "7xl": "max-w-7xl",
} as const;

export interface NovelShellHeaderProps {
  backHref?: string;
  backLabel?: string;
  backAriaLabel?: string;
  onBackClick?: () => void;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  titleBadge?: React.ReactNode;
  maxWidth?: "5xl" | "6xl" | "7xl";
  rightActions?: React.ReactNode;
  accentClassName?: string;
  centerContent?: React.ReactNode;
  className?: string;
}

export function NovelShellHeader({
  backHref,
  backLabel,
  backAriaLabel,
  onBackClick,
  title,
  subtitle,
  titleBadge,
  maxWidth = "7xl",
  rightActions,
  accentClassName,
  centerContent,
  className,
}: NovelShellHeaderProps) {
  const widthClass = MAX_WIDTH_CLASSES[maxWidth];

  return (
    <header
      className={cn(
        "m3-appbar sticky top-0 left-0 w-full z-40 pt-[env(safe-area-inset-top,0px)] bg-m3-surface-container text-m3-on-surface shadow-m3-1",
        className
      )}
    >
      <div
        className={cn(
          widthClass,
          "h-16 sm:h-[72px] mx-auto px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3"
        )}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
          {backHref && (
            <Link
              prefetch={false}
              href={backHref}
              onClick={onBackClick}
              aria-label={backAriaLabel || backLabel || "Go back"}
              title={backLabel || backAriaLabel || "Go back"}
              className="group m3-btn m3-icon-btn m3-btn-sm m3-btn-wide m3-btn-tonal m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] shrink-0"
            >
              <ArrowLeft className="w-4 h-4 shrink-0 transition-transform duration-150 ease-m3-spatial motion-reduce:transition-none [@media(hover:hover)]:group-hover:-translate-x-0.5" />
            </Link>
          )}

          <div className="m3-appbar-title min-w-0 flex flex-col justify-center">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={cn(
                  "m3-headline font-semibold tracking-tight text-lg sm:text-[22px] text-m3-on-surface truncate",
                  accentClassName
                )}
              >
                {title}
              </span>
              {titleBadge && <div className="shrink-0">{titleBadge}</div>}
            </div>
            {subtitle && (
              <p className="text-xs text-m3-on-surface-variant truncate leading-tight">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {centerContent && (
          <div className="hidden md:flex items-center justify-center shrink-0">
            {centerContent}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">{rightActions}</div>
      </div>
    </header>
  );
}

export function NovelShellFooter({
  backHref,
  backLabel = "Back",
  homeHref,
  homeLabel,
  mode = "home",
}: {
  maxWidth?: "5xl" | "6xl" | "7xl";
  backHref?: string;
  backLabel?: string;
  homeHref?: string;
  homeLabel?: string;
  mode?: "home" | "database" | "reader";
}) {
  const resolvedHomeHref =
    homeHref ?? (mode === "database" ? "/database" : mode === "reader" ? "/library" : "/");
  const resolvedHomeLabel =
    homeLabel ?? (mode === "database" ? "Database" : mode === "reader" ? "My Library" : "Home");
  const profileHref = mode === "reader" ? "/library/profile" : "/profile";
  const footerNote =
    mode === "reader"
      ? "100% local browser reader. Your imported books, bookmarks, profile, and reading stats stay strictly inside your device's IndexedDB and never leave your browser."
      : mode === "database"
      ? "Metadata sourced from RanobeDB, AniList, and Gutendex. This catalog does not host, bundle, or distribute copyrighted prose or book files."
      : "Separate offline Local Reader and online Metadata Database. Zero copyrighted prose or book files are hosted.";

  return (
    <footer className="w-full mt-12 pt-10 pb-[max(2rem,env(safe-area-inset-bottom))] px-4 flex flex-col items-center justify-center gap-5 text-center text-sm text-m3-on-surface-variant bg-m3-surface-container-low rounded-t-[36px] sm:rounded-t-[48px] z-10 font-m3-brand">
      <div className="m3-btn-group flex-wrap justify-center">
        {backHref ? (
          <Link
            prefetch={false}
            href={backHref}
            title={backLabel}
            aria-label={backLabel}
            className="m3-btn m3-btn-sm m3-btn-surface m3-state m3-focus-ring !min-h-[44px] px-4 text-xs font-semibold gap-2"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{backLabel}</span>
          </Link>
        ) : (
          <Link
            prefetch={false}
            href={resolvedHomeHref}
            title={resolvedHomeLabel}
            aria-label={resolvedHomeLabel}
            className="m3-btn m3-btn-sm m3-btn-surface m3-state m3-focus-ring !min-h-[44px] px-4 text-xs font-semibold gap-2"
          >
            <Library className="w-4 h-4 shrink-0" />
            <span>{resolvedHomeLabel}</span>
          </Link>
        )}

        {mode === "reader" && (
          <Link
            prefetch={false}
            href="/epub"
            title="Local Reader"
            aria-label="Local Reader"
            className="m3-btn m3-btn-sm m3-btn-surface m3-state m3-focus-ring !min-h-[44px] px-4 text-xs font-semibold gap-2"
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Reader</span>
          </Link>
        )}

        {mode !== "home" && (
          <Link
            prefetch={false}
            href={profileHref}
            title={mode === "reader" ? "Local Profile" : "Profile"}
            aria-label={mode === "reader" ? "Local Profile" : "Profile"}
            className="m3-btn m3-btn-sm m3-btn-surface m3-state m3-focus-ring !min-h-[44px] px-4 text-xs font-semibold gap-2"
          >
            <User className="w-4 h-4 shrink-0" />
            <span>Profile</span>
          </Link>
        )}

        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          title="Back to top"
          aria-label="Back to top"
          className="m3-btn m3-btn-sm m3-btn-surface m3-state m3-focus-ring !min-h-[44px] px-4 text-xs font-semibold gap-2 cursor-pointer"
        >
          <ArrowUp className="w-4 h-4 shrink-0" />
          <span>Top</span>
        </button>
      </div>

      <div className="flex flex-col gap-1.5">
        <p className="flex items-center gap-1.5 justify-center flex-wrap">
          <span>© 2026 Novels Reader. Made by</span>
          <a
            href="https://github.com/NITHINSPACETIME"
            target="_blank"
            rel="noopener noreferrer"
            className="m3-touch-target m3-focus-ring rounded-sm text-m3-primary font-medium underline underline-offset-4 decoration-m3-outline-variant [@media(hover:hover)]:hover:decoration-m3-primary transition-colors"
          >
            NITHINSPACETIME
          </a>
          {mode === "database" && (
            <>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/database" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Database
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/profile" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Profile
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/stats" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Stats
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/status" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Status
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/support-author" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Support Authors
              </Link>
            </>
          )}
          {mode === "reader" && (
            <>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/library" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                My Library
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/epub" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Reader
              </Link>
              <span className="text-m3-outline">·</span>
              <Link prefetch={false} href="/library/profile" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
                Local Profile
              </Link>
            </>
          )}
          <span className="text-m3-outline">·</span>
          <Link prefetch={false} href="/legal" className="m3-touch-target m3-focus-ring rounded-sm text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-primary transition-colors text-xs">
            Legal
          </Link>
          <span className="text-m3-outline">·</span>
          <InstallAppButton variant="footer" />
        </p>
        <p className="text-xs text-m3-outline max-w-3xl mx-auto leading-relaxed">
          {footerNote}
        </p>
      </div>
    </footer>
  );
}

export function NovelViewToggle({
  value,
  onChange,
  className,
}: {
  value: "grid" | "list";
  onChange: (next: "grid" | "list") => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="View mode"
      className={cn(
        "m3-btn-group shrink-0 bg-m3-surface-container-high rounded-full p-1",
        className
      )}
    >
      <button
        type="button"
        aria-pressed={value === "grid"}
        aria-label="Grid view"
        onClick={() => onChange("grid")}
        className={cn(
          "m3-btn m3-icon-btn m3-btn-sm m3-state m3-focus-ring !min-h-[44px] !min-w-[44px]",
          value === "grid" ? "m3-btn-filled" : "m3-btn-standard"
        )}
      >
        <LayoutGrid className="w-4 h-4" />
      </button>
      <button
        type="button"
        aria-pressed={value === "list"}
        aria-label="List view"
        onClick={() => onChange("list")}
        className={cn(
          "m3-btn m3-icon-btn m3-btn-sm m3-state m3-focus-ring !min-h-[44px] !min-w-[44px]",
          value === "list" ? "m3-btn-filled" : "m3-btn-standard"
        )}
      >
        <List className="w-4 h-4" />
      </button>
    </div>
  );
}

export function NovelSearchInput({
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel = "Search",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={cn("m3-search !h-[52px] !pl-3.5 !pr-1.5", className)}>
      <Search
        className="w-5 h-5 shrink-0 text-m3-on-surface-variant pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="text-base sm:text-sm"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="m3-state m3-focus-ring w-11 h-11 min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center text-m3-on-surface-variant rounded-full cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
