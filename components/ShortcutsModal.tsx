import React, { useEffect, useRef } from 'react';
import { X, Keyboard } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { m3SchemeClass } from "@/lib/m3Scheme";

interface ShortcutsModalProps {
    isOpen: boolean;
    onClose: () => void;
    isLight?: boolean;
    isSepia?: boolean;
    theme?: string;
}

export const shortcuts = [
    { key: ['←', 'H'], description: "Previous Chapter" },
    { key: ['→', 'L'], description: "Next Chapter" },
    { key: ['M'], description: "Chapters Sidebar" },
    { key: ['S'], description: "Reader Settings" },
    { key: ['T'], description: "Cycle Theme" },
    { key: ['F'], description: "Toggle Fullscreen" },
    { key: ['C'], description: "Open Comments" },
    { key: ['+', '-'], description: "Adjust Font Size" },
    { key: ['/'], description: "Search Chapters" },
    { key: ['Esc'], description: "Close Menus" },
    { key: ['Ctrl', '/'], description: "Keyboard Shortcuts" },
];

export function ShortcutsModal({ isOpen, onClose, isLight = false, isSepia = false, theme }: ShortcutsModalProps) {
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const shouldReduceMotion = useReducedMotion();

    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        const focusTimer = window.setTimeout(() => {
            closeButtonRef.current?.focus({ preventScroll: true });
        }, 20);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.clearTimeout(focusTimer);
        };
    }, [isOpen, onClose]);

    return (
        <div className={cn("contents", m3SchemeClass(isLight, isSepia, theme))}>
        <AnimatePresence>
            {isOpen && (
                <div className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain flex items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: shouldReduceMotion ? 0.01 : 0.2 }}
                        className="fixed inset-0 bg-m3-scrim/40"
                        onClick={onClose}
                    />

                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-label="Keyboard shortcuts"
                        initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.8, y: 24 }}
                        animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                        exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.9, y: 12, transition: { duration: 0.16 } }}
                        transition={shouldReduceMotion ? { duration: 0.01 } : { type: 'spring', stiffness: 480, damping: 26, mass: 0.85 }}
                        className="relative w-full max-w-lg sm:max-w-2xl rounded-[28px] shadow-m3-3 overflow-hidden flex flex-col max-h-[90dvh] my-auto z-10 font-m3-brand bg-m3-surface-container-high text-m3-on-surface"
                    >
                        <div className="flex items-center gap-3 pl-5 pr-3 pt-5 pb-3 flex-shrink-0">
                            <span className="w-12 h-12 rounded-[16px] bg-m3-secondary-container text-m3-on-secondary-container flex items-center justify-center shrink-0">
                                <Keyboard className="w-6 h-6" />
                            </span>
                            <h2 className="flex-1 text-2xl font-normal leading-tight">Keyboard shortcuts</h2>
                            <button
                                ref={closeButtonRef}
                                type="button"
                                onClick={onClose}
                                aria-label="Close keyboard shortcuts"
                                className="m3-btn m3-icon-btn m3-btn-tonal shrink-0"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="px-4 pb-2 grid grid-cols-1 sm:grid-cols-2 gap-1 overflow-y-auto overscroll-contain flex-1">
                            {shortcuts.map((item, i) => (
                                <div
                                    key={i}
                                    className="flex items-center justify-between gap-3 pl-4 pr-2 min-h-[56px] rounded-[16px] bg-m3-surface-container min-w-0"
                                >
                                    <span className="text-base text-m3-on-surface truncate">
                                        {item.description}
                                    </span>
                                    <div className="flex items-center gap-1 shrink-0">
                                        {item.key.map((k, j) => (
                                            <React.Fragment key={j}>
                                                {j > 0 && (
                                                    <span className="text-xs text-m3-on-surface-variant">
                                                        {item.key[0] === 'Ctrl' ? '+' : 'or'}
                                                    </span>
                                                )}
                                                <kbd className="h-9 min-w-[2.25rem] px-2.5 flex items-center justify-center rounded-[10px] bg-m3-primary-container text-m3-on-primary-container text-sm font-medium font-m3-brand">
                                                    {k}
                                                </kbd>
                                            </React.Fragment>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <p className="px-6 pt-2 pb-5 text-sm text-m3-on-surface-variant flex-shrink-0">
                            Press Ctrl + / anytime to toggle, or Esc to close.
                        </p>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
        </div>
    );
}
