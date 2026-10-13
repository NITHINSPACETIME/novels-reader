"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Download,
  Flame,
  FolderOpen,
  Library,
  Palette,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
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
import { formatReadingDuration, type LocalReaderStats, type StoredLocalBook } from "@/lib/localShelfDb";
import type { LocalReaderProfile } from "@/lib/localProfileStore";
import { cn } from "@/lib/utils";

function contextLine(stats: LocalReaderStats | null, profile: LocalReaderProfile, hour: number | null): string {
  const late = hour !== null && hour < 5;
  if (!stats || stats.totalBooks === 0) {
    return late ? "Quiet hours are the best for a new book." : "Import an EPUB, PDF, TXT, or MD file to start reading offline.";
  }
  if (stats.streak > 1 && stats.readToday) return `${stats.streak} days in a row. Lovely rhythm.`;
  if (stats.streak > 0 && !stats.readToday) return `Read today to keep your ${stats.streak}-day streak alive.`;
  if (stats.totalSecondsRead > 0) {
    return `${formatReadingDuration(stats.totalSecondsRead)} read across ${stats.totalBooks} local ${stats.totalBooks === 1 ? "title" : "titles"} · ${profile.dailyGoalMinutes}m daily goal.`;
  }
  if (late) return "It's late. One more chapter?";
  return `${stats.totalBooks} local ${stats.totalBooks === 1 ? "title" : "titles"} stored offline in your browser.`;
}

