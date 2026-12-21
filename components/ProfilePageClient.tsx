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

            {/* Identity */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-m3-on-surface">
                  {profile.displayName}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-[11px] font-semibold">
                  Local Reader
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
            <div className="flex gap-2 border-b border-m3-outline-variant/40 pb-3 overflow-x-auto">
              {(
                [
                  ["overview", "Overview"],
                  ["history", `History (${snap?.recent.length ?? 0})`],
                  ["bookmarks", `Bookmarks (${snap?.bookmarks.length ?? 0})`],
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
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="col-span-2 relative overflow-hidden rounded-[28px] bg-m3-primary-container text-m3-on-primary-container m3-tile-glow m3-tile-edge ring-1 ring-m3-outline-variant/20 p-5 flex flex-col justify-between gap-4 min-h-[168px]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider opacity-80">Reading Rhythm</span>
                    <M3Shape shape="sunny8" className="w-10 h-10 bg-m3-primary text-m3-on-primary">
                      <Flame className="w-5 h-5" />
                    </M3Shape>
                  </div>
                  <div className="space-y-2">
                    <div className="text-3xl sm:text-4xl font-bold tabular-nums">
                      <CountUp value={snap?.streak ?? 0} /> <span className="text-lg font-medium opacity-80">day streak</span>
                    </div>
                    <div className="flex items-end gap-1.5" aria-label="Last 7 days">
                      {(snap?.week || [false, false, false, false, false, false, false]).map((on, i) => (
                        <span
                          key={i}
                          className={cn(
                            "flex-1 max-w-[28px] rounded-full",
                            i === 6 ? "h-3.5" : "h-2",
                            on ? "bg-current" : "bg-current/20"
                          )}
                        />
                      ))}
                    </div>
                    <WavyProgress value={snap?.chaptersRead ? Math.min(100, (snap.chaptersRead % 50) * 2) : 8} label="Milestone progress" />
                  </div>
                </div>

                <div className="rounded-[24px] bg-m3-secondary-container text-m3-on-secondary-container p-4 flex flex-col justify-between min-h-[120px]">
                  <Library className="w-5 h-5 opacity-80" />
                  <div>
                    <div className="text-2xl sm:text-3xl font-bold tabular-nums"><CountUp value={snap?.seriesStarted ?? 0} /></div>
                    <div className="text-xs opacity-80">Series started</div>
                  </div>
                </div>

                <div className="rounded-[24px] bg-m3-tertiary-container text-m3-on-tertiary-container p-4 flex flex-col justify-between min-h-[120px]">
                  <BookOpen className="w-5 h-5 opacity-80" />
                  <div>
                    <div className="text-2xl sm:text-3xl font-bold tabular-nums"><CountUp value={snap?.chaptersRead ?? 0} /></div>
                    <div className="text-xs opacity-80">Chapters opened</div>
                  </div>
                </div>

                <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[120px]">
                  <Bookmark className="w-5 h-5 text-m3-primary" />
                  <div>
                    <div className="text-2xl sm:text-3xl font-bold tabular-nums"><CountUp value={snap?.bookmarks.length ?? 0} /></div>
                    <div className="text-xs text-m3-on-surface-variant">Bookmarks</div>
                  </div>
                </div>

                <div className="rounded-[24px] bg-m3-surface-container-high p-4 flex flex-col justify-between min-h-[120px]">
                  <Clock className="w-5 h-5 text-m3-primary" />
                  <div>
                    <div className="text-sm font-semibold truncate">{profile.joinedAt}</div>
                    <div className="text-xs text-m3-on-surface-variant">Local profile created</div>
                  </div>
                </div>

                <div className="col-span-2 lg:col-span-4 rounded-[24px] bg-m3-surface-container p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-semibold text-sm">Recent Reads</h2>
                    <button type="button" onClick={() => setTab("history")} className="text-xs font-semibold text-m3-primary hover:underline cursor-pointer">
                      View all
                    </button>
                  </div>
                  {snap && snap.recent.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {snap.recent.map((h) => (
                        <Link
                          key={h.id}
                          href={h.href}
                          className="flex items-center gap-3 p-2.5 rounded-[18px] bg-m3-surface-container-low hover:bg-m3-surface-container-high transition-colors"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={h.cover || PLACEHOLDER_COVER}
                            alt=""
                            referrerPolicy="no-referrer"
                            onError={(e) => recoverCoverImage(e.currentTarget)}
                            className="w-11 h-16 rounded-[10px] object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">{h.title}</div>
                            <div className="text-[11px] text-m3-on-surface-variant truncate">{h.subtitle}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-m3-on-surface-variant">Open any light novel or book to start building your reading history.</p>
                  )}
                </div>
              </div>
            )}

            {/* History Tab */}
            {tab === "history" && (
              <div className="space-y-3">
                {snap && snap.recent.length > 0 ? (
                  <>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={clearReadingHistory}
                        className="m3-btn m3-btn-tonal m3-btn-sm !min-h-[38px] text-xs cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Clear history</span>
                      </button>
                    </div>
                    {snap.recent.map((h) => (
                      <Link
                        key={h.id}
                        href={h.href}
                        className="flex items-center gap-3.5 p-3 rounded-[22px] bg-m3-surface-container hover:bg-m3-surface-container-high transition-colors"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={h.cover || PLACEHOLDER_COVER}
                          alt=""
                          referrerPolicy="no-referrer"
                          onError={(e) => recoverCoverImage(e.currentTarget)}
                          className="w-12 aspect-[2/3] rounded-[12px] object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-sm font-semibold truncate">{h.title}</div>
                          <div className="text-xs text-m3-on-surface-variant truncate">
                            {h.subtitle} · Ch {h.chapterIndex}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </>
                ) : (
                  <p className="text-sm text-m3-on-surface-variant py-8 text-center">No reading history yet.</p>
                )}
              </div>
            )}

            {/* Bookmarks Tab */}
            {tab === "bookmarks" && (
              <div className="space-y-2.5">
                {snap && snap.bookmarks.length > 0 ? (
                  snap.bookmarks.map((id) => (
                    <div
                      key={id}
                      className="flex items-center justify-between gap-3 px-4 py-3 rounded-[20px] bg-m3-surface-container"
                    >
                      <Link href={`/series?id=${encodeURIComponent(id)}`} className="text-sm font-semibold text-m3-primary hover:underline truncate">
                        {id}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleBookmark(id)}
                        aria-label={`Remove ${id}`}
                        className="w-9 h-9 rounded-full grid place-items-center hover:bg-m3-surface-container-highest cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-m3-on-surface-variant py-8 text-center">No bookmarks saved yet.</p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Profile Sheet */}
      <M3BottomSheet open={editOpen} onClose={() => setEditOpen(false)} label="Edit Profile">
        <form onSubmit={onSaveProfile} className="px-4 pb-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Customize Profile</h2>
            <button type="button" onClick={() => setEditOpen(false)} aria-label="Close" className="w-10 h-10 rounded-full grid place-items-center cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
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
            <span className="text-m3-on-surface-variant">Username</span>
            <input
              type="text"
              value={draft.username}
              onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-m3-on-surface-variant">Bio</span>
            <textarea
              rows={3}
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
              className="w-full p-3.5 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="text-m3-on-surface-variant">Avatar URL (optional)</span>
            <input
              type="url"
              value={draft.avatarUrl}
              onChange={(e) => setDraft({ ...draft, avatarUrl: e.target.value })}
              placeholder="https://..."
              className="w-full h-11 px-4 rounded-[16px] bg-m3-surface-container-highest text-sm outline-none focus:ring-2 focus:ring-m3-primary"
            />
          </label>
          <div className="space-y-2">
            <span className="text-xs text-m3-on-surface-variant">Banner Gradient</span>
            <div className="grid grid-cols-5 gap-2">
              {BANNER_PRESETS.map((b) => (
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
            Save Profile
          </button>
        </form>
      </M3BottomSheet>

      <ThemePickerSheet
        open={themeOpen}
        onClose={() => setThemeOpen(false)}
        theme={theme}
        onSelect={(id) => {
          setTheme(id);
          saveTheme(id);
        }}
      />

      <NovelShellFooter mode="database" backHref="/database" backLabel="Back to database" />
    </div>
  );
}
