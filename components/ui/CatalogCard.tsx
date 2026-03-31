"use client";

import Link from "next/link";
import { BookOpen, ChevronRight, Star } from "lucide-react";
import { cn } from "@/lib/utils";

export const CARD_GRADIENT_STYLE = {
  background:
    "linear-gradient(to top, color-mix(in oklch, var(--m3-surface-container-lowest) 96%, transparent) 0%, color-mix(in oklch, var(--m3-surface-container-lowest) 72%, transparent) 34%, color-mix(in oklch, var(--m3-surface-container-lowest) 18%, transparent) 62%, transparent 100%)",
} as const;

export function CatalogSquircleCard({
  href,
  index,
  enterIndex,
  title,
  meta,
  badgeLabel,
  cover,
  coverAlt,
  referrerPolicy,
  onCoverError,
  eager,
  rating,
  actions,
  linkAriaLabel,
}: {
  href: string;
  index: number;
  enterIndex?: number;
  title: string;
  meta: string;
  badgeLabel?: string;
  cover?: string | null;
  coverAlt?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onCoverError?: (img: HTMLImageElement) => void;
  eager?: boolean;
  rating?: number | null;
  actions?: React.ReactNode;
  linkAriaLabel?: string;
}) {
  const titleLength = title.length;
  const titleSize = actions
    ? "text-[13px] sm:text-base lg:text-[17px] leading-tight"
    : titleLength > 36
    ? "text-[11px] sm:text-sm lg:text-base leading-tight"
    : titleLength > 20
    ? "text-xs sm:text-base lg:text-[17px] leading-tight"
    : "text-[13px] sm:text-lg lg:text-xl leading-tight";

  const innerContent = (
    <>
      <div className="absolute inset-0 z-0 overflow-hidden bg-m3-surface-container-high">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={coverAlt ?? title}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            referrerPolicy={referrerPolicy}
            onError={onCoverError ? (e) => onCoverError(e.currentTarget) : undefined}
            className="w-full h-full object-cover transition-transform duration-500 ease-m3-spatial [@media(hover:hover)]:group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full grid place-items-center bg-m3-surface-container-highest">
            <BookOpen className="w-10 h-10 opacity-35" />
          </div>
        )}
        <div className="absolute inset-0 pointer-events-none" style={CARD_GRADIENT_STYLE} />
      </div>

