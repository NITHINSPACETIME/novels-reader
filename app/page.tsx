"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Database,
  FolderOpen,
  Library,
  Palette,
  ShieldCheck,
} from "lucide-react";
import { CountUp, M3Shape, TileDeco } from "@/components/ui/expressive";
import { InstallAppButton } from "@/components/pwa/PwaInstall";
import { ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { getSavedTheme, saveTheme } from "@/lib/localLibrary";
import { listLocalBooks } from "@/lib/localShelfDb";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

export default function HomePage() {
  const [theme, setTheme] = useState("dark");
  const [themeOpen, setThemeOpen] = useState(false);
  const [localCount, setLocalCount] = useState<number | null>(null);

  useEffect(() => {
    setTheme(getSavedTheme());
    listLocalBooks()
      .then((rows) => setLocalCount(rows.length))
      .catch(() => setLocalCount(0));
  }, []);

  const isLight = theme === "light" || theme === "daylight" || theme === "sakura";
  const isSepia = theme === "sepia";
  const scheme = m3SchemeClass(isLight, isSepia, theme);

  useEffect(() => {
    const classes = scheme.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => document.documentElement.classList.remove(...classes);
  }, [scheme]);

  return (
    <div
      className={cn(
        "relative min-h-screen flex flex-col overflow-x-clip bg-m3-surface text-m3-on-surface font-m3-brand",
        scheme
      )}
    >
      {/* Subtle ambient M3 expressive background shapes */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full opacity-[0.12] blur-3xl"
          style={{ background: "var(--m3-primary)" }}
        />
        <div
          className="absolute top-1/3 -right-28 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full opacity-[0.1] blur-3xl"
          style={{ background: "var(--m3-tertiary)" }}
        />
      </div>

