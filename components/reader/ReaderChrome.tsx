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

