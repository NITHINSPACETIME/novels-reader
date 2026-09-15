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
    gapClass = "gap-2.5",
    footer,
}: {
    label: string;
    badge: string;
    value: number;
    min: number;
    max: number;
    step: number;
    buttonStep?: number;
    sliderAriaLabel: string;
    decAriaLabel: string;
    incAriaLabel: string;
    sliderTrackBackground: (pct: number) => string;
    onStep: (next: number) => void;
    onChange: (next: number) => void;
    onFlush: () => void;
    gapClass?: string;
    footer?: React.ReactNode;
}) {
    const delta = buttonStep ?? step;
    const isFloat = step < 1;
    const clamp = (v: number) => {
        const clamped = Math.max(min, Math.min(max, v));
        return isFloat ? parseFloat(clamped.toFixed(1)) : clamped;
    };
    const pct = ((value - min) / (max - min)) * 100;
    return (
        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
            <div className="flex justify-between items-center px-0.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block">{label}</span>
                <span className="text-xs font-semibold tabular-nums px-2.5 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container">
                    {badge}
                </span>
            </div>
            <div className={cn("flex items-center", gapClass)}>
                <button
                    type="button"
                    onClick={() => onStep(clamp(value - delta))}
                    disabled={value <= min}
                    aria-label={decAriaLabel}
                    className="m3-btn m3-icon-btn m3-btn-tonal m3-touch-target shrink-0"
                >
                    <Minus className="w-4 h-4" />
                </button>
                <div className="flex-1 flex items-center min-h-[44px]">
                    <input
                        type="range"
                        aria-label={sliderAriaLabel}
                        min={min}
                        max={max}
                        step={step}
                        value={value}
                        onChange={(e) => onChange(isFloat ? parseFloat(e.target.value) : parseInt(e.target.value, 10))}
                        onPointerUp={onFlush}
                        onKeyUp={onFlush}
                        onBlur={onFlush}
                        className="w-full h-11 rounded-full appearance-none cursor-pointer one-ui-slider"
                        style={{ '--slider-track-bg': sliderTrackBackground(pct) } as React.CSSProperties}
                    />
                </div>
                <button
                    type="button"
                    onClick={() => onStep(clamp(value + delta))}
                    disabled={value >= max}
                    aria-label={incAriaLabel}
                    className="m3-btn m3-icon-btn m3-btn-tonal m3-touch-target shrink-0"
                >
                    <Plus className="w-4 h-4" />
                </button>
            </div>
            {footer}
        </div>
    );
}

function SettingsToggleRow({
    icon,
    title,
    desc,
    checked,
    onChange,
}: {
    icon: React.ReactNode;
    title: string;
    desc: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
}) {
    return (
        <div className="flex items-center justify-between gap-4 px-3.5 py-3 min-h-[58px]">
            <div className="flex items-center gap-3 min-w-0">
                {icon}
                <div className="min-w-0">
                    <span className="text-sm font-medium block leading-snug text-m3-on-surface">{title}</span>
                    <span className="text-xs mt-0.5 block leading-snug text-m3-on-surface-variant">{desc}</span>
                </div>
            </div>
            <Switch ariaLabel={title} checked={checked} onChange={onChange} />
        </div>
    );
}

function SettingsColorPicker({
    label,
    value,
    pickerValue,
    presets,
    pickerTitle,
    pickerAriaLabel,
    itemAriaPrefix,
    onChange,
    onReset,
}: {
    label: string;
    value: string;
    pickerValue: string;
    presets: Array<{ color: string; name: string }>;
    pickerTitle: string;
    pickerAriaLabel: string;
    itemAriaPrefix: string;
    onChange: (color: string) => void;
    onReset?: () => void;
}) {
    const isCustom = Boolean(value) && !presets.some((p) => p.color.toLowerCase() === value.toLowerCase());
    return (
        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
            <div className="flex justify-between items-center px-0.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block">{label}</span>
                {onReset && value && (
                    <button type="button" onClick={onReset} className="m3-btn m3-btn-xs m3-btn-text m3-touch-target">
                        Theme Default
                    </button>
                )}
            </div>
            <div className="flex items-center gap-1 flex-wrap">
                <label className="relative cursor-pointer shrink-0 inline-flex items-center justify-center min-w-[44px] min-h-[44px] group" title={pickerTitle}>
                    <div
                        className={cn(
                            "w-7 h-7 rounded-full border-2 transition-[transform,border-radius,opacity] duration-200 shadow-xs flex items-center justify-center overflow-hidden [@media(hover:hover)]:group-hover:scale-110 active:scale-95",
                            isCustom
                                ? "border-m3-surface ring-[3px] ring-m3-primary scale-110 rounded-[10px]"
                                : "border-m3-outline-variant opacity-90 [@media(hover:hover)]:hover:opacity-100"
                        )}
                        style={{
                            background: isCustom
                                ? value
                                : 'conic-gradient(from 0deg, #ef4444, #f59e0b, #10b981, #06b6d4, #8b5cf6, #d946ef, #ef4444)'
                        }}
                    >
                        {isCustom && <Check className="w-3.5 h-3.5 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)] stroke-[3]" />}
                    </div>
                    <input
                        type="color"
                        aria-label={pickerAriaLabel}
                        value={pickerValue}
                        onChange={(e) => onChange(e.target.value)}
                        className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                    />
                </label>
                {presets.map((item) => {
                    const isSelected = value.toLowerCase() === item.color.toLowerCase();
                    const darkCheck = onReset && LIGHT_SWATCH_SET.has(item.color);
                    return (
                        <button
                            key={item.color}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => onChange(item.color)}
                            className="min-w-[44px] min-h-[44px] shrink-0 flex items-center justify-center cursor-pointer group m3-focus-ring rounded-full"
                            title={item.name}
                            aria-label={`${itemAriaPrefix} ${item.name}`}
                        >
                            <span
                                className={cn(
                                    "w-7 h-7 rounded-full border-2 [@media(hover:hover)]:group-hover:scale-110 active:scale-95 transition-[transform,border-radius,opacity] duration-200 shadow-xs flex items-center justify-center relative",
                                    isSelected
                                        ? "border-m3-surface ring-[3px] ring-m3-primary scale-110 rounded-[10px]"
                                        : onReset
                                        ? "border-m3-outline-variant opacity-90 [@media(hover:hover)]:hover:opacity-100"
                                        : "border-transparent opacity-90 [@media(hover:hover)]:group-hover:opacity-100"
                                )}
                                style={{ backgroundColor: item.color }}
                            >
                                {isSelected && (
                                    <Check
                                        className={cn(
                                            "w-3.5 h-3.5 stroke-[3]",
                                            darkCheck ? "text-zinc-950" : "text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
                                        )}
                                    />
                                )}
                            </span>
                        </button>
                    );
                })}
            </div>
        </div>
    );
}

