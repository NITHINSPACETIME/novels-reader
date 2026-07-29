"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Pause, Play, X, Volume2, SkipBack, SkipForward, ChevronDown, ChevronUp, AudioLines } from "lucide-react";
import { M3Select, type M3SelectOption } from "@/components/ui/M3Select";
import { M3Shape } from "@/components/ui/expressive";
import { cn } from "@/lib/utils";

export interface TtsVoiceItem {
    id: string;
    name: string;
    lang: string;
    isNatural: boolean;
}

export interface TTSPlayerProps {
    ttsActive: boolean;
    ttsCollapsed: boolean;
    setTtsCollapsed: (collapsed: boolean) => void;
    ttsPlaying: boolean;
    ttsParagraphs: HTMLElement[];
    ttsCurrentIndex: number;
    sliderValue: number;
    setSliderValue: (val: number) => void;
    ttsVoice: string;
    ttsVoices: TtsVoiceItem[];
    ttsRate: number;
    isLight: boolean;
    isSepia: boolean;
    schemeClass?: string;
    subscribeTtsSentence?: (listener: () => void) => () => void;
    getTtsSentence?: () => string;
    ttsChromeStyle?: React.CSSProperties;
    chromeHeaderSurfaceClass: string;
    chromeIconBtnClass: string;
    chromeSurfaceBtnClass: string;
    chromeSelectClass: string;
    chromeOptionClass: string;
    sliderTrackBackground: (pct: number) => string;
    stopTts: () => void;
    toggleTtsPlay: () => void;
    prevTtsParagraph: () => void;
    nextTtsParagraph: () => void;
    onSeekParagraph: (index: number) => void;
    changeTtsVoice: (voiceName: string) => void;
    changeTtsRate: (rate: number) => void;
    loadVoices: () => void;
}

const SPEED_PRESETS = [0.75, 1, 1.25, 1.5, 2];
const NOOP_SUBSCRIBE = () => () => {};
const EMPTY_SENTENCE = () => "";

/** Built-in neural voices (always available via the TTS route). */
const NEURAL_VOICES: { value: string; label: string }[] = [
    { value: 'voice:narrator', label: '🎙️ Natural Narrator (Ava / US Balanced)' },
    { value: 'voice:male', label: '👨 Deep Storyteller (Matthew / US Male)' },
    { value: 'voice:soft', label: '👩 Soft Reading (Emma / UK Female)' },
    { value: 'voice:british', label: '🇬🇧 British Storyteller (Brian / UK Male)' },
    { value: 'voice:warm', label: '🇮🇳 Expressive Tone (Aditi / IN Female)' },
    { value: 'voice:joanna', label: '👧 Warm & Clear (Joanna / US Female)' },
    { value: 'voice:australian', label: '🇦🇺 Australian Narrator (Russell / AU Male)' },
    { value: 'voice:fast', label: '⚡ Crisp & Energetic (Kimberly / US)' },
    { value: 'voice:calm', label: '🌙 Late Night Calm (Joey / US Male)' },
    { value: 'voice:japanese', label: '🇯🇵 Japanese Novel (Mizuki / JP Female)' },
    { value: 'voice:anime_boy', label: '👦 Japanese Light (Takumi / JP Male)' },
    { value: 'voice:french', label: '🇫🇷 French Narrator (Lea / FR Female)' },
    { value: 'voice:german', label: '🇩🇪 German Narrator (Hans / DE Male)' },
    { value: 'voice:spanish', label: '🇪🇸 Spanish Narrator (Conchita / ES Female)' },
];

