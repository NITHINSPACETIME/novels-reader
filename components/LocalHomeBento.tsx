"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Bookmark,
  BookOpen,
  Download,
  Flame,
  FolderOpen,
  Library,
  Palette,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  BentoContinueCard,
  BentoEmptyCtaCard,
  BentoHeroShell,
  BentoPickChip,
  QuickAction,
  StatTile,
  WeekDots,
} from "@/components/ui/BentoPrimitives";
import { UserMenu } from "@/components/UserMenu";
import { formatReadingDuration, type LocalReaderStats, type StoredLocalBook } from "@/lib/localShelfDb";
import type { LocalReaderProfile } from "@/lib/localProfileStore";
import { cn } from "@/lib/utils";

function contextLine(stats: LocalReaderStats | null, profile: LocalReaderProfile, hour: number | null): string {
  const late = hour !== null && hour < 5;
  if (!stats || stats.totalBooks === 0) {
    return late ? "Quiet hours are the best for a new book." : "Import an EPUB, PDF, TXT, or MD file to start reading offline.";
  }
  if (stats.streak > 1 && stats.readToday) return `${stats.streak} days in a row. Lovely rhythm.`;
  if (stats.streak > 0 && !stats.readToday) return `Read today to keep your ${stats.streak}-day streak alive.`;
  if (stats.totalSecondsRead > 0) {
    return `${formatReadingDuration(stats.totalSecondsRead)} read across ${stats.totalBooks} local ${stats.totalBooks === 1 ? "title" : "titles"} · ${profile.dailyGoalMinutes}m daily goal.`;
  }
  if (late) return "It's late. One more chapter?";
  return `${stats.totalBooks} local ${stats.totalBooks === 1 ? "title" : "titles"} stored offline in your browser.`;
}

export function LocalHomeBento({
  books,
  stats,
  profile,
  storageLabel,
  importing,
  importProgress,
  onImportFiles,
  onImportFolder,
  onOpenThemes,
  onSurprise,
}: {
  books: StoredLocalBook[];
  stats: LocalReaderStats | null;
  profile: LocalReaderProfile;
  storageLabel: string | null;
  importing: boolean;
  importProgress: string | null;
  onImportFiles: () => void;
  onImportFolder: () => void;
  onOpenThemes: () => void;
  onSurprise: () => void;
}) {
  const [now, setNow] = useState<Date | null>(null);
  const [dashOpen, setDashOpen] = useState(false);

