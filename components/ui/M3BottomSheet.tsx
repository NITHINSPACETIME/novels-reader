"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Compact-window detection (phones): shared so every surface agrees.  */
/* ------------------------------------------------------------------ */
const COMPACT_QUERY = "(max-width: 639px)";
function subscribeCompact(cb: () => void) {
  const mq = window.matchMedia(COMPACT_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
/** True on phone-width windows (M3 "compact" window class). */
export function useIsCompact(): boolean {
  return useSyncExternalStore(
    subscribeCompact,
    () => window.matchMedia(COMPACT_QUERY).matches,
    () => false,
  );
}

/*
 * Page scroll lock with a counter so stacked sheets behave. While locked:
 * - the scrollbar's gutter stays reserved, so the page behind never reflows or
 *   jumps sideways when the scrollbar hides (a full-page layout mid-animation);
 * - `data-sheet-open` pauses the page's looping repaint animations (squiggles,
 *   wavy bars) behind the scrim, so every frame goes to the sheet.
 */
let lockCount = 0;
let savedOverflow = "";
let savedGutter = "";
function lockScroll() {
  if (lockCount++ === 0) {
    const root = document.documentElement;
    savedOverflow = root.style.overflow;
    savedGutter = root.style.scrollbarGutter;
    if (root.scrollHeight > root.clientHeight) root.style.scrollbarGutter = "stable";
    root.style.overflow = "hidden";
    root.setAttribute("data-sheet-open", "");
  }
}
function unlockScroll() {
  if (--lockCount <= 0) {
    lockCount = 0;
    const root = document.documentElement;
    root.style.overflow = savedOverflow;
    root.style.scrollbarGutter = savedGutter;
    root.removeAttribute("data-sheet-open");
  }
}

const EXIT_MS = 220;

function prefersReducedMotion() {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/** Nearest vertically scrollable ancestor of `el` inside `stop` (that can actually scroll). */
function scrollableParent(el: Element | null, stop: HTMLElement): HTMLElement | null {
  for (let n = el as HTMLElement | null; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) return n;
    if (n === stop) break;
  }
  return null;
}

/**
 * Swipe-to-dismiss for any sheet element: touch anywhere on it (while its
 * content is scrolled to the top), or drag a `[data-sheet-handle]` with a
 * mouse/pen. Transform-only, written straight to the DOM (no React renders).
 * Past ~25% of the height, or a quick flick, it slides away and calls
 * `onDismiss`; otherwise it springs back.
 */
export function attachSheetSwipe(
  el: HTMLElement,
  opts: { onDismiss: () => void; scrim?: () => HTMLElement | null; exitMs?: number },
): () => void {
  const exitMs = opts.exitMs ?? EXIT_MS;
  let startY = 0;
  let lastY = 0;
  let lastT = 0;
  let velocity = 0;
  let tracking = false;
  let dragging = false;
  let scroller: HTMLElement | null = null;

