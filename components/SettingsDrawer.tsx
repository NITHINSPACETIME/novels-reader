"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useDragControls, useReducedMotion } from "framer-motion";
import {
    X, Layout, Type, Palette, Minus, Plus,
    AlignLeft, AlignJustify, AlignCenter, AlignRight, Clock, ImageOff, Play,
    Globe, Indent, BookOpen, Check, RotateCcw, Sun, Moon
} from "lucide-react";
import { cn } from "@/lib/utils";
import { safeLocalStorageSetItem } from "@/lib/safeStorage";
import { M3Select, type M3SelectOption } from "@/components/ui/M3Select";
import { FONT_FAMILY_MAP } from "@/lib/readerFonts";
import { M3Shape } from "@/components/ui/expressive";
import { M3_EXPRESSIVE_THEMES, m3SchemeClass } from "@/lib/m3Scheme";
import type { ReaderTheme, ReaderFontFamily } from "@/lib/readerTypes";

/** Reader font choices; each row previews its own typeface. */
const FONT_SELECT_OPTIONS: M3SelectOption[] = ([
    { value: 'alegreya', label: 'Alegreya (Book Serif)' },
    { value: 'serif', label: 'Playfair (Display Serif)' },
    { value: 'sans', label: 'Inter (Modern Sans)' },
    { value: 'merriweather', label: 'Merriweather (Classic Serif)' },
    { value: 'roboto', label: 'Roboto (Clean Sans)' },
    { value: 'lora', label: 'Lora (Elegant Serif)' },
    { value: 'bookerly', label: 'Bookerly (E-Reader Serif)' },
    { value: 'monospace', label: 'Monospace (Code)' },
    { value: 'ebgaramond', label: 'EB Garamond' },
    { value: 'crimsonpro', label: 'Crimson Pro' },
    { value: 'georgia', label: 'Georgia' },
    { value: 'verdana', label: 'Verdana' },
    { value: 'arial', label: 'Arial' },
    { value: 'timesnewroman', label: 'Times New Roman' },
    { value: 'helvetica', label: 'Helvetica' },
    { value: 'tahoma', label: 'Tahoma' },
    { value: 'systemui', label: 'System UI' },
    { value: 'trebuchetms', label: 'Trebuchet MS' },
    { value: 'couriernew', label: 'Courier New' },
] as { value: string; label: string }[]).map((o) => ({ ...o, labelStyle: { fontFamily: FONT_FAMILY_MAP[o.value as ReaderFontFamily] } }));

/** Full-page translation targets ("" = original English). */
const TRANSLATE_PAGE_OPTIONS: M3SelectOption[] = [
    { value: '', label: 'Original (English)', short: 'Original' },
    { value: 'es', label: 'Spanish' },
    { value: 'fr', label: 'French' },
    { value: 'de', label: 'German' },
    { value: 'ja', label: 'Japanese' },
    { value: 'zh-CN', label: 'Chinese (Simp)' },
    { value: 'pt', label: 'Portuguese' },
    { value: 'it', label: 'Italian' },
    { value: 'ru', label: 'Russian' },
    { value: 'ar', label: 'Arabic' },
    { value: 'hi', label: 'Hindi' },
    { value: 'ko', label: 'Korean' },
];

const formatReadingTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    const pad = (num: number) => String(num).padStart(2, '0');
    if (h > 0) return `${h}h ${pad(m)}m ${pad(s)}s`;
    return `${m}m ${pad(s)}s`;
};

function SettingsElapsed({ elapsedRef, active }: { elapsedRef: React.MutableRefObject<number>; active: boolean }) {
    const [seconds, setSeconds] = useState(0);
    useEffect(() => {
        setSeconds(elapsedRef.current);
        if (!active) return;
        const id = setInterval(() => {
            setSeconds(elapsedRef.current);
        }, 1000);
        return () => clearInterval(id);
    }, [active, elapsedRef]);
    return <>{formatReadingTime(seconds)}</>;
}

const Switch = ({
    checked,
    onChange,
    ariaLabel,
}: {
    checked: boolean;
    onChange: (checked: boolean) => void;
    ariaLabel?: string;
}) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel}
        onClick={() => onChange(!checked)}
        className="m3-switch m3-touch-target shrink-0"
    >
        <span className="m3-switch-thumb" aria-hidden="true">
            <Check strokeWidth={3} />
        </span>
    </button>
);

const ACCENT_PRESETS = ["#ef4444", "#f59e0b", "#8b5cf6", "#d946ef", "#10b981", "#06b6d4"].map((color) => ({ color, name: color }));
const FONT_COLOR_PRESETS = [
    { color: '#111827', name: 'Charcoal' },
    { color: '#433022', name: 'Sepia Dark' },
    { color: '#cbd5e1', name: 'Slate Light' },
    { color: '#ffffff', name: 'Pure White' },
    { color: '#fef3c7', name: 'Warm Cream' },
    { color: '#9ca3af', name: 'Zinc Gray' },
    { color: '#fcd34d', name: 'Soft Amber' },
    { color: '#6ee7b7', name: 'Soft Mint' },
    { color: '#7dd3fc', name: 'Soft Sky' },
    { color: '#d8b4fe', name: 'Lavender' },
];
const LIGHT_SWATCH_SET = new Set(["#ffffff", "#fef3c7", "#cbd5e1", "#6ee7b7", "#7dd3fc", "#fcd34d", "#d8b4fe", "#9ca3af"]);

function useDraftRange(
    externalValue: number,
    cssVar: string,
    formatCss: (v: number) => string,
    onCommit: (v: number) => void,
    setReaderCssVar: (name: string, value: string) => void,
) {
    const [draft, setDraft] = useState(externalValue);
    const pendingRef = useRef<number | null>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        if (pendingRef.current === null) setDraft(externalValue);
    }, [externalValue]);

    const clearTimer = useCallback(() => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const commit = useCallback((v: number) => {
        clearTimer();
        pendingRef.current = null;
        onCommit(v);
    }, [clearTimer, onCommit]);

    const previewImmediate = useCallback((v: number) => {
        setDraft(v);
        setReaderCssVar(cssVar, formatCss(v));
        commit(v);
    }, [cssVar, formatCss, commit, setReaderCssVar]);

    const previewDebounced = useCallback((v: number) => {
        setDraft(v);
        pendingRef.current = v;
        setReaderCssVar(cssVar, formatCss(v));
        clearTimer();
        timerRef.current = setTimeout(() => {
            if (pendingRef.current !== null) commit(pendingRef.current);
        }, 200);
    }, [cssVar, formatCss, clearTimer, commit, setReaderCssVar]);

    const flush = useCallback(() => {
        if (pendingRef.current !== null) commit(pendingRef.current);
    }, [commit]);

    const resetDraft = useCallback((v: number) => {
        clearTimer();
        pendingRef.current = null;
        setDraft(v);
        setReaderCssVar(cssVar, formatCss(v));
    }, [clearTimer, cssVar, formatCss, setReaderCssVar]);

    return { draft, previewImmediate, previewDebounced, flush, resetDraft };
}

function SettingsRangeCard({
    label,
    badge,
    value,
    min,
    max,
    step,
    buttonStep,
    sliderAriaLabel,
    decAriaLabel,
    incAriaLabel,
    sliderTrackBackground,
    onStep,
    onChange,
    onFlush,
