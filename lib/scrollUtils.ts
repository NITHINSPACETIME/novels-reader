"use client";

let currentScrollAnimationId: number | null = null;
let activeScrollCleanup: (() => void) | null = null;
let isScrollingActive = false;

export function isSmoothScrolling(): boolean {
  return isScrollingActive;
}

export function getScrollTop(): number {
  if (typeof window === "undefined") return 0;
  return (
    window.scrollY ??
    window.pageYOffset ??
    document.documentElement?.scrollTop ??
    document.body?.scrollTop ??
    0
  );
}

export function getMaxScroll(): number {
  if (typeof window === "undefined") return 0;
  const scrollHeight = Math.max(
    document.documentElement?.scrollHeight ?? 0,
    document.body?.scrollHeight ?? 0
  );
  const clientHeight = window.innerHeight || document.documentElement?.clientHeight || 0;
  return Math.max(0, scrollHeight - clientHeight);
}

export function cancelOngoingScroll(): void {
  isScrollingActive = false;
  if (activeScrollCleanup) {
    const cleanup = activeScrollCleanup;
    activeScrollCleanup = null;
    cleanup();
  }
  if (currentScrollAnimationId !== null) {
    cancelAnimationFrame(currentScrollAnimationId);
    currentScrollAnimationId = null;
  }
}

/**
 * High-performance, bulletproof smooth scroll engine.
 * Solves the native browser limitation where `window.scrollTo({ behavior: 'smooth' })`
 * decelerates and terminates early on long pages (>2500px) or during dynamic layout shifts.
 */
export function smoothScrollTo(
  target: "top" | "bottom" | number,
  options?: {
    duration?: number;
    onComplete?: () => void;
  }
