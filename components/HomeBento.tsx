"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, BookOpen, Database, Flame, Layers, Library, Palette, PartyPopper, Sparkles } from "lucide-react";
import {
  BentoContinueCard,
  BentoEmptyCtaCard,
  BentoHeroShell,
  BentoPickChip,
  QuickAction,
  StatTile,
  WeekDots,
} from "@/components/ui/BentoPrimitives";
import { UserMenu } from "@/components/UserMenu";
import { computeLibrarySnapshot, getLocalProfile, type LibrarySnapshot } from "@/lib/localLibrary";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

export interface DailyPick {
  title: string;
  href: string;
  cover?: string;
}

function contextLine(snap: LibrarySnapshot, hour: number | null): string {
  const late = hour !== null && hour < 5;
  if (snap.chaptersRead === 0) return late ? "Quiet hours are the best for a new story." : "Find something good to read today.";
  if (snap.streak > 1 && snap.readToday) return `${snap.streak} days in a row. Lovely rhythm.`;
  if (snap.streak > 0 && !snap.readToday) return `One chapter today keeps your ${snap.streak}-day streak alive.`;
  if (late) return "It's late. One more chapter?";
  return `${snap.chaptersRead.toLocaleString()} chapters so far. Pick up where you left off.`;
}

const CH_MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 365];

