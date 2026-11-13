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
