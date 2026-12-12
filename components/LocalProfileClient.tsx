"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Camera,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  Flame,
  HardDrive,
  Library,
  Palette,
  Star,
  Target,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { CountUp, M3Shape } from "@/components/ui/expressive";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { WavyProgress } from "@/components/ui/WavyProgress";
import {
  compressAvatarFile,
  DEFAULT_LOCAL_READER_PROFILE,
  getLocalReaderProfile,
  getLocalReaderTheme,
  LOCAL_BANNER_PRESETS,
  LOCAL_PROFILE_EVENT,
  saveLocalReaderProfile,
  saveLocalReaderTheme,
  type LocalReaderProfile,
} from "@/lib/localProfileStore";
import {
  clearLocalReadingStats,
  computeLocalReaderStats,
  deleteLocalBookmark,
  exportLocalBackup,
  formatBytes,
  formatReadingDuration,
  importLocalBackup,
  listLocalBookmarks,
  listLocalBooks,
  listLocalSessions,
  LOCAL_DATA_EVENT,
  type LocalBackupPayload,
  type LocalBookmark,
  type LocalReaderStats,
  type StoredLocalBook,
} from "@/lib/localShelfDb";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

type ProfileTab = "overview" | "shelf" | "bookmarks" | "backup";

const HEATMAP_LEVELS = [
  "bg-m3-surface-container-highest/70",
  "bg-m3-primary/25",
  "bg-m3-primary/45",
  "bg-m3-primary/70",
  "bg-m3-primary",
] as const;

