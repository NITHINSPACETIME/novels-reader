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
import { cn, withBasePath } from "@/lib/utils";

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

      <div className="relative z-[1] md:self-center md:flex md:flex-col md:gap-3">
        <Link
          prefetch={false}
          href={data.href}
          aria-label={data.ariaLabel}
          className="group relative m3-state m3-focus-ring flex items-center gap-3.5 p-3.5 pr-4 md:p-2 md:-m-2 md:rounded-[20px]"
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
              className="w-14 h-[78px] rounded-[14px] object-cover shrink-0 shadow-m3-2 bg-m3-surface-container md:hidden"
            />
          ) : (
            <div className="w-14 h-[78px] rounded-[14px] bg-m3-surface-container shrink-0 shadow-m3-2 grid place-items-center md:hidden">
              <BookOpen className="w-6 h-6 opacity-50" />
            </div>
          )}
          <span className="min-w-0 flex-1 flex flex-col gap-1 md:gap-2">
            <span className="flex items-center justify-between gap-2">
              <span className="text-xs md:text-sm font-medium opacity-80">{data.eyebrow}</span>
              <span className="hidden md:inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-m3-on-primary-container/12 text-xs font-medium tabular-nums shrink-0">
                {data.badgeText}
              </span>
            </span>
            <span className="text-base md:text-xl lg:text-[1.75rem] leading-tight md:leading-[1.18] font-medium line-clamp-1 md:line-clamp-2">
              {data.title}
            </span>
            <span className="text-xs md:text-sm opacity-80 truncate">{data.subtitle}</span>
            <WavyProgress
              value={Math.max(4, Math.round(data.progressPct || 0))}
              label="Chapter progress"
              className="mt-0.5 md:mt-1 md:max-w-[28rem] [--wavy-h:10px] [--wavy-track:color-mix(in_oklab,var(--m3-on-primary-container)_18%,transparent)]"
            />
          </span>
          <span className="shrink-0 md:hidden">
            <M3Shape shape="cookie9" morphTo="circle" className="m3-shape-press-only w-14 h-14 bg-m3-primary text-m3-on-primary">
              <Play className="w-6 h-6 fill-current ml-0.5" />
            </M3Shape>
          </span>
        </Link>

        <div className="hidden md:flex items-center gap-2.5 flex-wrap">
          <Link
            prefetch={false}
            href={data.href}
            className="m3-btn m3-btn-sm lg:[--_h:56px] lg:[--_px:24px] lg:text-base m3-btn-filled m3-state m3-focus-ring whitespace-nowrap shadow-m3-1 [@media(hover:hover)]:hover:shadow-m3-2"
          >
            <Play className="w-4 h-4 lg:w-5 lg:h-5 fill-current" />
            {data.primaryCtaLabel}
          </Link>
          <Link
            prefetch={false}
            href={data.secondaryCta.href}
            className="m3-btn m3-btn-sm lg:[--_h:56px] lg:[--_px:24px] lg:text-base m3-state m3-focus-ring whitespace-nowrap bg-m3-on-primary-container/12 text-m3-on-primary-container ring-1 ring-m3-outline-variant/25 [@media(hover:hover)]:hover:bg-m3-on-primary-container/18"
          >
            {data.secondaryCta.icon}
            <span>{data.secondaryCta.label}</span>
          </Link>
        </div>
      </div>

      {data.alsoReading.length > 0 && (
        <div className="relative z-[1] flex items-center gap-2 overflow-x-auto no-scrollbar px-3.5 max-md:pr-10 pb-3.5 -mt-0.5 md:mt-3 md:px-0 md:pb-0 md:col-start-2 snap-x max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.5rem),transparent_100%)]">
          <span className="hidden md:inline snap-start shrink-0 text-xs font-medium opacity-75 mr-1">Also reading</span>
          {data.alsoReading.map((item) => {
            const itemCover = item.cover || data.fallbackCover || "";
            return (
              <Link
                key={item.id}
                prefetch={false}
                href={item.href}
                className="group snap-start shrink-0 flex items-center gap-2 h-11 pl-1 pr-3 rounded-full bg-m3-surface-container-lowest/30 ring-1 ring-m3-outline-variant/25 m3-state m3-focus-ring max-w-[13.25rem] sm:max-w-[15.5rem]"
              >
                <M3Shape shape="cookie12" morphTo="circle" className="m3-shape-press-only w-9 h-9 shrink-0 bg-m3-surface-container">
                  {itemCover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={itemCover}
                      alt=""
                      loading={data.referrerPolicy ? "lazy" : undefined}
                      decoding={data.referrerPolicy ? "async" : undefined}
                      referrerPolicy={data.referrerPolicy}
                      onError={data.onCoverError ? (e) => data.onCoverError!(e.currentTarget) : undefined}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BookOpen className="w-4 h-4 opacity-60" />
                  )}
                </M3Shape>
                <span className="text-xs font-medium truncate">{item.title}</span>
                <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-full bg-m3-on-primary-container/12 shrink-0 tabular-nums">
                  {item.chapterLabel}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function BentoHeroShell({
  sectionAriaLabel,
  badge,
  headerActions,
  menuSlot,
  now,
  pickChip,
  displayName,
  contextText,
  stats,
  heroCard,
  dashPanelId,
  dashOpen,
  dashSummary,
  onToggleDash,
  actions,
  overlay,
}: {
  sectionAriaLabel: string;
  badge?: string;
  headerActions?: React.ReactNode;
  menuSlot: React.ReactNode;
  now: Date | null;
  pickChip?: React.ReactNode;
  displayName: string;
  contextText?: string | null;
  stats: React.ReactNode;
  heroCard: React.ReactNode;
  dashPanelId: string;
  dashOpen: boolean;
  dashSummary: string;
  onToggleDash: () => void;
  actions: React.ReactNode;
  overlay?: React.ReactNode;
}) {
  const greetingReady = now !== null;
  const hello = now === null ? "Welcome back" : greeting(now.getHours());

  const greetingHeading = (sizeCls: string) => (
    <p
      className={cn(
        "m3-display font-m3-brand tracking-[-0.025em] text-m3-on-surface select-none transition-opacity duration-300 ease-out",
        sizeCls,
        greetingReady ? "opacity-100" : "opacity-0"
      )}
      suppressHydrationWarning
    >
      {hello},
      <br />
      <span className="text-m3-primary break-words m3-name-shimmer">{displayName}</span>
    </p>
  );

  return (
    <section
      aria-label={sectionAriaLabel}
      className="relative z-10 w-full max-w-7xl xl:max-w-[1450px] 2xl:max-w-[1650px] mx-auto px-3 sm:px-6 pt-[max(0.5rem,env(safe-area-inset-top,0px))] sm:pt-4 lg:pt-6 mb-3 sm:mb-4 lg:mb-5 font-m3-brand"
    >
      {overlay}

      <header className="pt-1 md:pt-0 md:mb-3">
        <div className="flex items-center justify-between gap-2 sm:gap-3 h-12 md:px-1">
          <span className="inline-flex items-center gap-2.5 min-w-0 py-1.5 pl-1.5 pr-3 rounded-full bg-m3-surface-container/65 ring-1 ring-m3-outline-variant/25">
            <button
              type="button"
              aria-label="Novels Reader"
              className="m3-logo-egg m3-touch-target shrink-0 rounded-full m3-focus-ring cursor-pointer"
              onClick={(e) => {
                const el = e.currentTarget;
                el.removeAttribute("data-spin");
                void el.offsetWidth;
                el.setAttribute("data-spin", "");
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={withBasePath("/icon-192.png")} alt="" width={32} height={32} className="w-7 h-7 sm:w-8 sm:h-8 rounded-full" />
            </button>
            <h1 className="text-sm sm:text-base font-medium text-m3-on-surface truncate">Novels Reader</h1>
            {badge && (
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full bg-m3-primary-container/80 text-m3-on-primary-container text-[10px] font-semibold">
                {badge}
              </span>
            )}
          </span>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              href="/"
              prefetch={false}
              aria-label="Switch workspace"
              className="m3-state m3-focus-ring m3-touch-target inline-flex items-center gap-1.5 h-9 px-3 rounded-full active:rounded-[14px] bg-m3-surface-container text-m3-on-surface ring-1 ring-m3-outline-variant/25 text-xs font-semibold whitespace-nowrap transition-[border-radius,background-color] duration-200 [@media(hover:hover)]:hover:bg-m3-surface-container-high"
            >
              <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden min-[380px]:inline">Home</span>
            </Link>
            {headerActions}
            {menuSlot}
          </div>
        </div>

        <div style={{ "--i": 0 } as React.CSSProperties} className="m3-tile-in mt-4 mb-3 px-1 md:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <DayChip now={now} />
            {pickChip}
          </div>
          {greetingHeading("mt-3 text-[2.375rem] leading-[1.08]")}
          <span className="m3-squiggle w-24 text-m3-primary mt-3" aria-hidden="true" />
        </div>
      </header>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-4 md:items-stretch">
        <div style={{ "--i": 0 } as React.CSSProperties} className="m3-tile-in relative hidden md:flex flex-col justify-center gap-2 px-2 py-3">
          <div className="mb-1 flex items-center gap-2 min-w-0">
            <DayChip now={now} />
            {pickChip}
          </div>
          {greetingHeading("text-5xl lg:text-[3.5rem] xl:text-6xl leading-[1.06]")}
          <span className="m3-squiggle w-24 text-m3-primary mt-2" aria-hidden="true" />
          {contextText && <p className="m3-tab-in text-sm lg:text-base text-m3-on-surface-variant mt-1">{contextText}</p>}
          {stats}
        </div>
        {heroCard}
      </div>

      {/* Phones: collapsible reading dashboard */}
      <div className="md:hidden mt-3">
        <button
          type="button"
          onClick={onToggleDash}
          aria-expanded={dashOpen}
          aria-controls={dashPanelId}
          className="m3-state m3-focus-ring w-full flex items-center gap-3 h-12 pl-4 pr-3 rounded-full bg-m3-surface-container ring-1 ring-m3-outline-variant/25 text-m3-on-surface text-left cursor-pointer"
        >
          <span className="text-sm font-medium">Your reading</span>
          <span className="flex-1 min-w-0 truncate text-xs text-m3-on-surface-variant tabular-nums">{dashSummary}</span>
          <span className={cn("grid place-items-center w-8 h-8 rounded-full bg-m3-surface-container-highest transition-transform duration-500 ease-m3-bouncy motion-reduce:transition-none", dashOpen && "rotate-180")}>
            <ChevronDown className="w-[18px] h-[18px]" />
          </span>
        </button>
        <div
          id={dashPanelId}
          aria-hidden={!dashOpen || undefined}
          className="grid transition-[grid-template-rows,opacity] duration-500 ease-m3-spatial motion-reduce:transition-none"
          style={{ gridTemplateRows: dashOpen ? "1fr" : "0fr", opacity: dashOpen ? 1 : 0 }}
          inert={!dashOpen}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="pt-2 flex flex-col gap-2">
              {stats}
              <div role="list" aria-label="Quick actions" className="flex gap-2 overflow-x-auto no-scrollbar snap-x">
                {actions}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div role="list" aria-label="Quick actions" className="hidden md:flex md:flex-wrap md:items-center md:justify-center mt-3 lg:mt-4 gap-2 lg:gap-2.5">
        {actions}
      </div>
    </section>
  );
}

export function BentoEmptyCtaCard({
  icon,
  title,
  subtitle,
  disabled,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      style={{ "--i": 1 } as React.CSSProperties}
      className="group m3-tile m3-tile-in m3-tile-primary m3-tile-glow m3-tile-edge ring-1 ring-m3-outline-variant/25 m3-state m3-focus-ring active:rounded-[20px] !flex-row items-center gap-4 !p-5 md:!p-8 text-left transition-[border-radius,box-shadow,transform] duration-300 ease-m3-bouncy-fast motion-reduce:transition-none cursor-pointer disabled:opacity-60"
    >
      <TileDeco shape="burst10" className="-right-10 -bottom-12 w-40 h-40 md:w-52 md:h-52" />
      <M3Shape shape="sunny8" morphTo="cookie12" spin className="m3-shape-press-only w-14 h-14 md:w-20 md:h-20 shrink-0 bg-m3-primary text-m3-on-primary shadow-m3-2">
        {icon}
      </M3Shape>
      <span className="relative z-[1] min-w-0 flex-1 flex flex-col gap-1">
        <span className="text-lg md:text-2xl font-semibold leading-tight">{title}</span>
        <span className="text-xs md:text-sm opacity-80 leading-relaxed">{subtitle}</span>
      </span>
      <ArrowRight className="relative z-[1] w-5 h-5 md:w-6 md:h-6 shrink-0 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-1" />
    </button>
  );
}

export function QuickAction({
  href,
  external,
  onClick,
  icon,
  label,
  hint,
  tone,
  featured,
  disabled,
  i,
}: {
  href?: string;
  external?: boolean;
  onClick?: () => void;
  icon: React.ReactNode;
  label: string;
  hint: string;
  tone: string;
  featured?: boolean;
  disabled?: boolean;
  i: number;
}) {
  const cls = cn(
    "group m3-state m3-focus-ring m3-tile-in snap-start shrink-0 inline-flex items-center gap-2.5 h-11 pl-1.5 pr-4 rounded-full active:rounded-[16px] text-left min-w-0 transition-[border-radius,background-color,box-shadow,filter,transform] duration-300 ease-m3-bouncy-fast motion-reduce:transition-none cursor-pointer disabled:opacity-60",
    featured
      ? "bg-m3-tertiary text-m3-on-tertiary ring-1 ring-white/25 shadow-[0_6px_24px_-4px_color-mix(in_oklab,var(--m3-tertiary)_60%,transparent)] font-semibold [@media(hover:hover)]:hover:-translate-y-0.5 [@media(hover:hover)]:hover:brightness-110"
      : "bg-m3-surface-container text-m3-on-surface ring-1 ring-m3-outline-variant/20 [@media(hover:hover)]:hover:bg-m3-surface-container-high"
  );
  const body = (
    <>
      {featured ? (
        <M3Shape shape="cookie9" morphTo="circle" className={cn("m3-shape-press-only w-8 h-8 shrink-0 [&>svg]:w-4 [&>svg]:h-4", tone)}>
          {icon}
        </M3Shape>
      ) : (
        <span className={cn("grid place-items-center w-8 h-8 shrink-0 rounded-full [&>svg]:w-4 [&>svg]:h-4", tone)}>
          {icon}
        </span>
      )}
      <span className="flex items-center gap-1 min-w-0">
        <span className={cn("text-[13px] leading-none whitespace-nowrap", featured ? "font-semibold tracking-[0.01em]" : "font-medium")}>
          {label}
        </span>
        <span className="sr-only"> — {hint}</span>
      </span>
      {external ? (
        <ArrowUpRight className={cn("w-3.5 h-3.5 shrink-0", featured ? "opacity-95" : "text-m3-on-surface-variant opacity-60")} />
      ) : (
        <ChevronRight className={cn("w-3.5 h-3.5 shrink-0 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-0.5", featured ? "opacity-95" : "text-m3-on-surface-variant opacity-60")} />
      )}
    </>
  );
  const style = { "--i": i } as React.CSSProperties;
  if (onClick) {
    return (
      <button type="button" role="listitem" disabled={disabled} onClick={onClick} title={hint} style={style} className={cls}>
        {body}
      </button>
    );
  }
  if (external) {
    return (
      <a role="listitem" href={href} target="_blank" rel="noopener noreferrer" title={hint} style={style} className={cls}>
        {body}
      </a>
    );
  }
  return (
    <Link role="listitem" prefetch={false} href={href || "/"} title={hint} style={style} className={cls}>
      {body}
    </Link>
  );
}

export function StatTile({
  i,
  icon,
  value,
  valueText,
  label,
  hint,
  tone,
  href,
  footer,
}: {
  i: number;
  icon: React.ReactNode;
  value?: number;
  valueText?: string;
  label: string;
  hint?: string;
  tone: string;
  href?: string;
  footer?: React.ReactNode;
}) {
  const body = (
    <>
      <span className="relative z-[1] flex items-center justify-between gap-1">
        <span className="w-7 h-7 md:w-8 md:h-8 rounded-[10px] grid place-items-center bg-current/12 [&>svg]:w-4 [&>svg]:h-4">
          {icon}
        </span>
        {href && <ChevronRight className="w-4 h-4 opacity-60 transition-transform duration-300 [@media(hover:hover)]:group-hover:translate-x-0.5" />}
      </span>
      <span className="relative z-[1] mt-2 md:mt-2.5 text-[1.375rem] leading-7 md:text-[1.625rem] md:leading-8 lg:text-[2rem] lg:leading-9 font-semibold tracking-tight tabular-nums truncate">
        {valueText !== undefined ? valueText : <CountUp value={value ?? 0} delay={160 + i * 90} />}
      </span>
      <span className="relative z-[1] text-[11px] md:text-xs font-medium opacity-80 leading-tight truncate">{hint || label}</span>
      {footer && <span className="relative z-[1] block">{footer}</span>}
    </>
  );
  const cls = cn(
    "group relative isolate overflow-hidden flex flex-col text-left min-w-0 rounded-[24px] md:rounded-[28px] px-3 py-2.5 md:px-4 md:py-3.5 m3-tile-glow m3-tile-edge ring-1 ring-m3-outline-variant/20",
    tone
  );
  if (href) {
    return (
      <Link
        prefetch={false}
        href={href}
        role="listitem"
        className={cn(cls, "m3-state m3-tile-press m3-focus-ring")}
        aria-label={`${valueText ?? value?.toLocaleString() ?? 0} ${label}. Open`}
      >
        {body}
      </Link>
    );
  }
  return (
    <div role="listitem" className={cls} aria-label={`${valueText ?? value?.toLocaleString() ?? 0} ${label}`}>
      {body}
    </div>
  );
}
