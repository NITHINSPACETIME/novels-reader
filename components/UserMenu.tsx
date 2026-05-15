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
