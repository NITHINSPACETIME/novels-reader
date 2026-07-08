"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, List, MoreVertical, Volume2, X } from "lucide-react";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { M3Shape } from "@/components/ui/expressive";
import type { TtsVoiceItem } from "@/components/TTSPlayer";
import type { ReaderTheme } from "@/lib/readerTypes";
import { cn } from "@/lib/utils";

export function useAutoscroll(active: boolean, speed: number) {
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      window.scrollBy(0, speed * 0.8);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, speed]);
}

export const READER_CHROME_CLASSES = {
  sidebar: {
    chromeHeaderSurfaceClass: "bg-m3-surface-container text-m3-on-surface",
    chromeBadgeClass: "bg-m3-primary-container text-m3-on-primary-container",
    chromeIconBtnClass: "m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring",
    chromeDividerBorderClass: "border-m3-outline-variant/30",
    chromeTabTrackClass: "bg-m3-surface-container-highest",
    chromeTabActiveTextClass: "text-m3-on-primary",
    chromeTabInactiveClass: "text-m3-on-surface-variant",
    chromeTabActivePillClass: "bg-m3-primary",
    chromeSurfaceBtnClass: "m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring",
    chromeCardSurfaceClass: "bg-m3-surface-container-low",
  },
  settings: {
    chromeHeaderSurfaceClass: "bg-m3-surface-container text-m3-on-surface",
    chromeDividerBorderClass: "border-m3-outline-variant/30",
    chromeIconBtnClass: "m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring",
    chromeTabTrackClass: "bg-m3-surface-container-highest",
    chromeTabActiveTextClass: "text-m3-on-primary",
    chromeTabInactiveClass: "text-m3-on-surface-variant",
    chromeTabActivePillClass: "bg-m3-primary",
    chromeTabActiveClass: "bg-m3-primary text-m3-on-primary",
    chromeSectionLabelClass: "text-m3-primary",
    chromeBadgeClass: "bg-m3-primary-container text-m3-on-primary-container",
    chromeSurfaceBtnClass: "m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring",
    chromeCardSurfaceClass: "bg-m3-surface-container",
    chromeSelectClass: "h-10 rounded-full bg-m3-surface-container px-3 text-xs",
    chromeOptionClass: "",
  },
  tts: {
    chromeHeaderSurfaceClass: "bg-m3-surface-container-high text-m3-on-surface",
    chromeIconBtnClass: "m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring",
    chromeSurfaceBtnClass: "m3-btn m3-btn-tonal m3-btn-sm m3-state m3-focus-ring",
    chromeSelectClass: "h-10 rounded-full bg-m3-surface-container px-3 text-xs",
    chromeOptionClass: "",
  },
} as const;