export function LocalHomeBento({
  books,
  stats,
  profile,
  storageLabel,
  importing,
  importProgress,
  onImportFiles,
  onImportFolder,
  onOpenThemes,
  onSurprise,
}: {
  books: StoredLocalBook[];
  stats: LocalReaderStats | null;
  profile: LocalReaderProfile;
  storageLabel: string | null;
  importing: boolean;
  importProgress: string | null;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onOpenThemes: () => void;
  onSurprise: () => void;
}) {
  const [now, setNow] = useState<Date | null>(null);
  const [dashOpen, setDashOpen] = useState(false);

  useEffect(() => {
    setNow(new Date());
    try {
      setDashOpen(localStorage.getItem("nr_local_dash_open") === "1");
    } catch {
      /* ignore */
    }
  }, []);

  const toggleDash = () => {
    const next = !dashOpen;
    setDashOpen(next);
    try {
      localStorage.setItem("nr_local_dash_open", next ? "1" : "0");
    } catch {
      /* ignore */
    }
  };

  const latest = books[0] ?? null;
  const more = books.slice(1, 4);
  const finishedLatest = latest ? (latest.lastScrollPct || 0) >= 97 : false;

  const shelfPick = (() => {
    if (!now || books.length < 2) return null;
    const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
    let h = 2166136261;
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619) >>> 0;
    return books[1 + (h % (books.length - 1))] || null;
  })();

  const weekBool = stats?.week?.map((d) => d.active) ?? [];
  const dailyGoalPct = stats
    ? Math.min(100, Math.round((stats.todaySecondsRead / Math.max(60, profile.dailyGoalMinutes * 60)) * 100))
    : 0;

  const statsGrid = (
    <div className="grid grid-cols-3 gap-2 md:mt-3" role="list" aria-label="Your local reading stats">
      <StatTile
        i={0}
        icon={<Library />}
        value={stats?.totalBooks ?? books.length}
        label="Local titles"
        hint={storageLabel || "Local titles"}
        href="/library/profile?tab=shelf"
        tone="bg-m3-secondary-container text-m3-on-secondary-container"
      />
      <StatTile
        i={1}
        icon={<BookOpen />}
        value={stats?.totalChaptersCompleted ?? 0}
        valueText={stats && stats.totalSecondsRead > 0 ? formatReadingDuration(stats.totalSecondsRead) : undefined}
        label={stats && stats.totalSecondsRead > 0 ? "Read time" : "Chapters done"}
        hint={stats && stats.totalSecondsRead > 0 ? `${dailyGoalPct}% of daily goal` : "Chapters done"}
        href="/library/profile"
        tone="bg-m3-tertiary-container text-m3-on-tertiary-container"
        footer={stats && stats.streak === 0 && weekBool.some(Boolean) ? <WeekDots week={weekBool} /> : undefined}
      />
      {stats && stats.streak > 0 ? (
        <StatTile
          i={2}
          icon={<Flame className={cn(stats.readToday && "text-m3-primary m3-flame-live")} />}
          value={stats.streak}
          label="Day streak"
          hint={stats.readToday ? "Day streak" : "Read today to keep it"}
          href="/library/profile"
          tone="bg-m3-primary-container text-m3-on-primary-container"
          footer={<WeekDots week={weekBool} />}
        />
      ) : (
        <StatTile
          i={2}
          icon={<Bookmark />}
          value={stats?.totalBookmarks ?? 0}
          label="Bookmarks"
          href="/library/profile?tab=bookmarks"
          tone="bg-m3-surface-container-high text-m3-on-surface"
        />
      )}
    </div>
  );

  const actions = (
    <>
      <QuickAction
        i={1}
        featured
        disabled={importing}
        onClick={onImportFiles}
        icon={<Plus />}
        label={importing ? (importProgress || "Importing…") : "Import"}
        hint="Import .epub, .pdf, .txt, .md files"
        tone="bg-m3-on-tertiary/15 text-m3-on-tertiary"
      />
      <QuickAction i={2} disabled={importing} onClick={onImportFolder} icon={<FolderOpen />} label="Folder" hint="Import a whole folder recursively" tone="bg-m3-primary-container text-m3-on-primary-container" />
      <QuickAction i={3} href="/epub" icon={<BookOpen />} label="Reader" hint="Open local book reader" tone="bg-m3-secondary-container text-m3-on-secondary-container" />
      <QuickAction i={4} href="/library/profile" icon={<BarChart3 />} label="Stats" hint="Local profile, streaks & heatmap" tone="bg-m3-tertiary-container text-m3-on-tertiary-container" />
      <QuickAction i={5} href="/library/profile?tab=backup" icon={<Download />} label="Backup" hint="Export or restore local JSON backup" tone="bg-m3-surface-container-highest text-m3-on-surface-variant" />
      <QuickAction i={6} onClick={onOpenThemes} icon={<Palette />} label="Themes" hint="Change M3 expressive theme" tone="bg-m3-surface-container-highest text-m3-on-surface-variant" />
      {books.length > 1 && (
        <QuickAction i={7} onClick={onSurprise} icon={<Sparkles />} label="Surprise" hint="Pick a random book from your shelf" tone="bg-m3-secondary-container text-m3-on-secondary-container" />
      )}
    </>
  );

  return (
    <BentoHeroShell
      sectionAriaLabel="My Library home"
      badge="Local"
      headerActions={
        <button
          type="button"
          disabled={importing}
          onClick={onImportFiles}
          aria-label="Import books"
          className="m3-state m3-focus-ring m3-touch-target inline-flex items-center gap-1.5 h-9 px-3 rounded-full active:rounded-[14px] bg-m3-tertiary text-m3-on-tertiary ring-1 ring-white/20 shadow-[0_4px_16px_-4px_color-mix(in_oklab,var(--m3-tertiary)_55%,transparent)] text-xs font-semibold whitespace-nowrap transition-[border-radius,filter] duration-200 cursor-pointer disabled:opacity-60"
        >
          <Upload className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">{importing ? (importProgress || "Adding…") : "Import"}</span>
        </button>
      }
      menuSlot={<UserMenu profileMode="local" onOpenThemes={onOpenThemes} />}
      now={now}
      pickChip={
        shelfPick ? (
          <BentoPickChip
            href={`/epub?book=${encodeURIComponent(shelfPick.id)}`}
            label="On your shelf"
            title={shelfPick.title}
            ariaLabel={`Today's pick: ${shelfPick.title}`}
            cover={shelfPick.coverDataUrl}
          />
        ) : null
      }
      displayName={profile.displayName || "Local Reader"}
      contextText={contextLine(stats, profile, now ? now.getHours() : null)}
      stats={statsGrid}
      dashPanelId="local-dash-panel"
      dashOpen={dashOpen}
      dashSummary={
        stats && stats.totalBooks > 0
          ? `${stats.totalBooks} ${stats.totalBooks === 1 ? "book" : "books"}${stats.streak > 0 ? ` · ${stats.streak}-day streak` : stats.totalSecondsRead > 0 ? ` · ${formatReadingDuration(stats.totalSecondsRead)}` : ""}`
          : "Stats & shortcuts"
      }
      onToggleDash={toggleDash}
      actions={actions}
      heroCard={
        latest ? (
          <BentoContinueCard
            data={{
              href: `/epub?book=${encodeURIComponent(latest.id)}`,
              ariaLabel: `Continue ${latest.title}, chapter ${latest.lastChapter || 1}`,
              cover: latest.coverDataUrl,
              eyebrow: "Continue reading",
              badgeText: finishedLatest
                ? `Ch ${latest.lastChapter || 1}/${latest.chapters.length} done`
                : `Ch ${latest.lastChapter || 1}/${latest.chapters.length} · ${Math.round(latest.lastScrollPct || 0)}%`,
              title: latest.title,
              subtitle: `${latest.author} · ${(latest.format || "epub").toUpperCase()}${latest.readingSeconds ? ` · ${formatReadingDuration(latest.readingSeconds)} read` : ""}`,
              progressPct: latest.lastScrollPct || 0,
              primaryCtaLabel: finishedLatest
                ? "Open chapter"
                : `${(latest.lastScrollPct || 0) > 0 ? "Resume" : "Start"} chapter ${latest.lastChapter || 1}`,
              secondaryCta: { href: "/library/profile", label: "Stats", icon: <BarChart3 className="w-4 h-4" /> },
              alsoReading: more.map((b) => ({
                id: b.id,
                href: `/epub?book=${encodeURIComponent(b.id)}`,
                title: b.title,
                chapterLabel: `Ch ${b.lastChapter || 1}`,
                cover: b.coverDataUrl,
              })),
            }}
          />
        ) : (
          <BentoEmptyCtaCard
            icon={<Upload className="w-6 h-6 md:w-8 md:h-8" />}
            title={importing ? (importProgress || "Importing books…") : "Import your first book"}
            subtitle="Drop or pick .epub, .pdf, .txt, or .md files. 100% offline in IndexedDB — never uploaded."
            disabled={importing}
            onClick={onImportFiles}
          />
        )
      }
    />
  );
}
