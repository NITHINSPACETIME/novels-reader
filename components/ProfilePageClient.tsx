"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Clock,
  Edit3,
  Flame,
  Library,
  Palette,
  Trash2,
  X,
} from "lucide-react";
import { CountUp, M3Shape } from "@/components/ui/expressive";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { WavyProgress } from "@/components/ui/WavyProgress";
import {
  BANNER_PRESETS,
  clearReadingHistory,
  computeLibrarySnapshot,
  DEFAULT_LOCAL_PROFILE,
  getLocalProfile,
  getSavedTheme,
  saveLocalProfile,
  saveTheme,
  toggleBookmark,
  type LibrarySnapshot,
  type LocalProfile,
} from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

export function ProfilePageClient() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams?.get("tab") as "overview" | "history" | "bookmarks") || "overview";

  const [tab, setTab] = useState<"overview" | "history" | "bookmarks">(
    ["overview", "history", "bookmarks"].includes(initialTab) ? initialTab : "overview"
  );
  const [profile, setProfile] = useState<LocalProfile>(DEFAULT_LOCAL_PROFILE);
  const [draft, setDraft] = useState<LocalProfile>(DEFAULT_LOCAL_PROFILE);
  const [snap, setSnap] = useState<LibrarySnapshot | null>(null);
  const [theme, setTheme] = useState("dark");
  const [editOpen, setEditOpen] = useState(searchParams?.get("edit") === "1");
  const [themeOpen, setThemeOpen] = useState(false);

  useEffect(() => {
    const p = getLocalProfile();
    setProfile(p);
    setDraft(p);
    setTheme(getSavedTheme());
    setSnap(computeLibrarySnapshot());
    const refresh = () => {
      setSnap(computeLibrarySnapshot());
      setProfile(getLocalProfile());
    };
    window.addEventListener("nr-history-updated", refresh);
    window.addEventListener("nr-bookmarks-updated", refresh);
    window.addEventListener("nr-profile-updated", refresh);
    return () => {
      window.removeEventListener("nr-history-updated", refresh);
      window.removeEventListener("nr-bookmarks-updated", refresh);
      window.removeEventListener("nr-profile-updated", refresh);
    };
  }, []);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

