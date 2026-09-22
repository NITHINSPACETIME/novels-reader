"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, BookOpen, Clock, Flame, Library } from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { CountUp, M3Shape } from "@/components/ui/expressive";
import { NovelShellFooter, NovelShellHeader } from "@/components/ui/NovelShellChrome";
import { WavyProgress } from "@/components/ui/WavyProgress";
import { computeLibrarySnapshot, getSavedTheme, type LibrarySnapshot } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

export default function StatsPage() {
  const [snap, setSnap] = useState<LibrarySnapshot | null>(null);
  const [theme, setTheme] = useState("dark");

  useEffect(() => {
    setTheme(getSavedTheme());
    setSnap(computeLibrarySnapshot());
    const sync = () => setSnap(computeLibrarySnapshot());
    window.addEventListener("nr-history-updated", sync);
    window.addEventListener("nr-bookmarks-updated", sync);
    return () => {
      window.removeEventListener("nr-history-updated", sync);
      window.removeEventListener("nr-bookmarks-updated", sync);
    };
  }, []);

  const scheme = m3SchemeClass(theme === "light" || theme === "daylight" || theme === "sakura", theme === "sepia", theme);

  return (
    <div className={cn("min-h-screen flex flex-col bg-m3-surface text-m3-on-surface font-m3-brand", scheme)}>
      <NovelShellHeader backHref="/database" title="Reading Stats" subtitle="Catalog tracking stored in your browser" maxWidth="6xl" rightActions={<UserMenu profileMode="database" />} />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="col-span-2 rounded-[28px] bg-m3-primary-container text-m3-on-primary-container p-6 flex flex-col justify-between gap-5 min-h-[180px]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Current Streak</span>
              <M3Shape shape="sunny8" className="w-11 h-11 bg-m3-primary text-m3-on-primary">
                <Flame className="w-5 h-5" />
              </M3Shape>
            </div>
            <div className="space-y-3">
              <div className="text-4xl font-bold tabular-nums">
                <CountUp value={snap?.streak ?? 0} /> <span className="text-lg font-medium opacity-80">days</span>
              </div>
              <div className="flex items-end gap-1.5">
                {(snap?.week || [false, false, false, false, false, false, false]).map((on, i) => (
                  <span key={i} className={cn("flex-1 max-w-[32px] rounded-full", i === 6 ? "h-4" : "h-2.5", on ? "bg-current" : "bg-current/20")} />
                ))}
              </div>
              <WavyProgress value={snap?.chaptersRead ? Math.min(100, (snap.chaptersRead % 50) * 2) : 6} label="Milestone progress" />
            </div>
          </div>

          <StatCard icon={<Library className="w-5 h-5" />} label="Series Opened" value={snap?.seriesStarted ?? 0} tone="bg-m3-secondary-container text-m3-on-secondary-container" />
          <StatCard icon={<BookOpen className="w-5 h-5" />} label="Chapters Opened" value={snap?.chaptersRead ?? 0} tone="bg-m3-tertiary-container text-m3-on-tertiary-container" />
          <StatCard icon={<Bookmark className="w-5 h-5" />} label="Bookmarks" value={snap?.bookmarks.length ?? 0} tone="bg-m3-surface-container-high text-m3-on-surface" />
          <div className="col-span-1 lg:col-span-3 rounded-[24px] bg-m3-surface-container p-5 flex flex-col justify-between gap-2">
            <Clock className="w-5 h-5 text-m3-primary" />
            <div className="text-sm font-semibold">Privacy-First Local Analytics</div>
            <p className="text-xs text-m3-on-surface-variant">All reading progress, streaks, bookmarks, and history stay strictly inside your browser&apos;s localStorage.</p>
          </div>
        </div>

        <section className="rounded-[28px] bg-m3-surface-container p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Recent Activity</h2>
            <Link href="/profile?tab=history" className="text-xs font-semibold text-m3-primary hover:underline">View full history</Link>
          </div>
          {snap && snap.recent.length > 0 ? (
            <div className="space-y-2">
              {snap.recent.map((r) => (
                <Link key={r.id} href={r.href} className="flex items-center justify-between gap-3 px-4 py-3 rounded-[18px] bg-m3-surface-container-low hover:bg-m3-surface-container-high">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{r.title}</div>
                    <div className="text-xs text-m3-on-surface-variant truncate">{r.subtitle}</div>
                  </div>
                  <span className="text-xs font-semibold text-m3-primary shrink-0 tabular-nums">Ch {r.chapterIndex}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm text-m3-on-surface-variant">No reading activity recorded yet.</p>
          )}
        </section>
      </main>
      <NovelShellFooter mode="database" backHref="/database" backLabel="Database" />
    </div>
  );
}

function StatCard({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: string }) {
  return (
    <div className={cn("rounded-[24px] p-5 flex flex-col justify-between min-h-[140px]", tone)}>
      <span className="opacity-80">{icon}</span>
      <div>
        <div className="text-3xl font-bold tabular-nums"><CountUp value={value} /></div>
        <div className="text-xs opacity-80">{label}</div>
      </div>
    </div>
  );
}