export function TTSPlayer({
    ttsActive,
    ttsCollapsed,
    setTtsCollapsed,
    ttsPlaying,
    ttsParagraphs,
    ttsCurrentIndex,
    sliderValue,
    setSliderValue,
    ttsVoice,
    ttsVoices,
    ttsRate,
    isLight,
    isSepia,
    schemeClass,
    subscribeTtsSentence,
    getTtsSentence,
    sliderTrackBackground,
    stopTts,
    toggleTtsPlay,
    prevTtsParagraph,
    nextTtsParagraph,
    onSeekParagraph,
    changeTtsVoice,
    changeTtsRate,
    loadVoices,
}: TTSPlayerProps) {
    const activeScheme = schemeClass ?? (isLight ? (isSepia ? "m3-scheme-sepia" : "m3-scheme-light") : "");
    const shouldReduceMotion = useReducedMotion();
    const liveSentence = useSyncExternalStore(
        subscribeTtsSentence ?? NOOP_SUBSCRIBE,
        getTtsSentence ?? EMPTY_SENTENCE,
        EMPTY_SENTENCE
    );
    const total = ttsParagraphs.length;
    const current = Math.max(0, ttsCurrentIndex);
    const pct = total > 0 ? Math.round((current / Math.max(1, total - 1)) * 100) : 0;
    const shownIndex = sliderValue >= 0 ? sliderValue : current;
    const isScrubbing = sliderValue >= 0;
    const commitSeek = () => {
        if (sliderValue >= 0) {
            onSeekParagraph(sliderValue);
            setSliderValue(-1);
        }
    };
    const spring = shouldReduceMotion
        ? { duration: 0.01 }
        : { type: "spring" as const, stiffness: 520, damping: 28, mass: 0.85 };

    const sentencePreview = useMemo(() => {
        const paraText = (ttsParagraphs[shownIndex]?.textContent || "").replace(/\s+/g, " ").trim();
        if (!paraText) return { before: "", active: "", after: "" };
        if (isScrubbing) return { before: paraText, active: "", after: "" };
        const needle = liveSentence.replace(/\s+/g, " ").trim();
        if (!needle) return { before: "", active: paraText, after: "" };
        const matchIdx = paraText.toLowerCase().indexOf(needle.toLowerCase());
        if (matchIdx === -1) return { before: "", active: needle, after: "" };
        const rawBefore = paraText.slice(0, matchIdx);
        const before = matchIdx > 28
            ? `…${rawBefore.slice(-24).replace(/^\S*\s/, " ")}`
            : rawBefore;
        const active = paraText.slice(matchIdx, matchIdx + needle.length);
        const after = paraText.slice(matchIdx + needle.length);
        return { before, active, after };
    }, [ttsParagraphs, shownIndex, isScrubbing, liveSentence]);

    // Voice picker rows, grouped like the old <optgroup>s (device voices appear once loaded).
    const voiceOptions = useMemo<M3SelectOption[]>(() => {
        const opts: M3SelectOption[] = NEURAL_VOICES.map((v) => ({ ...v, group: "High-quality neural voices" }));
        const device = (group: string, list: typeof ttsVoices) =>
            list.forEach((v) => opts.push({ value: `device:${v.id}`, label: `${v.name} (${v.lang})`, group }));
        device("Browser natural voices", ttsVoices.filter((v) => v.isNatural));
        device("Device system voices", ttsVoices.filter((v) => !v.isNatural && v.lang.toLowerCase().startsWith("en")));
        device("Other device languages", ttsVoices.filter((v) => !v.isNatural && !v.lang.toLowerCase().startsWith("en")));
        return opts;
    }, [ttsVoices]);

    return (
        <div className="fixed inset-x-0 bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] z-50 flex justify-center px-3 sm:px-4 pointer-events-none">
            <AnimatePresence mode="wait">
                {ttsActive && (ttsCollapsed ? (
                    /* ===== COLLAPSED: floating mini player toolbar ===== */
                    <motion.div
                        key="tts-pill"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.72 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.84, transition: { duration: 0.14 } }}
                        transition={spring}
                        style={{ transformOrigin: "50% 100%" }}
                        className={cn("m3-toolbar pointer-events-auto notranslate select-none !font-m3-brand", activeScheme)}
                    >
                        <button
                            type="button"
                            onClick={toggleTtsPlay}
                            aria-pressed={ttsPlaying}
                            title={ttsPlaying ? "Pause" : "Play"}
                            aria-label={ttsPlaying ? "Pause audio" : "Play audio"}
                            className="group relative w-12 h-12 shrink-0 p-0 border-0 bg-transparent flex items-center justify-center rounded-full cursor-pointer m3-focus-ring transition-transform duration-300 ease-m3-bouncy-fast active:scale-95 motion-reduce:transition-none"
                        >
                            <M3Shape
                                shape={ttsPlaying ? "cookie9" : "circle"}
                                morphTo={ttsPlaying ? "circle" : "cookie9"}
                                className="m3-shape-press-only m3-state w-12 h-12 bg-m3-primary text-m3-on-primary"
                            >
                                {ttsPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
                            </M3Shape>
                        </button>
                        <button
                            type="button"
                            onClick={() => setTtsCollapsed(false)}
                            title="Expand audio reader"
                            aria-label="Expand audio reader"
                            className="m3-toolbar-btn gap-2.5 !px-3 min-h-[48px]"
                        >
                            <span className="flex items-end gap-[3px] h-4 text-m3-primary" style={{ opacity: ttsPlaying ? 1 : 0.45 }}>
                                <span className="tts-eq-bar" style={{ animationPlayState: ttsPlaying ? "running" : "paused" }} />
                                <span className="tts-eq-bar" style={{ animationPlayState: ttsPlaying ? "running" : "paused" }} />
                                <span className="tts-eq-bar" style={{ animationPlayState: ttsPlaying ? "running" : "paused" }} />
                            </span>
                            <span className="text-sm font-medium tabular-nums text-m3-on-surface">{pct}%</span>
                            <span className="text-xs font-medium tabular-nums text-m3-on-surface-variant">{ttsRate}×</span>
                            <ChevronUp className="w-5 h-5" />
                        </button>
                        <button
                            type="button"
                            onClick={stopTts}
                            title="Close audio reader"
                            aria-label="Close audio reader"
                            className="m3-toolbar-btn m3-toolbar-icon"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </motion.div>
                ) : (
                    /* ===== EXPANDED: M3 Expressive bottom media player ===== */
                    <motion.div
                        key="tts-panel"
                        role="region"
                        aria-label="Read aloud player"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.86 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.92, transition: { duration: 0.16 } }}
                        transition={spring}
                        style={{ transformOrigin: "50% 100%" }}
                        className={cn(
                            "m3-tts-card pointer-events-auto rounded-[28px] overflow-x-hidden overflow-y-auto overscroll-contain flex flex-col w-full max-w-[26.5rem] max-h-[calc(100dvh-7rem-env(safe-area-inset-bottom,0px))] notranslate select-none !font-m3-brand",
                            activeScheme
                        )}
                    >
                        {/* Header */}
                        <div className="flex items-center gap-3 pl-4 pr-2.5 pt-3.5 pb-1">
                            <M3Shape
                                shape={ttsPlaying ? "sunny8" : "cookie9"}
                                className="w-11 h-11 shrink-0 bg-m3-primary-container text-m3-on-primary-container"
                            >
                                <Volume2 className="w-5 h-5" />
                            </M3Shape>
                            <div className="flex-1 min-w-0">
                                <div className="text-base sm:text-lg font-medium leading-tight tracking-[-0.01em]">Read aloud</div>
                                <div className="text-xs sm:text-sm text-m3-on-surface-variant tabular-nums">
                                    {total > 0 ? `Paragraph ${shownIndex + 1} of ${total}` : "Preparing…"}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setTtsCollapsed(true)}
                                className="m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring !w-11 !h-11 shrink-0"
