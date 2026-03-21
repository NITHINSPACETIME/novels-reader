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

