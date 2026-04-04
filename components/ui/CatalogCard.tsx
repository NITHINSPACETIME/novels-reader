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

      {badgeLabel && (
        <div className="absolute z-20 top-2.5 left-2.5 right-11 sm:top-3.5 sm:left-3.5 sm:right-14 flex items-center gap-1.5 flex-wrap pointer-events-none select-none">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/55 text-white backdrop-blur-sm ring-1 ring-white/15 font-medium h-[1.6rem] sm:h-7 px-2 text-[10px] sm:text-xs tabular-nums">
            <BookOpen className="w-3 h-3 shrink-0" />
            {badgeLabel}
          </span>
        </div>
      )}

      <div className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-3.5 z-20 bg-m3-primary-container text-m3-on-primary-container rounded-full min-w-[1.6rem] h-[1.6rem] sm:min-w-[2rem] sm:h-[2rem] px-1.5 flex items-center justify-center text-[11px] sm:text-xs font-sans tabular-nums font-semibold pointer-events-none select-none">
        {index}
      </div>

      <div
        className={cn(
          "relative z-10 flex flex-col gap-0.5 pointer-events-none",
          actions && "h-full justify-end p-3 pr-14 sm:p-5 sm:pr-16 lg:p-6 lg:pr-18"
        )}
      >
        {rating ? (
          <div className="flex items-center gap-0.5 text-amber-400">
            <Star className="w-3 h-3 fill-current" />
            <span className="text-[10px] font-bold tabular-nums">{rating}</span>
          </div>
        ) : null}
        <h3
          className={cn(
            "m3-headline line-clamp-2 text-m3-on-surface [@media(hover:hover)]:group-hover:text-m3-primary transition-colors duration-150",
            titleSize
          )}
        >
          {title}
        </h3>
        <p className="text-[11px] sm:text-xs font-sans text-m3-on-surface-variant truncate">{meta}</p>
      </div>
    </>
  );

  return (
    <article
      style={
        enterIndex !== undefined
          ? ({ "--i": enterIndex } as React.CSSProperties)
          : ({ contentVisibility: "auto", containIntrinsicSize: "auto 320px" } as React.CSSProperties)
      }
      className={cn(
        enterIndex !== undefined && "m3-enter",
        "group relative flex flex-col w-full h-full justify-self-center max-w-none sm:max-w-[380px] rounded-[24px] sm:rounded-[28px]"
      )}
    >
      {actions ? (
        <div
          className="m3-card-interactive relative aspect-[3/4] w-full rounded-[24px] sm:rounded-[28px] [&:has(>a:active)]:rounded-[18px] overflow-hidden bg-m3-surface-container text-m3-on-surface border border-m3-outline-variant/25 [@media(hover:hover)]:group-hover:border-m3-primary/45 transition-[transform,border-radius,border-color,box-shadow] duration-300 ease-m3-bouncy [@media(hover:hover)]:group-hover:-translate-y-1 flex flex-col justify-end select-none"
        >
          <Link
            href={href}
            prefetch={false}
            aria-label={linkAriaLabel}
            className="absolute inset-0 z-10 rounded-[24px] sm:rounded-[28px] m3-focus-ring"
          >
            {innerContent}
          </Link>
          <div className="absolute bottom-2.5 right-2.5 sm:bottom-4 sm:right-4 z-20 flex flex-col gap-1.5 shrink-0">
            {actions}
          </div>
        </div>
      ) : (
        <Link
          href={href}
          prefetch={false}
          aria-label={linkAriaLabel}
          className="m3-card-interactive block relative z-10 w-full h-full rounded-[24px] sm:rounded-[28px] cursor-pointer m3-focus-ring"
        >
          <div
            className="relative aspect-[3/4] w-full rounded-[24px] sm:rounded-[28px] [a:active>&]:rounded-[18px] [a[data-pressed]>&]:rounded-[18px] overflow-hidden bg-m3-surface-container text-m3-on-surface border border-m3-outline-variant/25 [@media(hover:hover)]:group-hover:border-m3-primary/45 transition-[transform,border-radius,border-color,box-shadow] duration-300 ease-m3-bouncy [@media(hover:hover)]:group-hover:-translate-y-1 flex flex-col justify-end select-none p-3 sm:p-5 lg:p-6"
          >
            {innerContent}
          </div>
        </Link>
      )}
    </article>
  );
}

