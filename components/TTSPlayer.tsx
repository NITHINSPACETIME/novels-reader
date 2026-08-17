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
                                title="Minimize"
                                aria-label="Minimize audio reader"
                            >
                                <ChevronDown className="w-5 h-5" />
                            </button>
                            <button
                                type="button"
                                onClick={stopTts}
                                className="m3-btn m3-icon-btn m3-btn-standard m3-state m3-focus-ring !w-11 !h-11 shrink-0"
                                title="Close audio reader"
                                aria-label="Close audio reader"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="px-4 pt-2.5 pb-4 flex flex-col gap-3.5">
                            {/* Current sentence preview with M3 container-toned highlight */}
                            {(sentencePreview.before || sentencePreview.active) && (
                                <div
                                    aria-live="polite"
                                    className="rounded-[18px] bg-m3-surface-container px-3.5 py-2.5 shadow-[inset_3px_0_0_var(--m3-primary),inset_0_0_0_1px_color-mix(in_oklab,var(--m3-outline-variant)_28%,transparent)]"
                                >
                                    <div className="flex items-center justify-between gap-2 mb-1 text-[11px] font-medium text-m3-primary">
                                        <span className="inline-flex items-center gap-1.5">
                                            <span
                                                className={cn(
                                                    "w-1.5 h-1.5 rounded-full bg-m3-primary",
                                                    ttsPlaying && !isScrubbing && "opacity-100",
                                                    (!ttsPlaying || isScrubbing) && "opacity-55"
                                                )}
                                            />
                                            {isScrubbing ? `Jump to paragraph ${shownIndex + 1}` : ttsPlaying ? "Now reading" : "Paused at"}
                                        </span>
                                        <span className="text-m3-on-surface-variant tabular-nums">{pct}%</span>
                                    </div>
                                    <p className="text-xs sm:text-[13px] leading-relaxed text-m3-on-surface-variant line-clamp-2 break-words">
                                        {sentencePreview.before}
                                        {sentencePreview.active && (
                                            <mark className="bg-m3-primary-container text-m3-on-primary-container rounded-[6px] px-1 py-[1px] font-medium box-decoration-clone">
                                                {sentencePreview.active}
                                            </mark>
                                        )}
                                        {sentencePreview.after}
                                    </p>
                                </div>
                            )}

                            {/* Progress slider */}
                            <div className="flex flex-col">
                                <input
                                    type="range"
                                    aria-label="Audio progress"
                                    min="0"
                                    max={Math.max(0, total - 1)}
                                    step="1"
                                    value={shownIndex}
                                    onChange={(e) => setSliderValue(parseInt(e.target.value))}
                                    onMouseUp={commitSeek}
                                    onPointerUp={commitSeek}
                                    onTouchEnd={commitSeek}
                                    onKeyUp={commitSeek}
                                    onBlur={commitSeek}
                                    className="w-full h-11 rounded-full appearance-none cursor-pointer one-ui-slider"
                                    style={{
                                        "--slider-track-bg": sliderTrackBackground(total > 1 ? (shownIndex / (total - 1)) * 100 : 0)
                                    } as React.CSSProperties}
                                />
                                <div className="flex justify-between text-xs font-medium text-m3-on-surface-variant tabular-nums px-0.5">
                                    <span>{pct}%</span>
                                    <span>{total} paragraphs</span>
                                </div>
                            </div>

                            {/* Transport controls */}
                            <div className="flex items-center justify-center gap-3.5">
                                <button
                                    type="button"
                                    onClick={prevTtsParagraph}
                                    className="w-14 h-14 min-w-[44px] min-h-[44px] rounded-full bg-m3-secondary-container text-m3-on-secondary-container flex items-center justify-center m3-state m3-focus-ring transition-[border-radius,transform] duration-[420ms] ease-m3-bouncy-fast active:rounded-[18px] active:scale-95 motion-reduce:transition-none"
                                    title="Previous paragraph"
                                    aria-label="Previous paragraph"
                                >
                                    <SkipBack className="w-6 h-6 fill-current" />
                                </button>
                                <button
                                    type="button"
                                    onClick={toggleTtsPlay}
                                    aria-pressed={ttsPlaying}
                                    className="group relative inline-flex items-center justify-center w-24 h-[4.5rem] sm:w-28 sm:h-20 p-0 border-0 bg-transparent cursor-pointer m3-focus-ring rounded-[24px] [filter:drop-shadow(0_4px_10px_rgb(0_0_0/0.24))] transition-transform duration-300 ease-m3-bouncy-fast active:scale-95 motion-reduce:transition-none"
                                    title={ttsPlaying ? "Pause" : "Play"}
                                    aria-label={ttsPlaying ? "Pause" : "Play"}
                                >
                                    <M3Shape
                                        shape={ttsPlaying ? "cookie9" : "circle"}
                                        morphTo={ttsPlaying ? "circle" : "cookie9"}
                                        className="m3-shape-press-only m3-state w-full h-full bg-m3-primary text-m3-on-primary"
                                    >
                                        {ttsPlaying ? <Pause className="w-8 h-8 fill-current" /> : <Play className="w-8 h-8 fill-current ml-1" />}
                                    </M3Shape>
                                </button>
                                <button
                                    type="button"
                                    onClick={nextTtsParagraph}
                                    className="w-14 h-14 min-w-[44px] min-h-[44px] rounded-full bg-m3-secondary-container text-m3-on-secondary-container flex items-center justify-center m3-state m3-focus-ring transition-[border-radius,transform] duration-[420ms] ease-m3-bouncy-fast active:rounded-[18px] active:scale-95 motion-reduce:transition-none"
                                    title="Next paragraph"
                                    aria-label="Next paragraph"
                                >
                                    <SkipForward className="w-6 h-6 fill-current" />
                                </button>
                            </div>

                            {/* Speed */}
                            <div className="flex flex-col gap-2 rounded-[20px] bg-m3-surface-container p-3">
                                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary px-0.5">Speed</span>
                                <div className="m3-btn-group !grid grid-cols-5 w-full" role="group" aria-label="Playback speed">
                                    {SPEED_PRESETS.map((r) => {
                                        const on = Math.abs(ttsRate - r) < 0.05;
                                        return (
                                            <button
                                                key={r}
                                                type="button"
                                                aria-pressed={on}
                                                onClick={() => changeTtsRate(r)}
                                                className={cn(
                                                    "m3-btn m3-btn-sm m3-state m3-focus-ring !w-full !px-1 min-h-[44px] tabular-nums",
                                                    on ? "m3-btn-filled" : "m3-btn-tonal"
                                                )}
                                            >
                                                {r}×
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Voice */}
                            <div className="flex flex-col gap-2 rounded-[20px] bg-m3-surface-container p-3">
                                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary px-0.5">Voice</span>
                                <div className="relative">
                                    <M3Select
                                        label="Voice"
                                        value={ttsVoice}
                                        onChange={(v) => changeTtsVoice(v)}
                                        onOpen={loadVoices}
                                        options={voiceOptions}
                                        searchable
                                        leading={<AudioLines className="w-4 h-4 shrink-0 text-m3-primary" />}
                                        className="w-full h-12 min-h-[44px] rounded-[22px] pl-3.5 pr-3 bg-m3-surface-container-highest text-m3-on-surface text-sm font-medium m3-state"
                                    />
                                </div>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </AnimatePresence>
        </div>
    );
}
