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

  const begin = (y: number, target: Element | null) => {
    tracking = true;
    dragging = false;
    scroller = target ? scrollableParent(target, el) : null;
    startY = lastY = y;
    lastT = performance.now();
    velocity = 0;
  };
  // Returns true while the sheet is being dragged (caller should preventDefault).
  const move = (y: number): boolean => {
    if (!tracking) return false;
    const dy = y - startY;
    if (!dragging) {
      if (dy < 6) {
        if (dy < -4) tracking = false; // scrolling up: leave it alone
        return false;
      }
      if (scroller && scroller.scrollTop > 0) {
        tracking = false;
        return false;
      }
      dragging = true;
      el.style.transition = "none";
      const s = opts.scrim?.();
      if (s) s.style.transition = "none";
    }
    const now = performance.now();
    velocity = (y - lastY) / Math.max(1, now - lastT);
    lastY = y;
    lastT = now;
    const d = Math.max(0, dy);
    el.style.transform = `translateY(${d}px)`;
    const s = opts.scrim?.();
    if (s) s.style.opacity = String(Math.max(0, 1 - d / Math.max(1, el.offsetHeight)));
    return true;
  };
  const end = () => {
    if (!tracking) return;
    tracking = false;
    if (!dragging) return;
    dragging = false;
    const dy = lastY - startY;
    const shouldClose = dy > el.offsetHeight * 0.25 || (velocity > 0.6 && dy > 24);
    const scrim = opts.scrim?.();
    if (shouldClose) {
      el.style.transition = `transform ${exitMs}ms cubic-bezier(0.2, 0, 0, 1)`;
      el.style.transform = "translateY(100%)";
      if (scrim) {
        scrim.style.transition = `opacity ${exitMs}ms cubic-bezier(0.2, 0, 0, 1)`;
        scrim.style.opacity = "0";
      }
      window.setTimeout(opts.onDismiss, exitMs - 20);
    } else {
      // Spring back with a touch of overshoot.
      el.style.transition = "transform 420ms cubic-bezier(0.34, 1.3, 0.64, 1)";
      el.style.transform = "";
      if (scrim) {
        scrim.style.transition = "opacity 200ms cubic-bezier(0.2, 0, 0, 1)";
        scrim.style.opacity = "";
      }
      window.setTimeout(() => {
        el.style.transition = "";
        if (scrim) scrim.style.transition = "";
      }, 440);
    }
  };

  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length !== 1) return;
    const t = e.target as Element;
    // Never hijack text fields, sliders, horizontal scrollers or opt-out regions.
    if (t.closest?.("input, textarea, select, [data-no-sheet-drag]")) return;
    begin(e.touches[0].clientY, t);
  };
  const onTouchMove = (e: TouchEvent) => {
    if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault();
  };
