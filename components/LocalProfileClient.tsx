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

