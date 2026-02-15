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
): void {
  if (typeof window === "undefined") return;

  cancelOngoingScroll();

  const maxScroll = getMaxScroll();
  const resolveTargetY = (currentMaxScroll: number): number => {
    if (target === "top") return 0;
    if (target === "bottom") return currentMaxScroll;
    return Math.max(0, Math.min(target, currentMaxScroll));
  };

  const startY = getScrollTop();
  let targetY = resolveTargetY(maxScroll);
  const distance = Math.abs(targetY - startY);

  // Set directional dataset so mobile headers / navigation adapt immediately
  if (document.documentElement && distance > 2) {
    document.documentElement.dataset.scrollDirection =
      target === "top" || (typeof target === "number" && targetY < startY) ? "up" : "down";
  }

  const prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Respect reduced motion or skip animation if already at destination (within 2px)
  if (prefersReducedMotion || distance <= 2) {
    window.scrollTo(0, targetY);
    options?.onComplete?.();
    return;
  }

  // Smooth, snappy duration (260ms to 500ms max, logarithmic scale)
  const duration = options?.duration ?? Math.min(500, Math.max(260, Math.log2(distance + 1) * 40));
  const startTime = performance.now();

  const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

  let interrupted = false;
  let frameCount = 0;

  const removeUserListeners = () => {
    window.removeEventListener("wheel", onUserInteraction);
    window.removeEventListener("touchstart", onUserInteraction);
    window.removeEventListener("pointerdown", onUserInteraction);
  };

  const cleanup = () => {
    isScrollingActive = false;
    interrupted = true;
    removeUserListeners();
  };

  const onUserInteraction = () => {
    cancelOngoingScroll();
  };

  isScrollingActive = true;
  activeScrollCleanup = cleanup;
  window.addEventListener("wheel", onUserInteraction, { passive: true });
  window.addEventListener("touchstart", onUserInteraction, { passive: true });
  window.addEventListener("pointerdown", onUserInteraction, { passive: true });

  const step = (currentTime: number) => {
    if (interrupted) {
      isScrollingActive = false;
      return;
    }

    const elapsed = currentTime - startTime;
    const progress = Math.min(1, elapsed / duration);

    // Throttle synchronous scrollHeight reads to every 10 frames (plus final snap) on dynamic bottom scrolls
    if (target === "bottom" && (progress >= 1 || (frameCount > 0 && frameCount % 10 === 0))) {
      targetY = getMaxScroll();
    }
    frameCount += 1;

    const eased = easeOutQuart(progress);
    const currentY = startY + (targetY - startY) * eased;
    window.scrollTo(0, currentY);

    if (progress < 1) {
      currentScrollAnimationId = requestAnimationFrame(step);
    } else {
      // Guaranteed final snap to exact target position
      window.scrollTo(0, targetY);
      isScrollingActive = false;
      currentScrollAnimationId = null;
      if (activeScrollCleanup === cleanup) {
        activeScrollCleanup = null;
      }
      removeUserListeners();
      options?.onComplete?.();
    }
  };

  currentScrollAnimationId = requestAnimationFrame(step);
}

