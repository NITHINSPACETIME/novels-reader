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

