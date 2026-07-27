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

