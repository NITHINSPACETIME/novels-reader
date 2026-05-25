"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Palette,
  Settings,
  User,
} from "lucide-react";
import { DEFAULT_LOCAL_PROFILE, getLocalProfile, type LocalProfile } from "@/lib/localLibrary";
import {
  DEFAULT_LOCAL_READER_PROFILE,
  getLocalReaderProfile,
  LOCAL_PROFILE_EVENT,
  type LocalReaderProfile,
} from "@/lib/localProfileStore";
import {
  computeLocalReaderStats,
  formatReadingDuration,
  listLocalBookmarks,
  listLocalBooks,
  listLocalSessions,
  LOCAL_DATA_EVENT,
} from "@/lib/localShelfDb";
import { cn } from "@/lib/utils";

export function UserMenu({
  onOpenThemes,
  profileMode = "database",
  className,
}: {
  onOpenThemes?: () => void;
  profileMode?: "database" | "local";
  className?: string;
}) {
  const isLocal = profileMode === "local";
  const [open, setOpen] = useState(false);
  const [dbProfile, setDbProfile] = useState<LocalProfile>(DEFAULT_LOCAL_PROFILE);
  const [localProfile, setLocalProfile] = useState<LocalReaderProfile>(DEFAULT_LOCAL_READER_PROFILE);
  const [localMini, setLocalMini] = useState<{ books: number; streak: number; seconds: number; bookmarks: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isLocal) {
      const syncProfile = () => setLocalProfile(getLocalReaderProfile());
      const syncStats = () => {
        Promise.all([listLocalBooks(), listLocalSessions(), listLocalBookmarks()])
          .then(([books, sessions, bms]) => {
            const st = computeLocalReaderStats(books, sessions, bms);
            setLocalMini({
              books: st.totalBooks,
              streak: st.streak,
              seconds: st.totalSecondsRead,
              bookmarks: st.totalBookmarks,
            });
          })
          .catch(() => {});
      };
      syncProfile();
      syncStats();
      window.addEventListener(LOCAL_PROFILE_EVENT, syncProfile);
      window.addEventListener(LOCAL_DATA_EVENT, syncStats);
      window.addEventListener("storage", syncProfile);
      return () => {
        window.removeEventListener(LOCAL_PROFILE_EVENT, syncProfile);
        window.removeEventListener(LOCAL_DATA_EVENT, syncStats);
        window.removeEventListener("storage", syncProfile);
      };
    }

    const sync = () => setDbProfile(getLocalProfile());
    sync();
    window.addEventListener("nr-profile-updated", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("nr-profile-updated", sync);
      window.removeEventListener("storage", sync);
    };
  }, [isLocal]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const displayName = isLocal ? localProfile.displayName : dbProfile.displayName;
  const username = isLocal ? localProfile.username : dbProfile.username;
  const avatarSrc = isLocal ? localProfile.avatarDataUrl : dbProfile.avatarUrl;
  const banner = isLocal ? localProfile.bannerGradient : dbProfile.bannerGradient;
  const initial = (displayName || "R").trim().charAt(0).toUpperCase();

  return (
    <div ref={rootRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={isLocal ? "Open local profile menu" : "Open profile menu"}
        className="relative w-10 h-10 rounded-full overflow-hidden ring-2 ring-m3-primary/40 hover:ring-m3-primary transition-all cursor-pointer m3-focus-ring bg-m3-primary-container text-m3-on-primary-container grid place-items-center font-m3-brand font-bold text-sm"
      >
        {avatarSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarSrc} alt={displayName} className="w-full h-full object-cover" />
        ) : (
          initial
        )}
        <span
          aria-hidden="true"
          className={cn(
            "absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-m3-surface",
            isLocal ? "bg-emerald-400" : "bg-sky-400"
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2.5 w-76 rounded-[26px] overflow-hidden bg-m3-surface-container-low text-m3-on-surface border border-m3-outline-variant/35 shadow-m3-3 z-50 font-m3-brand"
        >
          {/* Banner header */}
          <div className="h-20 w-full relative" style={{ background: banner }}>
            <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-sm text-white text-[10px] font-semibold border border-white/15">
              {isLocal ? "Offline Profile" : "Catalog Profile"}
            </span>
          </div>
          <div className="px-4 pb-3 border-b border-m3-outline-variant/25">
            <div className="flex items-end justify-between -mt-8 mb-2">
              <div className="relative w-16 h-16 rounded-full overflow-hidden border-4 border-m3-surface-container-low bg-m3-primary-container text-m3-on-primary-container grid place-items-center text-xl font-bold shadow-m3-2">
                {avatarSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarSrc} alt="" className="w-full h-full object-cover" />
                ) : (
                  initial
                )}
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full ring-2 ring-m3-surface-container-low",
                    isLocal ? "bg-emerald-400" : "bg-sky-400"
                  )}
                />
              </div>
            </div>
            <div className="font-semibold text-base text-m3-on-surface truncate">
              {displayName}
            </div>
            <div className="text-xs text-m3-on-surface-variant truncate">@{username}</div>

            {isLocal && localMini && (
              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                <div className="rounded-[14px] bg-m3-surface-container px-2 py-1.5">
                  <div className="text-xs font-bold tabular-nums flex items-center justify-center gap-1">
                    <BookOpen className="w-3 h-3 text-m3-primary" />
                    {localMini.books}
                  </div>
                  <div className="text-[10px] text-m3-on-surface-variant">Books</div>
                </div>
                <div className="rounded-[14px] bg-m3-surface-container px-2 py-1.5">
                  <div className="text-xs font-bold tabular-nums flex items-center justify-center gap-1">
                    <Flame className="w-3 h-3 text-amber-400" />
                    {localMini.streak}d
                  </div>
                  <div className="text-[10px] text-m3-on-surface-variant">Streak</div>
                </div>
                <div className="rounded-[14px] bg-m3-surface-container px-2 py-1.5">
                  <div className="text-xs font-bold tabular-nums">
                    {formatReadingDuration(localMini.seconds)}
                  </div>
                  <div className="text-[10px] text-m3-on-surface-variant">Read</div>
                </div>
              </div>
            )}
          </div>

          <div className="p-2 flex flex-col gap-0.5">
            {isLocal ? (
              <>
                <Link
                  role="menuitem"
                  href="/library/profile"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <User className="w-4 h-4 text-m3-primary" />
                  <span>Local Profile &amp; Stats</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/library/profile?tab=shelf"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <BarChart3 className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Bookshelf Breakdown</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/library/profile?tab=bookmarks"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Bookmark className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Bookmarks &amp; Notes</span>
                  {localMini && localMini.bookmarks > 0 && (
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container text-[10px] font-bold tabular-nums">
                      {localMini.bookmarks}
                    </span>
                  )}
                </Link>
                <Link
                  role="menuitem"
                  href="/library/profile?tab=backup"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Download className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Backup &amp; Goals</span>
                </Link>
                {onOpenThemes && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onOpenThemes();
                    }}
                    className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm text-left cursor-pointer"
                  >
                    <Palette className="w-4 h-4 text-m3-on-surface-variant" />
                    <span>Appearance &amp; Themes</span>
                  </button>
                )}
                <Link
                  role="menuitem"
                  href="/library/profile?edit=1"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Settings className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Edit Local Profile</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  role="menuitem"
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <User className="w-4 h-4 text-m3-primary" />
                  <span>View Profile</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/profile?tab=history"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Clock className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Reading History</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/profile?tab=bookmarks"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Bookmark className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Bookmarks</span>
                </Link>
                {onOpenThemes && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      onOpenThemes();
                    }}
                    className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm text-left cursor-pointer"
                  >
                    <Palette className="w-4 h-4 text-m3-on-surface-variant" />
                    <span>Appearance &amp; Themes</span>
                  </button>
                )}
                <Link
                  role="menuitem"
                  href="/profile?edit=1"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <Settings className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Account Settings</span>
                </Link>
                <Link
                  role="menuitem"
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="m3-menu-item rounded-[16px] min-h-[44px] flex items-center gap-3 px-3 text-sm"
                >
                  <ExternalLink className="w-4 h-4 text-m3-on-surface-variant" />
                  <span>Full Profile Page</span>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
