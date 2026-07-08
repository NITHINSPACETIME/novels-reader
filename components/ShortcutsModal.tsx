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

