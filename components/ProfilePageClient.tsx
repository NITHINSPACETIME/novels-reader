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

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  const initial = (profile.displayName || "R").trim().charAt(0).toUpperCase();

  const onSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: LocalProfile = {
      ...draft,
      displayName: draft.displayName.trim() || "Reader",
      username: draft.username.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, "") || "reader",
    };
    saveLocalProfile(cleaned);
    setProfile(cleaned);
    setEditOpen(false);
  };

  return (
    <div className={cn("min-h-[100dvh] w-full bg-m3-surface-container py-5 sm:py-9 px-3 sm:px-6 lg:px-10 text-m3-on-surface font-m3-brand", scheme)}>
      <div className="w-full max-w-6xl mx-auto">
        <div className="w-full bg-m3-surface-container-low border border-m3-outline-variant/40 rounded-[28px] overflow-hidden shadow-m3-3">
          {/* Card top bar */}
          <div className="h-14 bg-m3-surface-container border-b border-m3-outline-variant/50 px-4 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <Link
                href="/database"
                className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[44px] text-xs font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Database</span>
              </Link>
              <span className="text-sm font-semibold truncate">Profile</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDraft(profile);
                  setEditOpen(true);
                }}
                className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[38px] text-xs font-semibold cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Edit Profile</span>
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
          <div className="h-36 sm:h-44 lg:h-60 w-full relative" style={{ background: profile.bannerGradient }} />

          <div className="px-4 sm:px-6 pb-8 space-y-6">
            {/* Avatar + actions row */}
            <div className="flex items-end justify-between gap-3 -mt-12 sm:-mt-14">
              <div className="relative h-[88px] w-[88px] sm:h-[104px] sm:w-[104px] rounded-full border-[6px] border-m3-surface-container-low bg-m3-primary-container text-m3-on-primary-container grid place-items-center text-3xl font-bold shadow-m3-2 overflow-hidden shrink-0">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.avatarUrl} alt={profile.displayName} className="w-full h-full object-cover" />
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
                  <span>Customize Profile</span>
                </button>
              </div>
            </div>

