"use client";

import { X } from "lucide-react";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { M3_EXPRESSIVE_THEMES } from "@/lib/m3Scheme";
import type { ReaderTheme } from "@/lib/readerTypes";
import { cn } from "@/lib/utils";

export const THEME_ITEMS = [
  { id: "dark", label: "Dark", bg: "#14151b", fg: "#d6d8e0" },
  { id: "oled", label: "OLED", bg: "#000000", fg: "#d4d4dc" },
  { id: "sepia", label: "Sepia", bg: "#f4ecd8", fg: "#3b2f21" },
  { id: "light", label: "Light", bg: "#faf9f6", fg: "#1e1e24" },
  ...M3_EXPRESSIVE_THEMES.map((t) => ({
    id: t.id,
    label: t.name,
    bg: t.swatches[0],
    fg: t.readingInk,
  })),
];

export const READER_THEMES: { id: ReaderTheme; name: string }[] = [
  { id: "oled", name: "OLED" },
  { id: "dark", name: "Dark" },
  { id: "sepia", name: "Sepia" },
  { id: "light", name: "Light" },
  ...M3_EXPRESSIVE_THEMES.map((t) => ({ id: t.id as ReaderTheme, name: t.name })),
];

export const READER_THEME_COLORS: Record<string, { bg: string; fg: string }> = {
  oled: { bg: "#000000", fg: "#d4d4dc" },
  dark: { bg: "#14151b", fg: "#d6d8e0" },
  sepia: { bg: "#f4ecd8", fg: "#3b2f21" },
  light: { bg: "#faf9f6", fg: "#1e1e24" },
  ...Object.fromEntries(M3_EXPRESSIVE_THEMES.map((t) => [t.id, { bg: t.swatches[0], fg: t.readingInk }])),
};

const BG_CONTAINER_STYLE = { transform: "translateZ(0)", contain: "strict" } as const;
const BG_INNER_BLOOM_STYLE = {
  background:
    "radial-gradient(ellipse at center, color-mix(in oklch, var(--m3-primary-container) 70%, transparent) 0%, color-mix(in oklch, var(--m3-primary-container) 35%, transparent) 35%, color-mix(in oklch, var(--m3-primary-container) 10%, transparent) 60%, transparent 75%)",
} as const;
const BG_OUTER_WASH_STYLE = {
  background:
    "radial-gradient(ellipse at center, color-mix(in oklch, var(--m3-tertiary-container) 30%, transparent) 0%, color-mix(in oklch, var(--m3-surface-container) 20%, transparent) 50%, transparent 75%)",
} as const;

export function AmbientBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "absolute top-0 inset-x-0 h-[560px] sm:h-[680px] z-0 select-none pointer-events-none overflow-hidden",
        className
      )}
      style={BG_CONTAINER_STYLE}
    >
      <div
        className="absolute top-16 left-1/2 -translate-x-1/2 w-[90vw] max-w-[1050px] h-[460px] rounded-full pointer-events-none opacity-80"
        style={BG_INNER_BLOOM_STYLE}
      />
      <div
        className="absolute top-24 left-1/2 -translate-x-1/2 w-[98vw] max-w-[1350px] h-[560px] rounded-full pointer-events-none opacity-70"
        style={BG_OUTER_WASH_STYLE}
      />
    </div>
  );
}

export function ThemePickerSheet({
  open,
  onClose,
  theme,
  onSelect,
  title = "Appearance & Themes",
}: {
  open: boolean;
  onClose: () => void;
  theme: string;
  onSelect: (id: string) => void;
  title?: string;
}) {
  return (
    <M3BottomSheet open={open} onClose={onClose} label={title}>
      <div className="px-4 pb-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-m3-brand text-lg font-bold text-m3-on-surface">{title}</h2>
          <button
            type="button"
            aria-label="Close themes"
            onClick={onClose}
            className="w-11 h-11 rounded-full grid place-items-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {THEME_ITEMS.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={theme === t.id}
              onClick={() => onSelect(t.id)}
              className={cn(
                "min-h-[48px] rounded-[16px] px-2 text-xs font-semibold border cursor-pointer active:scale-95 transition-transform",
                theme === t.id ? "border-m3-primary ring-2 ring-m3-primary/40" : "border-m3-outline-variant/40"
              )}
              style={{ backgroundColor: t.bg, color: t.fg }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </M3BottomSheet>
  );
}