export function useReaderTts({
  resetKey,
  selectFirstVoice = false,
}: {
  resetKey: unknown;
  selectFirstVoice?: boolean;
}) {
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsCollapsed, setTtsCollapsed] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsVoiceName, setTtsVoiceName] = useState("voice:narrator");
  const [ttsVoices, setTtsVoices] = useState<TtsVoiceItem[]>([]);
  const [ttsIndex, setTtsIndex] = useState(0);
  const [sliderValue, setSliderValue] = useState(0);
  const [ttsSentences, setTtsSentences] = useState<string[]>([]);
  const ttsSentencesRef = useRef<string[]>([]);
  const ttsIndexRef = useRef(0);
  const prevResetKeyRef = useRef<unknown>(resetKey);
  const ttsListenersRef = useRef<Set<() => void>>(new Set());

  const notifyTts = useCallback(() => {
    for (const cb of ttsListenersRef.current) cb();
  }, []);

  const subscribeTtsSentence = useCallback((listener: () => void) => {
    ttsListenersRef.current.add(listener);
    return () => {
      ttsListenersRef.current.delete(listener);
    };
  }, []);

  const getTtsSentence = useCallback(
    () => ttsSentencesRef.current[ttsIndexRef.current] || "",
    []
  );

  const ttsPseudoParagraphs = useMemo(
    () => ttsSentences.map(() => null as unknown as HTMLElement),
    [ttsSentences]
  );

  const loadVoices = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const mapped: TtsVoiceItem[] = window.speechSynthesis.getVoices().map((v) => ({
      id: v.name,
      name: v.name,
      lang: v.lang,
      isNatural: /natural|neural|google|enhanced/i.test(v.name),
    }));
    if (mapped.length) {
      setTtsVoices(mapped);
      if (selectFirstVoice) {
        setTtsVoiceName((cur) => (cur && cur !== "voice:narrator" ? cur : mapped[0].id));
      }
    }
  }, [selectFirstVoice]);

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setTtsPlaying(false);
  }, []);

  useEffect(() => () => stopTts(), [stopTts]);

  useEffect(() => {
    if (Object.is(prevResetKeyRef.current, resetKey)) return;
    prevResetKeyRef.current = resetKey;
    stopTts();
    ttsSentencesRef.current = [];
    ttsIndexRef.current = 0;
    setTtsSentences([]);
    setTtsIndex(0);
    setSliderValue(0);
    setTtsOpen(false);
    setTtsCollapsed(false);
    notifyTts();
  }, [resetKey, stopTts, notifyTts]);

  const speakRef = useRef<(idx: number) => void>(() => {});
  const speakFrom = useCallback(
    (idx: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      const list = ttsSentencesRef.current;
      if (!list.length) return;
      const safeIdx = Math.max(0, Math.min(list.length - 1, idx));
      window.speechSynthesis.cancel();
      ttsIndexRef.current = safeIdx;
      setTtsIndex(safeIdx);
      setSliderValue(safeIdx);
      notifyTts();
      const utter = new SpeechSynthesisUtterance(list[safeIdx]);
      utter.rate = ttsRate;
      const voice = window.speechSynthesis.getVoices().find((v) => v.name === ttsVoiceName);
      if (voice) utter.voice = voice;
      utter.onend = () => {
        if (safeIdx + 1 < list.length) speakRef.current(safeIdx + 1);
        else setTtsPlaying(false);
      };
      utter.onerror = () => setTtsPlaying(false);
      setTtsPlaying(true);
      window.speechSynthesis.speak(utter);
    },
    [ttsRate, ttsVoiceName, notifyTts]
  );

  useEffect(() => {
    speakRef.current = speakFrom;
  }, [speakFrom]);

  const openTts = useCallback(
    (resolved: string[]) => {
      loadVoices();
      ttsSentencesRef.current = resolved;
      ttsIndexRef.current = 0;
      setTtsSentences(resolved);
      setTtsIndex(0);
      setSliderValue(0);
      notifyTts();
      setTtsOpen(true);
      setTtsCollapsed(false);
    },
    [loadVoices, notifyTts]
  );

  return {
    ttsOpen,
    setTtsOpen,
    ttsCollapsed,
    setTtsCollapsed,
    ttsPlaying,
    ttsRate,
    setTtsRate,
    ttsVoiceName,
    setTtsVoiceName,
    ttsVoices,
    ttsIndex,
    sliderValue,
    setSliderValue,
    ttsSentencesRef,
    subscribeTtsSentence,
    getTtsSentence,
    ttsPseudoParagraphs,
    loadVoices,
    stopTts,
    speakFrom,
    openTts,
  };
}

const QUICK_THEMES: Array<{ id: ReaderTheme; label: string; bg: string; ring: string }> = [
  { id: "oled", label: "OLED", bg: "#000000", ring: "#52525b" },
  { id: "dark", label: "Dark", bg: "#18181b", ring: "#71717a" },
  { id: "sepia", label: "Sepia", bg: "#f4ecd8", ring: "#a88b68" },
  { id: "light", label: "Light", bg: "#ffffff", ring: "#d4d4d8" },
];

export function ReaderFloatingToolbar({
  layout,
  scheme,
  chapterLabel,
  prevHref,
  onPrev,
  hasPrev,
  nextHref,
  onNext,
  hasNext,
  extraButton,
  onOpenTts,
  onOpenMenu,
  onOpenChapters,
}: {
  layout: "vortex" | "pcdock" | "classic" | string;
  scheme: string;
  chapterLabel: number | string;
  prevHref?: string;
  onPrev?: () => void;
  hasPrev: boolean;
  nextHref?: string;
  onNext?: () => void;
  hasNext: boolean;
  extraButton?: React.ReactNode;
  onOpenTts: () => void;
  onOpenMenu: () => void;
  onOpenChapters: () => void;
}) {
  return (
    <div
      className={cn(
        "fixed z-40 flex items-center gap-2.5",
        layout === "pcdock"
          ? "md:right-4 md:top-1/2 md:-translate-y-1/2 md:flex-col md:bottom-auto md:left-auto bottom-[max(1.5rem,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 md:translate-x-0"
          : layout === "classic"
          ? "bottom-4 inset-x-0 justify-center px-3"
          : "bottom-[max(1.5rem,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2",
        scheme
      )}
    >
      <div
        role="toolbar"
        aria-label="Reader toolbar"
        className={cn(
          "m3-toolbar pointer-events-auto min-w-0 max-w-full",
          layout === "pcdock" && "md:flex-col md:h-auto md:w-16 md:py-1.5 md:px-2 md:gap-0.5",
          layout === "classic" && "!rounded-[22px] w-full max-w-3xl justify-between"
        )}
      >
        {hasPrev && prevHref ? (
          <Link href={prevHref} aria-label="Previous" className="m3-toolbar-btn m3-toolbar-icon shrink-0">
            <ArrowLeft className="w-4 h-4" />
          </Link>
        ) : onPrev ? (
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrev}
            aria-label="Previous"
            className="m3-toolbar-btn m3-toolbar-icon shrink-0 disabled:opacity-30 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
        ) : (
          <span className="m3-toolbar-btn m3-toolbar-icon shrink-0 opacity-30">
            <ArrowLeft className="w-4 h-4" />
          </span>
        )}
        {extraButton}
        <button type="button" onClick={onOpenTts} aria-label="Read aloud" className="m3-toolbar-btn m3-toolbar-icon shrink-0 cursor-pointer">
          <Volume2 className="w-4 h-4" />
        </button>
        <button type="button" onClick={onOpenMenu} aria-label="Quick menu" className="m3-toolbar-btn m3-toolbar-icon shrink-0 cursor-pointer">
          <MoreVertical className="w-4 h-4" />
        </button>
        <button type="button" onClick={onOpenChapters} aria-label="Chapters" className="m3-toolbar-btn !px-3 gap-1.5 cursor-pointer">
          <List className="w-4 h-4" />
          <span className={cn("tabular-nums", layout === "pcdock" && "md:hidden")}>{chapterLabel}</span>
        </button>
      </div>

      {hasNext && nextHref ? (
        <Link href={nextHref} aria-label="Next" className="m3-focus-ring rounded-full">
          <M3Shape shape="cookie9" morphTo="circle" className="m3-toolbar-fab-shaped w-14 h-14 bg-m3-primary text-m3-on-primary shadow-m3-3">
            <ArrowRight className="w-5 h-5" />
          </M3Shape>
        </Link>
      ) : hasNext && onNext ? (
        <button type="button" onClick={onNext} aria-label="Next" className="m3-focus-ring rounded-full cursor-pointer">
          <M3Shape shape="cookie9" morphTo="circle" className="m3-toolbar-fab-shaped w-14 h-14 bg-m3-primary text-m3-on-primary shadow-m3-3">
            <ArrowRight className="w-5 h-5" />
          </M3Shape>
        </button>
      ) : null}
    </div>
  );
}

