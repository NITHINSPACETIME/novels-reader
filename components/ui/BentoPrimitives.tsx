"use client";

import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Home,
  Moon,
  Play,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { CountUp, M3Shape, TileDeco } from "@/components/ui/expressive";
import { WavyProgress } from "@/components/ui/WavyProgress";
import { cn } from "@/lib/utils";

export function greeting(h: number): string {
  if (h < 5) return "Late night reading";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function DayChip({ now }: { now: Date | null }) {
  if (!now) return <span className="block h-8" aria-hidden="true" />;
  const h = now.getHours();
  const Icon = h < 5 || h >= 20 ? Moon : h < 12 ? Sunrise : h < 17 ? Sun : Sunset;
  const label = now.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  return (
    <span className="m3-daychip m3-tab-in shrink-0 whitespace-nowrap">
      <M3Shape shape="sunny8" spin className="w-6 h-6 bg-m3-tertiary-container text-m3-on-tertiary-container">
        <Icon className="w-3.5 h-3.5" strokeWidth={2.5} />
      </M3Shape>
      {label}
    </span>
  );
}

export function WeekDots({ week }: { week: boolean[] }) {
  if (week.length !== 7) return null;
  return (
    <span className="mt-2 pt-0.5 flex items-end gap-1" title="Last 7 days reading activity" aria-hidden="true">
      {week.map((on, i) => (
        <span
          key={i}
          style={{ "--i": i } as React.CSSProperties}
          className={cn(
            "m3-weekdot flex-1 max-w-[16px] rounded-full transition-colors",
            i === 6 ? "h-2.5" : "h-1.5",
            on ? "bg-current" : "bg-current/20"
          )}
        />
      ))}
    </span>
  );
}

export function BentoPickChip({
  href,
  label,
  title,
  ariaLabel,
  cover,
  referrerPolicy,
}: {
  href: string;
  label: string;
  title: string;
  ariaLabel: string;
  cover?: string | null;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
}) {
  return (
    <Link
      prefetch={false}
      href={href}
      className="m3-pickchip m3-tab-in m3-touch-target m3-focus-ring group min-w-0"
      aria-label={ariaLabel}
    >
      <M3Shape
        shape="cookie9"
        morphTo="circle"
        className="m3-shape-press-only w-6 h-6 shrink-0 bg-m3-primary-container text-m3-on-primary-container"
      >
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy={referrerPolicy}
            className="w-full h-full object-cover"
          />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
      </M3Shape>
      <span className="shrink-0 opacity-80">{label}</span>
      <span className="truncate font-medium text-m3-on-surface">{title}</span>
      <ChevronRight className="w-4 h-4 shrink-0 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-0.5" />
    </Link>
  );
}

export interface BentoContinueData {
  href: string;
  ariaLabel: string;
  cover?: string | null;
  fallbackCover?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  onCoverError?: (img: HTMLImageElement) => void;
  eyebrow: string;
  badgeText: string;
  title: string;
  subtitle: string;
  progressPct: number;
  primaryCtaLabel: string;
  secondaryCta: { href: string; label: string; icon: React.ReactNode };
  alsoReading: Array<{
    id: string;
    href: string;
    title: string;
    chapterLabel: string;
    cover?: string | null;
  }>;
}

export function BentoContinueCard({ data }: { data: BentoContinueData }) {
  const coverSrc = data.cover || data.fallbackCover || "";
  const hasImg = Boolean(coverSrc);

  return (
    <div
      style={{ "--i": 1 } as React.CSSProperties}
      className="m3-tile m3-tile-in m3-tile-primary m3-tile-glow m3-tile-edge ring-1 ring-m3-outline-variant/25 !p-0 overflow-hidden md:!grid md:grid-cols-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)_auto] md:gap-x-4 lg:gap-x-7 md:!p-5 lg:!p-6"
    >
      <TileDeco shape="clover4" className="-right-12 -bottom-14 w-40 h-40 md:-right-10 md:-bottom-12 md:w-48 md:h-48 lg:w-56 lg:h-56 md:opacity-[0.07]" />
      {hasImg && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={coverSrc}
          alt=""
          aria-hidden="true"
          loading={data.referrerPolicy ? "lazy" : undefined}
          decoding={data.referrerPolicy ? "async" : undefined}
          referrerPolicy={data.referrerPolicy}
          onError={(e) => {
            if (data.onCoverError) data.onCoverError(e.currentTarget);
            else e.currentTarget.style.display = "none";
          }}
          className="m3-continue-backdrop hidden md:block"
        />
      )}
      <Link
        prefetch={false}
        href={data.href}
        tabIndex={-1}
        aria-hidden="true"
        className="hidden md:block relative z-[1] row-span-2 self-center group/cover m3-focus-ring rounded-[18px] lg:rounded-[24px]"
      >
        {hasImg ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc}
            alt=""
            loading={data.referrerPolicy ? "lazy" : undefined}
            decoding={data.referrerPolicy ? "async" : undefined}
            referrerPolicy={data.referrerPolicy}
            onError={data.onCoverError ? (e) => data.onCoverError!(e.currentTarget) : undefined}
            className="w-[104px] lg:w-[176px] xl:w-[188px] aspect-[2/3] rounded-[18px] lg:rounded-[24px] object-cover shadow-m3-3 ring-1 ring-m3-outline-variant/25 bg-m3-surface-container transition-[transform,box-shadow,border-radius] duration-500 ease-m3-bouncy [@media(hover:hover)]:group-hover/cover:scale-[1.03] [@media(hover:hover)]:group-hover/cover:-translate-y-0.5 group-active/cover:scale-[0.97]"
          />
        ) : (
          <div className="w-[104px] lg:w-[176px] xl:w-[188px] aspect-[2/3] rounded-[18px] lg:rounded-[24px] bg-m3-surface-container grid place-items-center shadow-m3-3 ring-1 ring-m3-outline-variant/25">
            <BookOpen className="w-10 h-10 opacity-45" />
          </div>
        )}
      </Link>

