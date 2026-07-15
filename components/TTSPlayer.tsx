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