export function CatalogCompactRowCard({
  href,
  index,
  title,
  chipLabel,
  chipAccent,
  metaPrimary,
  metaSecondary,
  metaTertiary,
  cover,
  referrerPolicy,
  onCoverError,
  actions,
  chevronAriaLabel,
}: {
  href: string;
  index: number;
  title: string;
  chipLabel?: string;
  chipAccent?: boolean;
  metaPrimary: string;
  metaSecondary?: string;
  metaTertiary?: string;
  cover?: string | null;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onCoverError?: (img: HTMLImageElement) => void;
  actions?: React.ReactNode;
  chevronAriaLabel?: string;
}) {
  const rowContent = (
    <>
      <div className="relative w-11 h-15 sm:w-13 sm:h-17 rounded-[12px] overflow-hidden bg-m3-surface-container-high shrink-0 grid place-items-center">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt={title}
            loading="lazy"
            decoding="async"
            referrerPolicy={referrerPolicy}
            onError={onCoverError ? (e) => onCoverError(e.currentTarget) : undefined}
            className="w-full h-full object-cover [@media(hover:hover)]:group-hover:scale-[1.03] transition-transform duration-300 ease-m3-spatial"
          />
        ) : (
          <BookOpen className="w-5 h-5 opacity-45" />
        )}
      </div>

      <span className="shrink-0 min-w-7 h-7 px-1 rounded-full bg-m3-secondary-container text-m3-on-secondary-container flex items-center justify-center text-[11px] font-sans tabular-nums font-semibold">
        {index}
      </span>

      <div className="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
        <h3 className="m3-headline text-[15px] sm:text-base text-m3-on-surface truncate">{title}</h3>
        <div className="flex items-center gap-2 text-[11px] text-m3-on-surface-variant font-sans flex-wrap">
          {chipLabel && (
            <span
              className={cn(
                "inline-flex items-center gap-1 h-5 px-2 rounded-full bg-m3-primary text-m3-on-primary font-medium tabular-nums",
                chipAccent && "font-semibold"
              )}
            >
              <BookOpen className="w-3 h-3" />
              {chipLabel}
            </span>
          )}
          <span className="font-medium">{metaPrimary}</span>
          {metaSecondary && (
            <>
              <span className="text-m3-outline">•</span>
              <span>{metaSecondary}</span>
            </>
          )}
          {metaTertiary && (
            <>
              <span className="text-m3-outline hidden sm:inline">•</span>
              <span className="truncate max-w-[160px] hidden sm:inline text-m3-outline">{metaTertiary}</span>
            </>
          )}
        </div>
      </div>
    </>
  );

  return (
    <article style={{ contentVisibility: "auto", containIntrinsicSize: "auto 76px" }} className="w-full rounded-[20px]">
      {actions ? (
        <div className="m3-card-interactive m3-state flex items-center gap-3 sm:gap-4 p-2 sm:p-2.5 rounded-[20px] bg-m3-surface-container-low text-m3-on-surface group [@media(hover:hover)]:hover:-translate-y-0.5 active:scale-[0.99]">
          <Link href={href} prefetch={false} className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1 m3-focus-ring rounded-[16px]">
            {rowContent}
          </Link>
          <div className="flex items-center gap-1 shrink-0 pr-1">
            {actions}
            <Link
              href={href}
              prefetch={false}
              aria-label={chevronAriaLabel ?? `Open ${title}`}
              className="hidden sm:grid w-9 h-9 rounded-full place-items-center text-m3-outline [@media(hover:hover)]:group-hover:text-m3-on-surface"
            >
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <Link
          href={href}
          prefetch={false}
          className="m3-card-interactive m3-state m3-focus-ring flex items-center gap-3 sm:gap-4 p-2 sm:p-2.5 rounded-[20px] bg-m3-surface-container-low text-m3-on-surface group [@media(hover:hover)]:hover:-translate-y-0.5 active:scale-[0.98] active:rounded-[28px] cursor-pointer"
        >
          {rowContent}
          <div className="shrink-0 text-m3-outline [@media(hover:hover)]:group-hover:text-m3-on-surface [@media(hover:hover)]:group-hover:translate-x-0.5 transition-[color,transform] duration-200 pr-1">
            <ChevronRight className="w-4 h-4" />
          </div>
        </Link>
      )}
    </article>
  );
}