export function LocalProfileClient() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams?.get("tab") as ProfileTab) || "overview";

  const [tab, setTab] = useState<ProfileTab>(
    ["overview", "shelf", "bookmarks", "backup"].includes(initialTab) ? initialTab : "overview"
  );
  const [profile, setProfile] = useState<LocalReaderProfile>(DEFAULT_LOCAL_READER_PROFILE);
  const [draft, setDraft] = useState<LocalReaderProfile>(DEFAULT_LOCAL_READER_PROFILE);
  const [books, setBooks] = useState<StoredLocalBook[]>([]);
  const [bookmarks, setBookmarks] = useState<LocalBookmark[]>([]);
  const [stats, setStats] = useState<LocalReaderStats | null>(null);
  const [storageLabel, setStorageLabel] = useState<string>("—");
  const [theme, setTheme] = useState("dark");
  const [editOpen, setEditOpen] = useState(searchParams?.get("edit") === "1");
  const [themeOpen, setThemeOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const loadAll = useCallback(async () => {
    const [allBooks, allSessions, allBookmarks] = await Promise.all([
      listLocalBooks(),
      listLocalSessions(),
      listLocalBookmarks(),
    ]);
    setBooks(allBooks);
    setBookmarks(allBookmarks);
    setStats(computeLocalReaderStats(allBooks, allSessions, allBookmarks));
  }, []);

  useEffect(() => {
    const p = getLocalReaderProfile();
    setProfile(p);
    setDraft(p);
    setTheme(getLocalReaderTheme());
    loadAll().catch(() => {});
    navigator.storage?.estimate?.().then((est) => {
      if (est.usage) {
        const quota = est.quota ? ` / ${(est.quota / (1024 * 1024 * 1024)).toFixed(1)} GB` : "";
        setStorageLabel(`${(est.usage / (1024 * 1024)).toFixed(1)} MB${quota}`);
      }
    }).catch(() => {});

    const onProfile = () => {
      setProfile(getLocalReaderProfile());
      setTheme(getLocalReaderTheme());
    };
    const onData = () => {
      loadAll().catch(() => {});
    };
    window.addEventListener(LOCAL_PROFILE_EVENT, onProfile);
    window.addEventListener(LOCAL_DATA_EVENT, onData);
    return () => {
      window.removeEventListener(LOCAL_PROFILE_EVENT, onProfile);
      window.removeEventListener(LOCAL_DATA_EVENT, onData);
    };
  }, [loadAll]);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  const initial = (profile.displayName || "L").trim().charAt(0).toUpperCase();

  const onSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: LocalReaderProfile = {
      ...draft,
      displayName: draft.displayName.trim() || "Local Reader",
      username: draft.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "") || "local-reader",
      dailyGoalMinutes: Math.max(5, Math.min(480, Number(draft.dailyGoalMinutes) || 30)),
      yearlyBookGoal: Math.max(1, Math.min(500, Number(draft.yearlyBookGoal) || 24)),
    };
    saveLocalReaderProfile(cleaned);
    setProfile(cleaned);
    setEditOpen(false);
    setNotice("Local profile saved.");
  };

  const handleAvatarUpload = async (file?: File) => {
    if (!file) return;
    try {
      const dataUrl = await compressAvatarFile(file);
      setDraft((d) => ({ ...d, avatarDataUrl: dataUrl }));
    } catch {
      setNotice("Could not process avatar image.");
    }
  };

  const handleExport = async () => {
    const payload = await exportLocalBackup(profile as unknown as Record<string, unknown>);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `novels-reader-local-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Backup exported (profile, progress, bookmarks & sessions).");
  };

  const handleImport = async (file?: File) => {
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as LocalBackupPayload;
      if (parsed.profile && typeof parsed.profile === "object") {
        const merged: LocalReaderProfile = {
          ...profile,
          ...(parsed.profile as Partial<LocalReaderProfile>),
        };
        saveLocalReaderProfile(merged);
        setProfile(merged);
      }
      const res = await importLocalBackup(parsed);
      setNotice(
        `Backup restored: ${res.matchedBooks} book${res.matchedBooks === 1 ? "" : "s"} updated · ${res.bookmarksAdded} bookmarks · ${res.sessionsMerged} days merged.`
      );
      await loadAll();
    } catch {
      setNotice("Invalid backup JSON file.");
    }
  };

  const handleResetStats = async () => {
    if (!window.confirm("Reset all local reading sessions, bookmarks, streaks, and progress? Your imported book files will stay in your library.")) {
      return;
    }
    await clearLocalReadingStats();
    await loadAll();
    setNotice("Local reading stats and bookmarks cleared.");
  };

  const dailyGoalPct = stats
    ? Math.min(100, Math.round((stats.todaySecondsRead / Math.max(60, profile.dailyGoalMinutes * 60)) * 100))
    : 0;
  const yearlyGoalPct = stats
    ? Math.min(100, Math.round((stats.finishedThisYear / Math.max(1, profile.yearlyBookGoal)) * 100))
    : 0;

  return (
    <div className={cn("min-h-[100dvh] w-full overflow-x-clip bg-m3-surface-container py-4 sm:py-9 px-3 sm:px-6 lg:px-10 text-m3-on-surface font-m3-brand", scheme)}>
      <div className="w-full max-w-6xl mx-auto space-y-4">
        {notice && (
          <div role="status" className="rounded-[20px] bg-m3-secondary-container text-m3-on-secondary-container px-4 py-3 text-xs font-semibold flex items-center justify-between gap-2 shadow-m3-1">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice(null)} className="underline cursor-pointer">Dismiss</button>
          </div>
        )}

        <div className="w-full bg-m3-surface-container-low border border-m3-outline-variant/40 rounded-[28px] overflow-hidden shadow-m3-3">
          {/* Card top bar */}
          <div className="h-14 bg-m3-surface-container border-b border-m3-outline-variant/50 px-4 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/library"
                className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[44px] text-xs font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>My Library</span>
              </Link>
              <span className="text-sm font-semibold truncate">Local Profile</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/epub"
                className="hidden sm:inline-flex m3-btn m3-btn-tonal m3-btn-sm !min-h-[44px] text-xs font-semibold"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Reader</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setDraft(profile);
                  setEditOpen(true);
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[38px] text-xs font-semibold cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setThemeOpen(true)}
                aria-label="Appearance & themes"
                className="w-10 h-10 rounded-full bg-m3-surface-container-highest grid place-items-center m3-state m3-focus-ring cursor-pointer"
              >
                <Palette className="w-4 h-4 text-m3-primary" />
              </button>
            </div>
          </div>

          {/* Full-bleed banner */}
          <div className="h-36 sm:h-44 lg:h-56 w-full relative" style={{ background: profile.bannerGradient }}>
            <span className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/45 backdrop-blur-sm text-white text-[11px] font-semibold border border-white/15">
              Offline · IndexedDB Only
            </span>
          </div>

          <div className="px-4 sm:px-6 pb-8 space-y-6">
            {/* Avatar + action row */}
            <div className="flex items-end justify-between gap-3 -mt-12 sm:-mt-14">
              <div className="relative h-[88px] w-[88px] sm:h-[104px] sm:w-[104px] rounded-full border-[6px] border-m3-surface-container-low bg-m3-primary-container text-m3-on-primary-container grid place-items-center text-3xl font-bold shadow-m3-2 overflow-hidden shrink-0">
                {profile.avatarDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatarDataUrl} alt={profile.displayName} className="w-full h-full object-cover" />
                ) : (
                  initial
                )}
              </div>
              <div className="flex items-center gap-2 pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(profile);
                    setEditOpen(true);
                  }}
                  className="m3-btn m3-btn-filled m3-btn-sm !min-h-[40px] text-xs font-semibold cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Customize</span>
                </button>
              </div>
            </div>

            {/* Identity */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-m3-on-surface">
                  {profile.displayName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-[11px] font-semibold">
                  Local Reader
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-m3-surface-container-highest text-m3-on-surface-variant text-[11px] font-medium">
                  <HardDrive className="w-3 h-3" /> {storageLabel}
                </span>
              </div>
              <p className="text-sm text-m3-on-surface-variant">@{profile.username}</p>
              {profile.bio && (
                <p className="text-sm text-m3-on-surface/85 max-w-2xl pt-1 leading-relaxed">
                  {profile.bio}
                </p>
              )}
            </div>

            {/* Tabs */}
            <div className="flex gap-2 border-b border-m3-outline-variant/40 pb-3 overflow-x-auto no-scrollbar">
              {(
                [
                  ["overview", "Overview"],
                  ["shelf", `Shelf Stats (${stats?.totalBooks ?? 0})`],
                  ["bookmarks", `Bookmarks (${bookmarks.length})`],
                  ["backup", "Backup & Goals"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={tab === id}
                  onClick={() => setTab(id)}
                  className={cn(
                    "m3-btn m3-btn-sm !min-h-[40px] text-xs font-semibold cursor-pointer whitespace-nowrap",
                    tab === id ? "m3-btn-filled" : "m3-btn-standard text-m3-on-surface-variant"
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Overview Tab */}
            {tab === "overview" && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {/* Reading Rhythm Hero */}
                  <div className="col-span-2 relative overflow-hidden rounded-[28px] bg-m3-primary-container text-m3-on-primary-container m3-tile-glow m3-tile-edge ring-1 ring-m3-outline-variant/20 p-5 flex flex-col justify-between gap-4 min-h-[184px]">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Local Reading Rhythm</span>
                        <div className="text-xs opacity-75">
                          Longest streak: {stats?.longestStreak ?? 0} day{stats?.longestStreak === 1 ? "" : "s"}
                        </div>
                      </div>
                      <M3Shape shape="sunny8" className="w-11 h-11 bg-m3-primary text-m3-on-primary shrink-0">
                        <Flame className="w-5 h-5" />
                      </M3Shape>
                    </div>
                    <div className="space-y-2.5">
                      <div className="text-3xl sm:text-4xl font-bold tabular-nums">
                        <CountUp value={stats?.streak ?? 0} /> <span className="text-lg font-medium opacity-80">day streak</span>
                      </div>
                      <div className="flex items-end gap-1.5" aria-label="Last 7 days reading time">
                        {(stats?.week || []).map((d) => {
                          const maxSec = Math.max(600, ...(stats?.week.map((w) => w.seconds) || [600]));
                          const hPct = d.active ? Math.max(25, Math.round((d.seconds / maxSec) * 100)) : 18;
                          return (
                            <div key={d.date} className="flex-1 flex flex-col items-center gap-1">
                              <div className="w-full h-7 flex items-end justify-center">
                                <span
                                  title={`${d.date}: ${formatReadingDuration(d.seconds)}`}
                                  style={{ height: `${hPct}%` }}
                                  className={cn(
                                    "w-full max-w-[26px] rounded-full transition-all",
                                    d.active ? "bg-current" : "bg-current/20"
                                  )}
                                />
                              </div>
                              <span className="text-[10px] font-semibold opacity-75">{d.label}</span>
                            </div>
                          );
                        })}
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-semibold opacity-85 tabular-nums">
                          <span>Today: {formatReadingDuration(stats?.todaySecondsRead ?? 0)} / {profile.dailyGoalMinutes}m goal</span>
                          <span>{dailyGoalPct}%</span>
                        </div>
                        <WavyProgress value={Math.max(4, dailyGoalPct)} label="Daily reading goal" />
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-secondary-container text-m3-on-secondary-container p-4 flex flex-col justify-between min-h-[120px]">
                    <Library className="w-5 h-5 opacity-80" />
                    <div>
                      <div className="text-2xl sm:text-3xl font-bold tabular-nums"><CountUp value={stats?.totalBooks ?? 0} /></div>
                      <div className="text-xs opacity-80">Local titles</div>
                      <div className="text-[10px] opacity-70 mt-0.5 tabular-nums">
                        {stats?.novelsCount ?? 0} LN · {stats?.booksCount ?? 0} books
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-tertiary-container text-m3-on-tertiary-container p-4 flex flex-col justify-between min-h-[120px]">
                    <Clock className="w-5 h-5 opacity-80" />
                    <div>
                      <div className="text-2xl sm:text-3xl font-bold tabular-nums">
                        {formatReadingDuration(stats?.totalSecondsRead ?? 0)}
                      </div>
                      <div className="text-xs opacity-80">Total read time</div>
                      <div className="text-[10px] opacity-70 mt-0.5 tabular-nums">
                        {stats?.totalWordsRead.toLocaleString() ?? 0} words read
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[112px]">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="text-2xl font-bold tabular-nums"><CountUp value={stats?.totalChaptersCompleted ?? 0} /></div>
                      <div className="text-xs text-m3-on-surface-variant">Chapters finished</div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[112px]">
                    <Bookmark className="w-5 h-5 text-m3-primary" />
                    <div>
                      <div className="text-2xl font-bold tabular-nums"><CountUp value={bookmarks.length} /></div>
                      <div className="text-xs text-m3-on-surface-variant">Bookmarks &amp; notes</div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[112px]">
                    <Star className="w-5 h-5 text-amber-400" />
                    <div>
                      <div className="text-2xl font-bold tabular-nums">
                        {stats?.ratedCount ? stats.averageRating.toFixed(1) : "—"}
                      </div>
                      <div className="text-xs text-m3-on-surface-variant">
                        Avg rating ({stats?.ratedCount ?? 0})
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[112px]">
                    <Target className="w-5 h-5 text-m3-primary" />
                    <div>
                      <div className="text-2xl font-bold tabular-nums">
                        {stats?.finishedThisYear ?? 0}/{profile.yearlyBookGoal}
                      </div>
                      <div className="text-xs text-m3-on-surface-variant">
                        Yearly goal ({yearlyGoalPct}%)
                      </div>
                    </div>
                  </div>
                </div>

                {/* 12-week reading heatmap */}
                <div className="rounded-[24px] bg-m3-surface-container p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold">12-Week Activity Heatmap</h2>
                    <div className="flex items-center gap-1 text-[10px] text-m3-on-surface-variant">
                      <span>Less</span>
                      {HEATMAP_LEVELS.map((cls, i) => (
                        <span key={i} className={cn("w-3 h-3 rounded-[4px]", cls)} />
                      ))}
                      <span>More</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-1.5 sm:gap-2">
                    {(stats?.heatmap || []).map((cell) => (
                      <div
                        key={cell.date}
                        title={`${cell.date}: ${formatReadingDuration(cell.seconds)}`}
                        className={cn("aspect-square rounded-[5px] sm:rounded-[6px] transition-colors", HEATMAP_LEVELS[cell.level])}
                      />
                    ))}
                  </div>
                </div>

                {/* Format breakdown + Recent Reads */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
                  <div className="rounded-[24px] bg-m3-surface-container p-5 space-y-3">
                    <h2 className="text-sm font-semibold">Library Formats</h2>
                    <div className="grid grid-cols-2 gap-2">
                      {(["epub", "pdf", "txt", "md"] as const).map((fmt) => (
                        <div key={fmt} className="rounded-[16px] bg-m3-surface-container-low p-3 flex items-center justify-between">
                          <span className="text-xs font-bold uppercase text-m3-primary">.{fmt}</span>
                          <span className="text-sm font-bold tabular-nums">{stats?.formatCounts[fmt] ?? 0}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-m3-on-surface-variant tabular-nums">
                      Total shelf size: {(stats?.totalWordsInShelf ?? 0).toLocaleString()} words across {stats?.totalChaptersInShelf ?? 0} chapters.
                    </p>
                  </div>

                  <div className="lg:col-span-2 rounded-[24px] bg-m3-surface-container p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-semibold text-sm">Recent Local Reads</h2>
                      <Link href="/library" className="text-xs font-semibold text-m3-primary hover:underline">
                        Open Library
                      </Link>
                    </div>
                    {stats && stats.recentBooks.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {stats.recentBooks.slice(0, 4).map((b) => (
                          <Link
                            key={b.id}
                            href={`/epub?book=${encodeURIComponent(b.id)}`}
                            className="flex items-center gap-3 p-2.5 rounded-[18px] bg-m3-surface-container-low hover:bg-m3-surface-container-high transition-colors"
                          >
                            {b.coverDataUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={b.coverDataUrl} alt="" className="w-11 h-16 rounded-[10px] object-cover shrink-0" />
                            ) : (
                              <div className="w-11 h-16 rounded-[10px] bg-m3-surface-container-highest grid place-items-center shrink-0">
                                <BookOpen className="w-4 h-4 opacity-50" />
                              </div>
                            )}
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <div className="text-xs font-semibold truncate">{b.title}</div>
                              <div className="text-[11px] text-m3-on-surface-variant truncate">
                                Ch {b.lastChapter || 1}/{b.chapters.length} · {formatReadingDuration(b.readingSeconds || 0)}
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-m3-surface-container-highest overflow-hidden">
                                <div className="h-full bg-m3-primary rounded-full" style={{ width: `${Math.max(4, b.lastScrollPct || 0)}%` }} />
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-m3-on-surface-variant">
                        Import local .epub, .pdf, .txt, or .md files in My Library to start tracking your offline reading stats.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Shelf Stats Tab */}
            {tab === "shelf" && (
              <div className="space-y-2.5">
                {books.length === 0 ? (
                  <p className="text-sm text-m3-on-surface-variant py-8 text-center">No local books imported yet.</p>
                ) : (
                  books.map((b) => {
                    const doneCount = b.chaptersCompleted?.length || 0;
                    const pct = b.chapters.length > 0 ? Math.round((doneCount / b.chapters.length) * 100) : 0;
                    return (
                      <div key={b.id} className="rounded-[22px] bg-m3-surface-container p-3.5 flex flex-wrap sm:flex-nowrap items-center gap-3.5">
                        {b.coverDataUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={b.coverDataUrl} alt="" className="w-12 aspect-[2/3] rounded-[12px] object-cover shrink-0" />
                        ) : (
                          <div className="w-12 aspect-[2/3] rounded-[12px] bg-m3-surface-container-highest grid place-items-center shrink-0">
                            <BookOpen className="w-5 h-5 opacity-50" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-semibold truncate">{b.title}</span>
                            <span className="px-2 py-0.5 rounded-full bg-m3-surface-container-highest text-[10px] font-bold uppercase">
                              {b.format || "epub"}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-[10px] font-semibold">
                              {b.kind === "novel" ? "Light Novel" : "Book"}
                            </span>
                          </div>
                          <div className="text-xs text-m3-on-surface-variant tabular-nums flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>{b.author}</span>
                            <span>{doneCount}/{b.chapters.length} ch done ({pct}%)</span>
                            <span>{formatReadingDuration(b.readingSeconds || 0)}</span>
                            <span>{b.totalWords.toLocaleString()} words</span>
                            {b.fileSizeBytes ? <span>{formatBytes(b.fileSizeBytes)}</span> : null}
                          </div>
                          {b.rating ? (
                            <div className="flex items-center gap-0.5 text-amber-400">
                              {Array.from({ length: b.rating }).map((_, i) => (
                                <Star key={i} className="w-3 h-3 fill-current" />
                              ))}
                            </div>
                          ) : null}
                        </div>
                        <Link
                          href={`/epub?book=${encodeURIComponent(b.id)}`}
                          className="m3-btn m3-btn-filled m3-btn-sm !min-h-[38px] text-xs shrink-0"
                        >
                          Resume
                        </Link>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Bookmarks & Notes Tab */}
            {tab === "bookmarks" && (
              <div className="space-y-2.5">
                {bookmarks.length === 0 ? (
                  <p className="text-sm text-m3-on-surface-variant py-8 text-center">
                    No bookmarks saved yet. Open any local book in the Reader and tap Bookmark to save your spot.
                  </p>
                ) : (
                  bookmarks.map((bm) => (
                    <div key={bm.id} className="rounded-[22px] bg-m3-surface-container p-4 flex items-start justify-between gap-3">
                      <Link
                        href={`/epub?book=${encodeURIComponent(bm.bookId)}&ch=${bm.chapterIndex}&pct=${Math.round(bm.scrollPct)}`}
                        className="min-w-0 flex-1 space-y-1 hover:opacity-90"
                      >
                        <div className="text-sm font-semibold text-m3-primary truncate">{bm.bookTitle}</div>
                        <div className="text-xs text-m3-on-surface-variant truncate tabular-nums">
                          Ch {bm.chapterIndex}: {bm.chapterTitle} · {Math.round(bm.scrollPct)}%
                        </div>
                        {bm.quote && (
                          <p className="text-xs italic text-m3-on-surface/85 line-clamp-2 border-l-2 border-m3-primary/50 pl-2.5 mt-1">
                            {bm.quote}
                          </p>
                        )}
                        {bm.note && <p className="text-xs text-m3-on-surface-variant mt-1">{bm.note}</p>}
                      </Link>
                      <button
                        type="button"
                        onClick={() => deleteLocalBookmark(bm.id)}
                        aria-label="Delete bookmark"
                        className="w-9 h-9 rounded-full grid place-items-center hover:bg-m3-surface-container-highest shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* Backup & Goals Tab */}
            {tab === "backup" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-[24px] bg-m3-surface-container p-5 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold">Export &amp; Restore Backup</h2>
                    <p className="text-xs text-m3-on-surface-variant leading-relaxed">
                      Saves your local profile, reading goals, per-book progress, ratings, notes, bookmarks, and daily heatmap sessions as a compact JSON file.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={handleExport} className="m3-btn m3-btn-filled m3-btn-sm font-semibold cursor-pointer">
                      <Download className="w-4 h-4" /> Export JSON
                    </button>
                    <input
                      ref={backupInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => handleImport(e.target.files?.[0])}
                    />
                    <button type="button" onClick={() => backupInputRef.current?.click()} className="m3-btn m3-btn-tonal m3-btn-sm font-semibold cursor-pointer">
                      <Upload className="w-4 h-4" /> Restore Backup
                    </button>
                  </div>
                </div>

                <div className="rounded-[24px] bg-m3-surface-container p-5 space-y-4">
                  <div className="space-y-1">
                    <h2 className="text-sm font-bold">Reading Goals</h2>
                    <p className="text-xs text-m3-on-surface-variant">
                      Current targets: <strong>{profile.dailyGoalMinutes} min/day</strong> · <strong>{profile.yearlyBookGoal} books/year</strong>.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setDraft(profile);
                        setEditOpen(true);
                      }}
                      className="m3-btn m3-btn-tonal m3-btn-sm font-semibold cursor-pointer"
                    >
                      <Target className="w-4 h-4" /> Edit Goals
                    </button>
                    <button
                      type="button"
                      onClick={handleResetStats}
                      className="m3-btn m3-btn-outlined m3-btn-sm font-semibold cursor-pointer text-m3-error"
                    >
                      <Trash2 className="w-4 h-4" /> Reset Stats
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Profile Sheet */}
      <M3BottomSheet open={editOpen} onClose={() => setEditOpen(false)} label="Edit Local Profile">
        <form onSubmit={onSaveProfile} className="px-4 pb-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Customize Local Profile</h2>
            <button type="button" onClick={() => setEditOpen(false)} aria-label="Close" className="w-10 h-10 rounded-full grid place-items-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-m3-primary-container text-m3-on-primary-container grid place-items-center font-bold text-xl overflow-hidden shrink-0">
              {draft.avatarDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draft.avatarDataUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                (draft.displayName || "L").charAt(0).toUpperCase()
              )}
            </div>
            <input ref={avatarInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleAvatarUpload(e.target.files?.[0])} />
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => avatarInputRef.current?.click()} className="m3-btn m3-btn-tonal m3-btn-sm text-xs cursor-pointer">
                <Camera className="w-3.5 h-3.5" /> Upload Avatar
              </button>
              {draft.avatarDataUrl && (
                <button type="button" onClick={() => setDraft({ ...draft, avatarDataUrl: "" })} className="m3-btn m3-btn-outlined m3-btn-sm text-xs cursor-pointer">
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="text-m3-on-surface-variant">Display Name</span>
              <input
                type="text"
                value={draft.displayName}
                onChange={(e) => setDraft({ ...draft, displayName: e.target.value })}
                className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-m3-on-surface-variant">Handle</span>
              <input
                type="text"
                value={draft.username}
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
                className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-m3-on-surface-variant">Bio</span>
            <textarea
              rows={2}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="w-full p-3.5 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1 text-xs">
              <span className="text-m3-on-surface-variant">Daily Goal (minutes)</span>
              <input
                type="number"
                min={5}
                max={480}
                value={draft.dailyGoalMinutes}
                onChange={(e) => setDraft({ ...draft, dailyGoalMinutes: Number(e.target.value) })}
                className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="text-m3-on-surface-variant">Yearly Book Goal</span>
              <input
                type="number"
                min={1}
                max={500}
                value={draft.yearlyBookGoal}
                onChange={(e) => setDraft({ ...draft, yearlyBookGoal: Number(e.target.value) })}
                className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
              />
            </label>
          </div>

          <div className="space-y-2">
            <span className="text-xs text-m3-on-surface-variant">Banner Gradient</span>
            <div className="grid grid-cols-5 gap-2">
              {LOCAL_BANNER_PRESETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, bannerGradient: b.css })}
                  aria-label={b.label}
                  className={cn(
                    "h-10 rounded-[12px] cursor-pointer border-2",
                    draft.bannerGradient === b.css ? "border-m3-primary" : "border-transparent"
                  )}
                  style={{ background: b.css }}
                />
              ))}
            </div>
          </div>

          <button type="submit" className="w-full m3-btn m3-btn-filled m3-btn-md font-semibold cursor-pointer">
            Save Local Profile
          </button>
        </form>
      </M3BottomSheet>

      <ThemePickerSheet
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        theme={theme}
        title="Local Reader Themes"
        onSelect={(id) => {
          setTheme(id);
          saveLocalReaderTheme(id);
        }}
      />

      <NovelShellFooter mode="reader" backHref="/library" backLabel="My Library" />
    </div>
  );
}