export interface SettingsDrawerProps {
    settingsOpen: boolean;
    onClose: () => void;
    isMobileSize: boolean;
    isLight: boolean;
    isSepia: boolean;
    oklchChromeStyle?: React.CSSProperties;
    chromeHeaderSurfaceClass: string;
    chromeDividerBorderClass: string;
    chromeIconBtnClass: string;
    chromeTabTrackClass: string;
    chromeTabActiveTextClass: string;
    chromeTabInactiveClass: string;
    chromeTabActivePillClass: string;
    chromeTabActiveClass: string;
    chromeSectionLabelClass: string;
    chromeBadgeClass: string;
    chromeSurfaceBtnClass: string;
    chromeCardSurfaceClass: string;
    chromeSelectClass: string;
    chromeOptionClass: string;
    sliderTrackBackground: (pct: number) => string;
    settingsTab: 'interface' | 'readability' | 'appearance';
    setSettingsTab: (tab: 'interface' | 'readability' | 'appearance') => void;
    readerLayoutUI: 'classic' | 'pcdock' | 'vortex';
    onSelectReaderLayoutUI: (val: 'classic' | 'pcdock' | 'vortex') => void;
    novelSlug: string;
    customWidth: number;
    setCustomWidth: (w: number) => void;
    margins: 'narrow' | 'normal' | 'wide' | 'custom';
    setMargins: (m: 'narrow' | 'normal' | 'wide' | 'custom') => void;
    updateMarginsForWidth: (w: number) => void;
    textAlign: 'left' | 'justify' | 'center' | 'right';
    setTextAlign: (align: 'left' | 'justify' | 'center' | 'right') => void;
    showReadingTimePill: boolean;
    setShowReadingTimePill: (val: boolean) => void;
    hideIllustrations: boolean;
    setHideIllustrations: (val: boolean) => void;
    autoscrollActive: boolean;
    setAutoscrollActive: (val: boolean) => void;
    autoscrollSpeed: number;
    setAutoscrollSpeed: React.Dispatch<React.SetStateAction<number>>;
    fullPageLang: string;
    translateFullPage: (lang: string) => void;
    fontFamily: ReaderFontFamily;
    setFontFamily: (f: ReaderFontFamily) => void;
    fontSize: number;
    setFontSize: React.Dispatch<React.SetStateAction<number>>;
    lineHeight: number;
    setLineHeight: React.Dispatch<React.SetStateAction<number>>;
    fontWeight: number;
    setFontWeight: React.Dispatch<React.SetStateAction<number>>;
    indentParagraphs: boolean;
    setIndentParagraphs: (v: boolean) => void;
    autoHyphenation: boolean;
    setAutoHyphenation: (v: boolean) => void;
    hasWikiLinks: boolean;
    enableWikiLinks: boolean;
    setEnableWikiLinks: (v: boolean) => void;
    theme: ReaderTheme;
    setTheme: (t: ReaderTheme) => void;
    allThemes: { id: ReaderTheme; name: string }[];
    customAccentColor: string;
    handleColorChange: (c: string) => void;
    fontColor: string;
    effectiveFontColor: string;
    handleFontColorChange: (c: string) => void;
    chapterElapsedRef: React.MutableRefObject<number>;
    resetSettings: () => void;
}

