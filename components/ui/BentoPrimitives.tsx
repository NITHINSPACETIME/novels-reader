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
