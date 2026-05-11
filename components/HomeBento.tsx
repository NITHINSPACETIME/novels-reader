"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, BookOpen, Database, Flame, Layers, Library, Palette, PartyPopper, Sparkles } from "lucide-react";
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
import { computeLibrarySnapshot, getLocalProfile, type LibrarySnapshot } from "@/lib/localLibrary";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

export interface DailyPick {
  title: string;
  href: string;
  cover?: string;
}

function contextLine(snap: LibrarySnapshot, hour: number | null): string {
  const late = hour !== null && hour < 5;
  if (snap.chaptersRead === 0) return late ? "Quiet hours are the best for a new story." : "Find something good to read today.";
  if (snap.streak > 1 && snap.readToday) return `${snap.streak} days in a row. Lovely rhythm.`;
  if (snap.streak > 0 && !snap.readToday) return `One chapter today keeps your ${snap.streak}-day streak alive.`;
  if (late) return "It's late. One more chapter?";
  return `${snap.chaptersRead.toLocaleString()} chapters so far. Pick up where you left off.`;
}

const CH_MILESTONES = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000];
const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 365];

function MilestoneToast({ snap }: { snap: LibrarySnapshot | null }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const checked = useRef(false);
  useEffect(() => {
    if (!snap || checked.current) return;
    checked.current = true;
    let seen: { ch?: number; st?: number } = {};
    try {
      seen = JSON.parse(localStorage.getItem("nr_milestones") || "{}") || {};
    } catch {
      /* ignore */
    }
    const ch = [...CH_MILESTONES].reverse().find((m) => snap.chaptersRead >= m) ?? 0;
    const st = [...STREAK_MILESTONES].reverse().find((m) => snap.streak >= m) ?? 0;
    let text: string | null = null;
    if (st > (seen.st ?? 0)) text = `${st}-day reading streak!`;
    else if (ch > (seen.ch ?? 0)) text = `${ch.toLocaleString()} chapters read!`;
    try {
      localStorage.setItem(
        "nr_milestones",
        JSON.stringify({ ch: Math.max(ch, seen.ch ?? 0), st: Math.max(st, seen.st ?? 0) })
      );
    } catch {
      /* ignore */
    }