function MilestoneToast({ snap }: { snap: LibrarySnapshot | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const checked = useRef(false);
  useEffect(() => {
    if (!snap || checked.current) return;
    checked.current = true;
    let seen: { ch?: number; st?: number } = {};
    try {
      seen = JSON.parse(localStorage.getItem("nr_milestones") || "{}") || {};
    } catch {
      /* ignore */
    }
    const ch = [...CH_MILESTONES].reverse().find((m) => snap.chaptersRead >= m) ?? 0;
    const st = [...STREAK_MILESTONES].reverse().find((m) => snap.streak >= m) ?? 0;
    let text: string | null = null;
    if (st > (seen.st ?? 0)) text = `${st}-day reading streak!`;
    else if (ch > (seen.ch ?? 0)) text = `${ch.toLocaleString()} chapters read!`;
    try {
      localStorage.setItem(
        "nr_milestones",
        JSON.stringify({ ch: Math.max(ch, seen.ch ?? 0), st: Math.max(st, seen.st ?? 0) })
      );
    } catch {
      /* ignore */
    }
    if (text) setPending(text);
  }, [snap]);
  useEffect(() => {
    if (!pending) return;
    const show = window.setTimeout(() => setMsg(pending), 1400);
    const hide = window.setTimeout(() => setMsg(null), 1400 + 5200);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [pending]);
  if (!msg) return null;
  return createPortal(
    <div role="status" aria-live="polite">
      <button type="button" onClick={() => setMsg(null)} aria-label={`${msg} Dismiss`} className="m3-milestone m3-focus-ring">
        <PartyPopper className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>{msg}</span>
      </button>
    </div>,
    document.body
  );
}

function useLocalSnapshot(): LibrarySnapshot | null {
  const [snap, setSnap] = useState<LibrarySnapshot | null>(null);
  useEffect(() => {
    const load = () => setSnap(computeLibrarySnapshot());
    load();
    window.addEventListener("storage", load);
    window.addEventListener("nr-history-updated", load);
    window.addEventListener("nr-bookmarks-updated", load);
    return () => {
      window.removeEventListener("storage", load);
      window.removeEventListener("nr-history-updated", load);
      window.removeEventListener("nr-bookmarks-updated", load);
    };
  }, []);
  return snap;
}

export function HomeBento({
  onSurprise,
  onOpenThemes,
  dailyPick,
  fallbackLatest,
  fallbackAlso,
  novelCount,
  bookCount,
}: {
  onSurprise: () => void;
  onOpenThemes: () => void;
  dailyPick?: DailyPick | null;
  fallbackLatest?: { title: string; subtitle: string; href: string; seriesHref: string; cover: string; chapterIndex: number; scrollPct: number } | null;
  fallbackAlso?: Array<{ id: string; title: string; href: string; cover: string; chapterIndex: number }>;
  novelCount: number;
  bookCount: number;
}) {
  const snap = useLocalSnapshot();
  const [now, setNow] = useState<Date | null>(null);
  const [dashOpen, setDashOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Reader");

  useEffect(() => {
    setNow(new Date());
    setDisplayName(getLocalProfile().displayName || "Reader");
    const onProfile = () => setDisplayName(getLocalProfile().displayName || "Reader");
    window.addEventListener("nr-profile-updated", onProfile);
    try {
      setDashOpen(localStorage.getItem("nr_dash_open") === "1");
    } catch {
      /* ignore */
    }
    return () => window.removeEventListener("nr-profile-updated", onProfile);
  }, []);

  const toggleDash = () => {
    const next = !dashOpen;
    setDashOpen(next);
    try {
      localStorage.setItem("nr_dash_open", next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const latest = snap?.recent[0] || fallbackLatest || null;
  const finishedLatest = latest ? (latest.scrollPct || 0) >= 97 : false;
  const more = snap && snap.recent.length > 1 ? snap.recent.slice(1) : fallbackAlso || [];

  const stats = (
    <div className="grid grid-cols-3 gap-2 md:mt-3" role="list" aria-label="Your reading stats">
      <StatTile i={0} icon={<Library />} value={snap?.seriesStarted ?? 0} label="Series read" tone="bg-m3-secondary-container text-m3-on-secondary-container" />
      <StatTile
        i={1}
        icon={<BookOpen />}
        value={snap?.chaptersRead ?? 0}
        label={snap && snap.chaptersRead === 1 ? "Chapter read" : "Chapters read"}
        tone="bg-m3-tertiary-container text-m3-on-tertiary-container"
        footer={snap && snap.streak === 0 && snap.week.some(Boolean) ? <WeekDots week={snap.week} /> : undefined}
      />
      {snap && snap.streak > 0 ? (
        <StatTile
          i={2}
          icon={<Flame className={cn(snap.readToday && "text-m3-primary m3-flame-live")} />}
          value={snap.streak}
          label="Day streak"
          hint={snap.readToday ? undefined : "Read today to keep it"}
          tone="bg-m3-primary-container text-m3-on-primary-container"
          footer={<WeekDots week={snap.week} />}
        />
      ) : (
        <StatTile i={2} icon={<Bookmark />} value={snap?.bookmarks.length ?? 0} label="Bookmarks" tone="bg-m3-surface-container-high text-m3-on-surface" />
      )}
    </div>
  );

  const actions = (
    <>
      <QuickAction i={1} href="#catalog" icon={<Database />} label="Database" hint={`${novelCount.toLocaleString()} LNs · ${bookCount.toLocaleString()} books`} tone="bg-m3-primary-container text-m3-on-primary-container" />
      <QuickAction i={2} href="/stats" icon={<Library />} label="Stats" hint="Catalog reading stats" tone="bg-m3-tertiary-container text-m3-on-tertiary-container" />
      <QuickAction i={3} onClick={onSurprise} icon={<Sparkles />} label="Surprise" hint="Pick a random title" tone="bg-m3-secondary-container text-m3-on-secondary-container" />
      <QuickAction i={4} onClick={onOpenThemes} icon={<Palette />} label="Themes" hint="Change M3 palette" tone="bg-m3-surface-container-highest text-m3-on-surface-variant" />
    </>
  );

  return (
    <BentoHeroShell
      sectionAriaLabel="Home"
      menuSlot={<UserMenu onOpenThemes={onOpenThemes} profileMode="database" />}
      now={now}
      pickChip={
        dailyPick ? (
          <BentoPickChip
            href={dailyPick.href}
            label="Today's pick"
            title={dailyPick.title}
            ariaLabel={`Today's pick: ${dailyPick.title}`}
            cover={dailyPick.cover}
            referrerPolicy="no-referrer"
          />
        ) : null
      }
      displayName={displayName}
      contextText={snap ? contextLine(snap, now ? now.getHours() : null) : null}
      stats={stats}
      dashPanelId="home-dash-panel"
      dashOpen={dashOpen}
      dashSummary={
        snap && snap.chaptersRead > 0
          ? `${snap.chaptersRead.toLocaleString()} ${snap.chaptersRead === 1 ? "chapter" : "chapters"}${snap.streak > 0 ? ` · ${snap.streak}-day streak` : ""}`
          : "Stats & shortcuts"
      }
      onToggleDash={toggleDash}
      actions={actions}
      overlay={<MilestoneToast snap={snap} />}
      heroCard={
        latest ? (
          <BentoContinueCard
            data={{
              href: latest.href,
              ariaLabel: `Continue ${latest.title}`,
              cover: latest.cover,
              fallbackCover: PLACEHOLDER_COVER,
              referrerPolicy: "no-referrer",
              onCoverError: recoverCoverImage,
              eyebrow: snap?.recent[0] ? "Continue reading" : "Featured series",
              badgeText: finishedLatest
                ? `Ch ${latest.chapterIndex} done · next up`
                : `Ch ${latest.chapterIndex} · ${Math.round(latest.scrollPct || 0)}%`,
              title: latest.title,
              subtitle: latest.subtitle,
              progressPct: latest.scrollPct || 0,
              primaryCtaLabel: snap?.recent[0] ? `Resume chapter ${latest.chapterIndex}` : "Start reading",
              secondaryCta: { href: latest.seriesHref, label: "Volumes", icon: <Layers className="w-4 h-4" /> },
              alsoReading: more.map((h) => ({
                id: h.id,
                href: h.href,
                title: h.title,
                chapterLabel: `Ch ${h.chapterIndex}`,
                cover: h.cover,
              })),
            }}
          />
        ) : (
          <BentoEmptyCtaCard
            icon={<Sparkles className="w-6 h-6" />}
            title="Start your first story"
            subtitle="Tap and we'll pick one for you"
            onClick={onSurprise}
          />
        )
      }
    />
  );
}