export function SettingsDrawer({
    settingsOpen,
    onClose,
    isMobileSize,
    isLight,
    isSepia,
    oklchChromeStyle,
    sliderTrackBackground,
    settingsTab,
    setSettingsTab,
    readerLayoutUI,
    onSelectReaderLayoutUI,
    novelSlug,
    customWidth,
    setCustomWidth,
    margins,
    setMargins,
    updateMarginsForWidth,
    textAlign,
    setTextAlign,
    showReadingTimePill,
    setShowReadingTimePill,
    hideIllustrations,
    setHideIllustrations,
    autoscrollActive,
    setAutoscrollActive,
    autoscrollSpeed,
    setAutoscrollSpeed,
    fullPageLang,
    translateFullPage,
    fontFamily,
    setFontFamily,
    fontSize,
    setFontSize,
    lineHeight,
    setLineHeight,
    fontWeight,
    setFontWeight,
    indentParagraphs,
    setIndentParagraphs,
    autoHyphenation,
    setAutoHyphenation,
    hasWikiLinks,
    enableWikiLinks,
    setEnableWikiLinks,
    theme,
    setTheme,
    allThemes,
    customAccentColor,
    handleColorChange,
    fontColor,
    effectiveFontColor,
    handleFontColorChange,
    chapterElapsedRef,
    resetSettings,
}: SettingsDrawerProps) {
    const m3Scheme = m3SchemeClass(isLight, isSepia, theme);
    const dragControls = useDragControls();
    const shouldReduceMotion = useReducedMotion();

    const setReaderCssVar = useCallback((name: string, value: string) => {
        if (typeof document === "undefined") return;
        const viewport = document.querySelector('[data-reader-viewport="true"]') as HTMLElement | null;
        (viewport || document.documentElement).style.setProperty(name, value);
    }, []);

    const commitWidthValue = useCallback((w: number) => {
        setCustomWidth(w);
        safeLocalStorageSetItem(`${novelSlug}-custom-width`, String(w));
        updateMarginsForWidth(w);
    }, [novelSlug, setCustomWidth, updateMarginsForWidth]);

    const fmtPx = useCallback((v: number) => `${v}px`, []);
    const fmtStr = useCallback((v: number) => String(v), []);

    // Local draft states so slider drags preview via CSS custom properties without React re-renders.
    const widthRange = useDraftRange(customWidth, '--reader-max-width', fmtPx, commitWidthValue, setReaderCssVar);
    const fontSizeRange = useDraftRange(fontSize, '--reader-font-size', fmtPx, setFontSize, setReaderCssVar);
    const lineHeightRange = useDraftRange(lineHeight, '--reader-line-height', fmtStr, setLineHeight, setReaderCssVar);
    const fontWeightRange = useDraftRange(fontWeight, '--reader-font-weight', fmtStr, setFontWeight, setReaderCssVar);

    const draftWidth = widthRange.draft;
    const draftFontSize = fontSizeRange.draft;
    const draftLineHeight = lineHeightRange.draft;
    const draftFontWeight = fontWeightRange.draft;

    const flushWidth = widthRange.flush;
    const flushFontSize = fontSizeRange.flush;
    const flushLineHeight = lineHeightRange.flush;
    const flushFontWeight = fontWeightRange.flush;

    const flushPendingCommits = useCallback(() => {
        flushWidth();
        flushFontSize();
        flushLineHeight();
        flushFontWeight();
    }, [flushWidth, flushFontSize, flushLineHeight, flushFontWeight]);

    useEffect(() => {
        if (!settingsOpen) {
            flushPendingCommits();
        }
        return () => {
            flushPendingCommits();
        };
    }, [settingsOpen, flushPendingCommits]);

    const settingsPanelContent = (
        <div className="flex flex-col h-full min-h-0 font-sans">
            {/* Header */}
            <div
                onPointerDown={isMobileSize ? (e) => dragControls.start(e) : undefined}
                className={cn(
                    "flex items-center justify-between px-5 pt-1.5 pb-3 shrink-0",
                    isMobileSize && "touch-none"
                )}
            >
                <div className="min-w-0">
                    <h3 className="font-m3-brand text-xl sm:text-2xl leading-7 font-normal text-m3-on-surface">
                        Reader settings
                    </h3>
                    <p className="text-xs mt-0.5 font-normal text-m3-on-surface-variant">
                        Layout, typography &amp; theme
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="m3-btn m3-icon-btn m3-btn-tonal m3-touch-target shrink-0"
                    title="Close settings"
                    aria-label="Close settings"
                >
                    <X />
                </button>
            </div>

            {/* Segmented Tab Bar */}
            <div className="px-4 pb-3 shrink-0">
                <div className="rounded-full bg-m3-surface-container p-1 grid grid-cols-3 gap-1 w-full" role="tablist" aria-label="Settings sections">
                    {[
                        { id: 'interface', label: 'Layout', icon: Layout },
                        { id: 'readability', label: 'Typography', icon: Type },
                        { id: 'appearance', label: 'Theme', icon: Palette }
                    ].map(tab => {
                        const Icon = tab.icon;
                        const isActive = settingsTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                onClick={() => setSettingsTab(tab.id as 'interface' | 'readability' | 'appearance')}
                                className={cn(
                                    "h-11 rounded-full px-1.5 sm:px-2 flex items-center justify-center gap-1 sm:gap-1.5 text-[11px] sm:text-[13px] font-medium whitespace-nowrap overflow-hidden transition-colors duration-200 cursor-pointer m3-focus-ring",
                                    isActive
                                        ? "bg-m3-primary text-m3-on-primary shadow-xs"
                                        : "text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-on-surface"
                                )}
                            >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">{tab.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain no-scrollbar px-4 pb-4 space-y-3">
                {/* 1. LAYOUT / INTERFACE */}
                {settingsTab === 'interface' && (
                    <div className="space-y-3 m3-enter-fade">
                        {/* Layout Mode */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Toolbar Layout
                            </span>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { id: 'vortex' as const, title: 'Floating', sub: 'Bottom Pills' },
                                    { id: 'pcdock' as const, title: 'Side Rail', sub: 'Right Edge' },
                                    { id: 'classic' as const, title: 'Classic', sub: 'Top Bar' }
                                ].map(layoutOpt => {
                                    const isSelected = readerLayoutUI === layoutOpt.id;
                                    const barTone = isSelected ? "bg-m3-primary" : "bg-m3-on-surface-variant/45";
                                    const lineTone = isSelected ? "bg-m3-on-secondary-container/25" : "bg-m3-on-surface-variant/20";
                                    return (
                                        <button
                                            key={layoutOpt.id}
                                            type="button"
                                            aria-pressed={isSelected}
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onSelectReaderLayoutUI(layoutOpt.id);
                                            }}
                                            className={cn(
                                                "p-2 overflow-hidden m3-press flex flex-col items-stretch gap-2 cursor-pointer text-left relative font-sans transition-[transform,border-radius,background-color,color] duration-200 rounded-[18px]",
                                                isSelected
                                                    ? "bg-m3-secondary-container text-m3-on-secondary-container ring-1 ring-m3-primary/50"
                                                    : "bg-m3-surface-container-high text-m3-on-surface-variant"
                                            )}
                                        >
                                            {/* Mini reader wireframe preview */}
                                            <div
                                                aria-hidden="true"
                                                className={cn(
                                                    "relative h-11 w-full rounded-[11px] p-1.5 flex flex-col justify-center gap-1 overflow-hidden",
                                                    isSelected ? "bg-m3-surface-container-low/80" : "bg-m3-surface-container"
                                                )}
                                            >
                                                {layoutOpt.id === 'classic' && (
                                                    <div className={cn("h-1.5 w-full rounded-full mb-0.5", barTone)} />
                                                )}
                                                <div className={cn("space-y-1", layoutOpt.id === 'pcdock' && "pr-2.5")}>
                                                    <div className={cn("h-1 w-4/5 rounded-full", lineTone)} />
                                                    <div className={cn("h-1 w-full rounded-full", lineTone)} />
                                                    <div className={cn("h-1 w-3/5 rounded-full", lineTone)} />
                                                </div>
                                                {layoutOpt.id === 'vortex' && (
                                                    <div className="flex items-center justify-center gap-1 mt-0.5">
                                                        <span className={cn("h-1.5 w-6 rounded-full", barTone)} />
                                                        <span className={cn("h-1.5 w-2.5 rounded-full", barTone)} />
                                                    </div>
                                                )}
                                                {layoutOpt.id === 'pcdock' && (
                                                    <div className={cn("absolute right-1.5 top-1.5 bottom-1.5 w-1.5 rounded-full", barTone)} />
                                                )}
                                            </div>

                                            <div className="flex items-center justify-between gap-1 px-0.5">
                                                <div className="min-w-0">
                                                    <span className="text-[11px] sm:text-xs font-semibold leading-tight block truncate">{layoutOpt.title}</span>
                                                    <span className={cn("text-[10px] leading-tight block truncate", isSelected ? "opacity-85" : "opacity-65")}>
                                                        {layoutOpt.sub}
                                                    </span>
                                                </div>
                                                {isSelected && (
                                                    <span className="w-4 h-4 rounded-full bg-m3-primary text-m3-on-primary flex items-center justify-center shrink-0">
                                                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                                                    </span>
                                                )}
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                            {isMobileSize && readerLayoutUI === 'pcdock' && (
                                <p className="text-[11px] text-m3-on-surface-variant leading-snug px-0.5">
                                    Uses the bottom dock automatically on small screens while keeping Side Rail saved for desktop.
                                </p>
                            )}
                        </div>

                        {/* Content Width */}
                        <SettingsRangeCard
                            label={isMobileSize ? 'Page Margins' : 'Page Width'}
                            badge={isMobileSize
                                ? (draftWidth <= 680 ? 'Compact' : draftWidth <= 1020 ? 'Standard' : 'Spacious')
                                : `${draftWidth}px`}
                            value={draftWidth}
                            min={400}
                            max={1600}
                            step={20}
                            buttonStep={50}
                            sliderAriaLabel="Page Width"
                            decAriaLabel="Decrease page width"
                            incAriaLabel="Increase page width"
                            sliderTrackBackground={sliderTrackBackground}
                            onStep={widthRange.previewImmediate}
                            onChange={widthRange.previewDebounced}
                            onFlush={widthRange.flush}
                            gapClass="gap-2"
                            footer={
                                <div className="rounded-full bg-m3-surface-container-high p-1 grid grid-cols-3 gap-1 w-full" role="group" aria-label="Page width presets">
                                    {[
                                        { id: 'wide', label: 'Compact', widthVal: '600px', width: 600 },
                                        { id: 'normal', label: 'Standard', widthVal: '760px', width: 760 },
                                        { id: 'narrow', label: 'Spacious', widthVal: '1200px', width: 1200 }
                                    ].map(preset => {
                                        const isSelected = draftWidth === preset.width || (margins === preset.id && (preset.id !== 'narrow' || draftWidth >= 1100));
                                        return (
                                            <button
                                                key={preset.id}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    widthRange.resetDraft(preset.width);
                                                    setMargins(preset.id as 'wide' | 'normal' | 'narrow');
                                                    safeLocalStorageSetItem(`${novelSlug}-margins`, preset.id);
                                                    setCustomWidth(preset.width);
                                                    safeLocalStorageSetItem(`${novelSlug}-custom-width`, String(preset.width));
                                                }}
                                                className={cn(
                                                    "h-11 rounded-full px-2 text-xs font-medium flex items-center justify-center gap-1 overflow-hidden transition-colors duration-200 cursor-pointer m3-focus-ring",
                                                    isSelected
                                                        ? "bg-m3-primary text-m3-on-primary shadow-xs"
                                                        : "text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-on-surface"
                                                )}
                                            >
                                                <span>{preset.label}</span>
                                                <span className="text-[10px] opacity-75 font-mono hidden sm:inline">({preset.widthVal})</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            }
                        />

                        {/* Text Alignment */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Text Alignment
                            </span>
                            <div className="rounded-full bg-m3-surface-container-high p-1 grid grid-cols-4 gap-1 w-full" role="group" aria-label="Text alignment">
                                {[
                                    { id: 'left', label: 'Left', icon: AlignLeft },
                                    { id: 'justify', label: 'Justify', icon: AlignJustify },
                                    { id: 'center', label: 'Center', icon: AlignCenter },
                                    { id: 'right', label: 'Right', icon: AlignRight }
                                ].map(align => {
                                    const AIcon = align.icon;
                                    const isSelected = textAlign === align.id;
                                    return (
                                        <button
                                            key={align.id}
                                            type="button"
                                            aria-pressed={isSelected}
                                            onClick={() => setTextAlign(align.id as 'left' | 'justify' | 'center' | 'right')}
                                            className={cn(
                                                "h-11 rounded-full px-1.5 text-xs font-medium flex items-center justify-center gap-1 overflow-hidden transition-colors duration-200 cursor-pointer m3-focus-ring",
                                                isSelected
                                                    ? "bg-m3-primary text-m3-on-primary shadow-xs"
                                                    : "text-m3-on-surface-variant [@media(hover:hover)]:hover:text-m3-on-surface"
                                            )}
                                        >
                                            <AIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span className="truncate">{align.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Reading Experience (Preferences) */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Reading Experience
                            </span>
                            <div className="rounded-[20px] bg-m3-surface-container-high divide-y divide-m3-outline-variant/20 overflow-hidden">
                                <SettingsToggleRow
                                    icon={<Clock className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />}
                                    title="Show Reading Time"
                                    desc="Live session timer badge"
                                    checked={showReadingTimePill}
                                    onChange={(v) => {
                                        setShowReadingTimePill(v);
                                        safeLocalStorageSetItem(`${novelSlug}-show-reading-time`, String(v));
                                    }}
                                />

                                <SettingsToggleRow
                                    icon={<ImageOff className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />}
                                    title="Hide Illustrations"
                                    desc="Pure text distraction-free"
                                    checked={hideIllustrations}
                                    onChange={(v) => {
                                        setHideIllustrations(v);
                                        safeLocalStorageSetItem(`${novelSlug}-hide-illustrations`, String(v));
                                    }}
                                />

                                {/* Autoscroll */}
                                <div className="px-3.5 py-3 space-y-3">
                                    <div className="flex items-center justify-between gap-4 min-h-[34px]">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <Play className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />
                                            <div className="min-w-0">
                                                <span className="text-sm font-medium block leading-snug text-m3-on-surface">Autoscroll</span>
                                                <span className="text-xs mt-0.5 block leading-snug text-m3-on-surface-variant">Hands-free fluid gliding</span>
                                            </div>
                                        </div>
                                        <Switch ariaLabel="Autoscroll" checked={autoscrollActive} onChange={(v) => setAutoscrollActive(v)} />
                                    </div>

                                    {autoscrollActive && (
                                        <div className="pt-1 pl-8 space-y-2 notranslate">
                                            <div className="flex justify-between items-center text-xs">
                                                <span className="font-medium text-m3-on-surface-variant">Scroll Speed</span>
                                                <span className="tabular-nums font-semibold px-2.5 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container">{autoscrollSpeed}x</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setAutoscrollSpeed(prev => Math.max(1, prev - 1))}
                                                    disabled={autoscrollSpeed <= 1}
                                                    aria-label="Decrease autoscroll speed"
                                                    className="m3-btn m3-icon-btn m3-btn-tonal m3-touch-target shrink-0"
                                                >
                                                    <Minus className="w-4 h-4" />
                                                </button>
                                                <div className="flex-1 flex items-center min-h-[44px]">
                                                    <input
                                                        type="range"
                                                        aria-label="Autoscroll Speed"
                                                        min="1"
                                                        max="10"
                                                        step="1"
                                                        value={autoscrollSpeed}
                                                        onChange={(e) => setAutoscrollSpeed(parseInt(e.target.value, 10))}
                                                        className="w-full h-11 rounded-full appearance-none cursor-pointer one-ui-slider"
                                                        style={{
                                                            '--slider-track-bg': sliderTrackBackground(((autoscrollSpeed - 1) / (10 - 1)) * 100)
                                                        } as React.CSSProperties}
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => setAutoscrollSpeed(prev => Math.min(10, prev + 1))}
                                                    disabled={autoscrollSpeed >= 10}
                                                    aria-label="Increase autoscroll speed"
                                                    className="m3-btn m3-icon-btn m3-btn-tonal m3-touch-target shrink-0"
                                                >
                                                    <Plus className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Translate Page */}
                                <div className="flex items-center justify-between gap-3 px-3.5 py-3 min-h-[58px]">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <Globe className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />
                                        <div className="min-w-0">
                                            <span className="text-sm font-medium block leading-snug text-m3-on-surface">Translate Page</span>
                                            <span className="text-xs mt-0.5 block leading-snug text-m3-on-surface-variant">In-line language translation</span>
                                        </div>
                                    </div>
                                    <div className="relative shrink-0 max-w-[140px]">
                                        <M3Select
                                            label="Translate page"
                                            value={fullPageLang}
                                            onChange={(v) => translateFullPage(v)}
                                            options={TRANSLATE_PAGE_OPTIONS}
                                            className="notranslate m3-field w-full !h-11 !rounded-[14px] !pl-3 !pr-2 text-xs font-medium"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* 2. READABILITY / TYPOGRAPHY TAB */}
                {settingsTab === 'readability' && (
                    <div className="space-y-3 m3-enter-fade">
                        {/* Live Prose Preview */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <div className="flex items-center justify-between gap-2 px-0.5">
                                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block">
                                    Live Preview
                                </span>
                                <span className="text-[11px] font-semibold tabular-nums px-2.5 py-0.5 rounded-full bg-m3-primary-container text-m3-on-primary-container">
                                    {draftFontSize}px · {draftLineHeight.toFixed(1)} · {draftFontWeight}
                                </span>
                            </div>
                            <div
                                aria-label="Live typography preview"
                                className="rounded-[20px] px-3.5 py-3 border border-m3-outline-variant/25 max-h-[124px] sm:max-h-[140px] overflow-hidden select-text"
                                style={{
                                    backgroundColor: oklchChromeStyle?.backgroundColor || 'var(--reader-bg, var(--m3-surface))',
                                    color: fontColor || oklchChromeStyle?.color || effectiveFontColor || 'var(--m3-on-surface)',
                                    fontFamily: FONT_FAMILY_MAP[fontFamily] || 'ui-sans-serif, system-ui, sans-serif',
                                    fontSize: `${draftFontSize}px`,
                                    lineHeight: draftLineHeight,
                                    fontWeight: draftFontWeight,
                                    textAlign,
                                    letterSpacing: 'normal',
                                    hyphens: autoHyphenation ? 'auto' : 'manual',
                                    WebkitHyphens: autoHyphenation ? 'auto' : 'manual',
                                }}
                            >
                                <p style={{ margin: 0, marginBottom: indentParagraphs ? '0.35em' : '1.25em', textIndent: 0 }}>
                                    The autumn evening settled quietly over the courtyard as she turned the page.
                                </p>
                                <p style={{ margin: 0, textIndent: indentParagraphs ? '1.5em' : '0' }}>
                                    Every sentence carried the weight of an unspoken promise between them.
                                </p>
                            </div>
                        </div>

                        {/* Font Family Selector */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Font Family
                            </span>
                            <div className="relative">
                                <M3Select
                                    label="Font Family"
                                    value={fontFamily}
                                    onChange={(v) => setFontFamily(v as ReaderFontFamily)}
                                    options={FONT_SELECT_OPTIONS}
                                    className="m3-field w-full !h-12 !rounded-[16px] !pl-4 !pr-3 text-sm font-medium"
                                />
                            </div>
                        </div>

                        <SettingsRangeCard
                            label="Font Size"
                            badge={`${draftFontSize}px`}
                            value={draftFontSize}
                            min={12}
                            max={36}
                            step={1}
                            sliderAriaLabel="Font Size"
                            decAriaLabel="Decrease font size"
                            incAriaLabel="Increase font size"
                            sliderTrackBackground={sliderTrackBackground}
                            onStep={fontSizeRange.previewImmediate}
                            onChange={fontSizeRange.previewDebounced}
                            onFlush={fontSizeRange.flush}
                        />

                        <SettingsRangeCard
                            label="Line Spacing"
                            badge={draftLineHeight.toFixed(1)}
                            value={draftLineHeight}
                            min={1.0}
                            max={3.0}
                            step={0.1}
                            sliderAriaLabel="Line Spacing"
                            decAriaLabel="Decrease line spacing"
                            incAriaLabel="Increase line spacing"
                            sliderTrackBackground={sliderTrackBackground}
                            onStep={lineHeightRange.previewImmediate}
                            onChange={lineHeightRange.previewDebounced}
                            onFlush={lineHeightRange.flush}
                        />

                        <SettingsRangeCard
                            label="Font Weight"
                            badge={String(draftFontWeight)}
                            value={draftFontWeight}
                            min={100}
                            max={900}
                            step={100}
                            sliderAriaLabel="Font Weight"
                            decAriaLabel="Decrease font weight"
                            incAriaLabel="Increase font weight"
                            sliderTrackBackground={sliderTrackBackground}
                            onStep={fontWeightRange.previewImmediate}
                            onChange={fontWeightRange.previewDebounced}
                            onFlush={fontWeightRange.flush}
                        />

                        {/* Text Formatting */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Text Formatting
                            </span>
                            <div className="rounded-[20px] bg-m3-surface-container-high divide-y divide-m3-outline-variant/20 overflow-hidden">
                                <SettingsToggleRow
                                    icon={<Indent className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />}
                                    title="Indent Paragraphs"
                                    desc="Classic novel paragraph indent"
                                    checked={indentParagraphs}
                                    onChange={(v) => setIndentParagraphs(v)}
                                />
                                <SettingsToggleRow
                                    icon={<AlignLeft className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />}
                                    title="Auto-Hyphenation"
                                    desc="Balanced justified line breaks"
                                    checked={autoHyphenation}
                                    onChange={(v) => setAutoHyphenation(v)}
                                />
                                {hasWikiLinks && (
                                    <SettingsToggleRow
                                        icon={<BookOpen className="w-5 h-5 shrink-0 text-m3-on-surface-variant" />}
                                        title="Character Wiki Links"
                                        desc="Tap highlighted names for bios"
                                        checked={enableWikiLinks}
                                        onChange={(v) => setEnableWikiLinks(v)}
                                    />
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* 3. APPEARANCE / THEME TAB */}
                {settingsTab === 'appearance' && (
                    <div className="space-y-3 m3-enter-fade">
                        {/* Material 3 Expressive Swatch Themes */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <div className="flex items-center justify-between px-0.5">
                                <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block">
                                    Material 3 Expressive
                                </span>
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-m3-tertiary-container text-m3-on-tertiary-container">
                                    8 palettes
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5">
                                {M3_EXPRESSIVE_THEMES.map((tItem) => {
                                    const [surfaceHex, primaryHex, tertiaryHex] = tItem.swatches;
                                    const isActive = theme === tItem.id;
                                    const isLightMode = tItem.mode === "light";
                                    return (
                                        <button
                                            key={tItem.id}
                                            type="button"
                                            aria-pressed={isActive}
                                            onClick={() => setTheme(tItem.id as ReaderTheme)}
                                            className={cn(
                                                "group relative flex flex-col gap-2 p-2.5 text-left m3-press cursor-pointer transition-[transform,border-radius,background-color,color] duration-200",
                                                isActive
                                                    ? "rounded-[16px] bg-m3-primary-container/50 ring-2 ring-m3-primary"
                                                    : "rounded-[20px] bg-m3-surface-container-high [@media(hover:hover)]:hover:bg-m3-surface-container-highest"
                                            )}
                                        >
                                            <div
                                                className="h-14 w-full rounded-[12px] relative overflow-hidden p-2 flex flex-col justify-between border"
                                                style={{
                                                    backgroundColor: surfaceHex,
                                                    borderColor: isLightMode ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.1)",
                                                }}
                                            >
                                                <div className="flex items-center gap-1">
                                                    <span className="h-2 w-7 rounded-full" style={{ backgroundColor: primaryHex }} />
                                                    <span className="h-2 w-2 rounded-full opacity-80" style={{ backgroundColor: tertiaryHex }} />
                                                </div>
                                                <div className="flex items-end justify-between">
                                                    <span
                                                        className="w-4 h-4 rounded-sm"
                                                        style={{ backgroundColor: primaryHex, opacity: 0.28 }}
                                                    />
                                                    <M3Shape
                                                        shape={isActive ? "sunny8" : "cookie9"}
                                                        morphTo="circle"
                                                        className="w-5 h-5 m3-shape-press-only"
                                                        style={{ backgroundColor: primaryHex }}
                                                    />
                                                </div>
                                                {isActive && (
                                                    <span
                                                        className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center shadow-xs"
                                                        style={{
                                                            backgroundColor: primaryHex,
                                                            color: isLightMode ? "#ffffff" : "#0b0e18",
                                                        }}
                                                    >
                                                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                                                    </span>
                                                )}
                                            </div>
                                            <div className="px-0.5 min-w-0">
                                                <div className="text-[12px] font-semibold leading-tight truncate text-m3-on-surface">
                                                    {tItem.name}
                                                </div>
                                                <div className="text-[10px] text-m3-on-surface-variant flex items-center gap-1 mt-0.5">
                                                    {isLightMode ? (
                                                        <Sun className="w-2.5 h-2.5 shrink-0" />
                                                    ) : (
                                                        <Moon className="w-2.5 h-2.5 shrink-0" />
                                                    )}
                                                    <span>{isLightMode ? "Light" : "Dark"}</span>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Classic Reader Themes */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                Classic Themes
                            </span>
                            <div className="grid grid-cols-4 gap-2">
                                {[
                                    { id: 'dark', name: 'Dark', bg: '#14151b', lightSwatch: false },
                                    { id: 'light', name: 'Light', bg: '#ffffff', lightSwatch: true },
                                    { id: 'sepia', name: 'Sepia', bg: '#f4ecd8', lightSwatch: true },
                                    { id: 'slatedark', name: 'Tokyo', bg: '#0d1117', lightSwatch: false },
                                    { id: 'midnight', name: 'Midnight', bg: '#0f172a', lightSwatch: false },
                                    { id: 'forest', name: 'Forest', bg: '#1a2321', lightSwatch: false },
                                    { id: 'espresso', name: 'Espresso', bg: '#2b2523', lightSwatch: false },
                                    { id: 'gray', name: 'Gray', bg: '#27272a', lightSwatch: false },
                                ].map((tItem) => {
                                    const isActive = theme === tItem.id;
                                    return (
                                        <button
                                            key={tItem.id}
                                            type="button"
                                            aria-pressed={isActive}
                                            onClick={() => setTheme(tItem.id as ReaderTheme)}
                                            className={cn(
                                                "min-h-[58px] flex flex-col items-center justify-center gap-1.5 p-2 overflow-hidden m3-press text-xs font-medium cursor-pointer relative transition-[transform,border-radius,background-color,color] duration-200",
                                                isActive
                                                    ? "rounded-[14px] bg-m3-secondary-container text-m3-on-secondary-container ring-1 ring-m3-primary/50"
                                                    : "rounded-[16px] bg-m3-surface-container-high text-m3-on-surface-variant"
                                            )}
                                        >
                                            <div
                                                className="w-6 h-6 rounded-full border shadow-inner flex items-center justify-center"
                                                style={{
                                                    backgroundColor: tItem.bg,
                                                    borderColor: tItem.lightSwatch ? 'rgba(0,0,0,0.18)' : 'rgba(255,255,255,0.22)'
                                                }}
                                            >
                                                {isActive && (
                                                    <Check
                                                        className={cn(
                                                            "w-3.5 h-3.5 stroke-[3]",
                                                            tItem.lightSwatch ? "text-zinc-900" : "text-white"
                                                        )}
                                                    />
                                                )}
                                            </div>
                                            <span className="text-[11px] truncate max-w-full">{tItem.name}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* All Themes */}
                        <div className="space-y-2.5 rounded-[28px] bg-m3-surface-container p-4">
                            <span className="text-xs font-semibold uppercase tracking-wider text-m3-primary block px-0.5">
                                All Themes ({allThemes.length})
                            </span>
                            <div className="relative">
                                <M3Select
                                    label="Reader theme"
                                    value={theme}
                                    onChange={(v) => setTheme(v as ReaderTheme)}
                                    options={allThemes.map((tOpt) => ({ value: tOpt.id, label: tOpt.name }))}
                                    className="m3-field w-full !h-12 !rounded-[16px] !pl-4 !pr-3 text-sm font-medium"
                                />
                            </div>
                        </div>

                        <SettingsColorPicker
                            label="Accent Color"
                            value={customAccentColor}
                            pickerValue={customAccentColor}
                            presets={ACCENT_PRESETS}
                            pickerTitle="Custom Color Picker"
                            pickerAriaLabel="Custom Accent Color"
                            itemAriaPrefix="Accent color"
                            onChange={handleColorChange}
                        />

                        <SettingsColorPicker
                            label="Custom Font Color"
                            value={fontColor}
                            pickerValue={effectiveFontColor}
                            presets={FONT_COLOR_PRESETS}
                            pickerTitle="Custom Font Color Picker"
                            pickerAriaLabel="Custom Font Color"
                            itemAriaPrefix="Font color"
                            onChange={handleFontColorChange}
                            onReset={() => handleFontColorChange('')}
                        />
                    </div>
                )}
            </div>

            {/* Modal Footer */}
            <div className="px-4 py-3 flex items-center justify-between gap-3 shrink-0 bg-m3-surface-container-low border-t border-m3-outline-variant/20">
                <div className="flex items-center gap-1.5 text-xs font-medium text-m3-on-surface-variant min-w-0">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">On this chapter: <SettingsElapsed elapsedRef={chapterElapsedRef} active={settingsOpen} /></span>
                </div>
                <button
                    onClick={resetSettings}
                    type="button"
                    className="m3-btn m3-btn-sm m3-btn-tonal m3-touch-target shrink-0"
                >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset defaults</span>
                </button>
            </div>
        </div>
    );

    return (
        <AnimatePresence>
            {settingsOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={shouldReduceMotion ? { duration: 0.01 } : { type: "spring", stiffness: 380, damping: 32, mass: 0.8 }}
                        className="fixed inset-0 bg-m3-scrim/40 z-[65]"
                        onClick={onClose}
                    />
                    {isMobileSize ? (
                        <motion.div
                            data-settings-panel="true"
                            role="dialog"
                            aria-modal="true"
                            aria-label="Reader Settings"
                            initial={shouldReduceMotion ? { opacity: 0 } : { y: "100%", opacity: 0.6 }}
                            animate={shouldReduceMotion ? { opacity: 1 } : { y: 0, opacity: 1 }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { y: "100%", opacity: 0 }}
                            transition={shouldReduceMotion ? { duration: 0.01 } : { type: "spring", stiffness: 380, damping: 30, mass: 0.9 }}
                            drag="y"
                            dragListener={false}
                            dragControls={dragControls}
                            dragConstraints={{ top: 0, bottom: 0 }}
                            dragElastic={{ top: 0, bottom: 0.6 }}
                            onDragEnd={(_, info) => { if (info.offset.y > 120 || info.velocity.y > 600) onClose(); }}
                            className={cn(
                                "fixed bottom-0 left-0 right-0 z-[70] w-full max-w-lg mx-auto pb-[env(safe-area-inset-bottom,0px)] rounded-t-[28px] border-0 shadow-m3-3 max-h-[88dvh] flex flex-col overflow-hidden select-none font-sans",
                                m3Scheme,
                                "bg-m3-surface-container-low text-m3-on-surface"
                            )}
                            style={{
                                WebkitOverflowScrolling: 'touch',
                                ...oklchChromeStyle
                            }}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            <div
                                onPointerDown={(e) => dragControls.start(e)}
                                className="pt-3 pb-2 shrink-0 cursor-grab active:cursor-grabbing touch-none flex justify-center"
                            >
                                <div className="m3-drag-handle !m-0" />
                            </div>
                            {settingsPanelContent}
                        </motion.div>
                    ) : (
                        <motion.div
                            data-settings-panel="true"
                            role="dialog"
                            aria-modal="true"
                            aria-label="Reader Settings"
                            initial={shouldReduceMotion ? { opacity: 0 } : { x: "105%", opacity: 0.5 }}
                            animate={shouldReduceMotion ? { opacity: 1 } : { x: 0, opacity: 1 }}
                            exit={shouldReduceMotion ? { opacity: 0 } : { x: "105%", opacity: 0 }}
                            transition={shouldReduceMotion ? { duration: 0.01 } : { type: "spring", stiffness: 400, damping: 30, mass: 0.9 }}
                            className={cn(
                                "fixed top-[max(0.75rem,env(safe-area-inset-top,0px))] right-[max(0.75rem,env(safe-area-inset-right,0px))] bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] z-[70] w-[calc(100vw-24px)] max-w-[420px] rounded-[28px] border-0 shadow-m3-3 overflow-hidden flex flex-col select-none font-sans",
                                m3Scheme,
                                "bg-m3-surface-container-low text-m3-on-surface"
                            )}
                            style={oklchChromeStyle}
                            onClick={(e) => e.stopPropagation()}
                            onMouseDown={(e) => e.stopPropagation()}
                        >
                            {settingsPanelContent}
                        </motion.div>
                    )}
                </>
            )}
        </AnimatePresence>
    );
}