export function ReaderQuickMenuSheet({
  open,
  onClose,
  fontSize,
  onFontSizeChange,
  theme,
  onApplyTheme,
  tiles,
  extraItems,
}: {
  open: boolean;
  onClose: () => void;
  fontSize: number;
  onFontSizeChange: (updater: (prev: number) => number) => void;
  theme: ReaderTheme;
  onApplyTheme: (theme: ReaderTheme) => void;
  tiles: React.ReactNode;
  extraItems?: React.ReactNode;
}) {
  return (
    <M3BottomSheet open={open} onClose={onClose} label="Quick menu">
      <div className="px-4 pb-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-m3-brand text-lg font-bold text-m3-on-surface">Quick Menu</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full grid place-items-center cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Font size and quick theme controls */}
        <div className="flex flex-col gap-2 p-2 rounded-[20px] bg-m3-surface-container">
          <div className="m3-btn-group w-full" role="group" aria-label="Font size">
            <button
              type="button"
              aria-label="Decrease font size"
              onClick={() => onFontSizeChange((prev) => Math.max(12, prev - 1))}
              disabled={fontSize <= 12}
              className="m3-btn m3-btn-tonal m3-btn-sm flex-1 !text-sm cursor-pointer"
            >
              A-
            </button>
            <span className="m3-btn m3-btn-sm m3-btn-surface !px-3 min-w-[64px] tabular-nums pointer-events-none">
              {fontSize}px
            </span>
            <button
              type="button"
              aria-label="Increase font size"
              onClick={() => onFontSizeChange((prev) => Math.min(36, prev + 1))}
              disabled={fontSize >= 36}
              className="m3-btn m3-btn-tonal m3-btn-sm flex-1 !text-base cursor-pointer"
            >
              A+
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Quick reader theme">
            {QUICK_THEMES.map((preset) => {
              const active = theme === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={`Theme ${preset.label}`}
                  aria-pressed={active}
                  onClick={() => onApplyTheme(preset.id)}
                  className={cn(
                    "min-h-[56px] flex flex-col items-center justify-center gap-1 m3-state cursor-pointer transition-[border-radius,background-color] duration-[420ms] ease-m3-bouncy-fast active:rounded-[12px]",
                    active
                      ? "rounded-[16px] bg-m3-primary text-m3-on-primary"
                      : "rounded-[28px] bg-m3-surface-container-highest text-m3-on-surface-variant"
                  )}
                >
                  <span
                    className="w-5 h-5 rounded-full border-2 shrink-0"
                    style={{ backgroundColor: preset.bg, borderColor: preset.ring }}
                  />
                  <span className="text-[11px] font-medium leading-none">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="m3-qtile-grid">{tiles}</div>

        <div className="space-y-1 pt-1">
          {extraItems}
          <button
            type="button"
            onClick={() => {
              onClose();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm cursor-pointer"
          >
            <ArrowUp className="w-4 h-4" />
            <span>Scroll to top</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
            }}
            className="w-full m3-menu-item rounded-[14px] min-h-[44px] flex items-center gap-3 px-3 text-sm cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" />
            <span>Scroll to bottom</span>
          </button>
        </div>
      </div>
    </M3BottomSheet>
  );
}
