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
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    if (!(e.target as Element).closest?.("[data-sheet-handle]")) return;
    begin(e.clientY, null);
    const onMove = (ev: PointerEvent) => {
      if (move(ev.clientY)) ev.preventDefault();
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      end();
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  el.addEventListener("touchstart", onTouchStart, { passive: true });
  el.addEventListener("touchmove", onTouchMove, { passive: false });
  el.addEventListener("touchend", end, { passive: true });
  el.addEventListener("touchcancel", end, { passive: true });
  el.addEventListener("pointerdown", onPointerDown);
  return () => {
    el.removeEventListener("touchstart", onTouchStart);
    el.removeEventListener("touchmove", onTouchMove);
    el.removeEventListener("touchend", end);
    el.removeEventListener("touchcancel", end);
    el.removeEventListener("pointerdown", onPointerDown);
  };
}

export interface M3BottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Accessible name for the dialog. */
  label: string;
  /** Extra classes for the sheet surface. */
  className?: string;
  /** Stack order; defaults above most chrome. */
  zIndex?: number;
  /** Max height of the sheet (CSS length). */
  maxHeight?: string;
  /** Hide the drag handle (e.g. full-height sheets with their own header). */
  hideHandle?: boolean;
  role?: "dialog" | "menu";
  /** Inline style for the sheet surface (e.g. custom theme variables). */
  style?: CSSProperties;
  /**
   * When to remove the sheet's history entry on close. "dismiss" (default): only
   * when the user dismisses it (safe for menus whose items navigate). "always":
   * on every close (for pickers whose choices never navigate).
   */
  popHistory?: "dismiss" | "always";
  /** Classes for the content wrapper (defaults to a vertical scroller). */
  bodyClassName?: string;
}

/**
 * Material 3 Expressive modal bottom sheet.
 *
 * Motion runs as CSS animations on the compositor (rise with emphasized
 * decelerate + quick fade in, slide out with emphasized accelerate; see
 * `.m3-sheet` in app/m3.css), so it stays smooth even while the page behind is
 * busy. Swipe down anywhere on the sheet to dismiss; scrim tap / Esc / Android
 * back gesture also close it.
 */
export function M3BottomSheet({
  open,
  onClose,
  children,
  label,
  className,
  zIndex = 130,
  maxHeight = "min(92dvh, 100% - 1rem)",
  hideHandle = false,
  role = "dialog",
  style,
  popHistory = "dismiss",
  bodyClassName,
}: M3BottomSheetProps) {
  const [mounted, setMounted] = useState(false);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  // Set when the user dismisses the sheet itself (scrim, swipe, Esc). Only then
  // do we pop our history entry: when a menu item closes the sheet it usually
  // navigates too, and a history.back() would race the router.
  const userDismissRef = useRef(false);
  const popAlwaysRef = useRef(popHistory === "always");
  useEffect(() => {
    popAlwaysRef.current = popHistory === "always";
  }, [popHistory]);
  // A swipe already slid the sheet off screen: skip the exit animation.
  const skipExitRef = useRef(false);
  const scrimPressRef = useRef(false);

  // Layout effect: a sheet opened in the same click as another closes is in the DOM
  // before the next paint (no frame where neither scrim is there).
  useLayoutEffect(() => setMounted(true), []);

  // Mount / exit-animation lifecycle.
  useEffect(() => {
    if (open) {
      skipExitRef.current = false;
      setClosing(false);
      setRendered(true);
      return;
    }
    if (skipExitRef.current || prefersReducedMotion()) {
      setRendered(false);
      setClosing(false);
      return;
    }
    setClosing(true);
    const t = window.setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  // Modal behaviour while open: scroll lock, Esc, back gesture, focus.
  useEffect(() => {
    if (!open) return;
    lockScroll();
    userDismissRef.current = false;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        userDismissRef.current = true;
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    // Android back gesture / browser back closes the sheet instead of leaving the page.
    let poppedByUs = false;
    const onPop = () => {
      poppedByUs = true;
      onCloseRef.current();
    };
    try {
      history.pushState({ ...(history.state || {}), __m3Sheet: true }, "");
      window.addEventListener("popstate", onPop);
    } catch {
      /* ignore */
    }
    const prevFocus = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => sheetRef.current?.focus({ preventScroll: true }), 30);
    return () => {
      window.clearTimeout(focusTimer);
      unlockScroll();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onPop);
      if (!poppedByUs && (userDismissRef.current || popAlwaysRef.current)) {
        try {
          if (history.state && history.state.__m3Sheet) history.back();
        } catch {
          /* ignore */
        }
      }
      if (prevFocus && document.contains(prevFocus)) prevFocus.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Sheet-to-sheet hand-off: when this sheet opens while another one is leaving
  // (a menu item that opens the next sheet), keep the dim constant: this scrim
  // starts fully shown and the leaving one disappears at once, so the page behind
  // never flashes lighter or doubles up darker. Only the sheets themselves move.
  useLayoutEffect(() => {
    const scrim = scrimRef.current;
    if (!open || !rendered || !mounted || !scrim) return;
    const root = scrim.parentElement;
    const leaving = Array.from(document.querySelectorAll<HTMLElement>("[data-m3-sheet] > .m3-sheet-scrim")).filter(
      (n) => n !== scrim && n.parentElement !== root && n.closest("[data-m3-sheet]")?.querySelector(".m3-sheet[data-closing]"),
    );
    if (!leaving.length) return;
    scrim.setAttribute("data-handoff", "");
    for (const n of leaving) {
      n.style.animation = "none";
      n.style.opacity = "0";
    }
  }, [open, rendered, mounted]);

  // Swipe-to-dismiss.
  useEffect(() => {
    const el = sheetRef.current;
    if (!rendered || !el) return;
    return attachSheetSwipe(el, {
      scrim: () => scrimRef.current,
      onDismiss: () => {
        skipExitRef.current = true;
        userDismissRef.current = true;
        onCloseRef.current();
      },
    });
    // `mounted` too: a sheet created already open renders its element only after mount.
  }, [rendered, mounted]);

  if (!mounted || !rendered) return null;

  const dismiss = () => {
    userDismissRef.current = true;
    onCloseRef.current();
  };

  return createPortal(
    <div data-m3-sheet="" className="fixed inset-0 flex items-end justify-center [contain:layout_style]" style={{ zIndex }}>
      <div
        ref={scrimRef}
        aria-hidden="true"
        data-closing={closing || undefined}
        className="m3-sheet-scrim absolute inset-0 bg-m3-scrim/40"
        // Close only when the press both starts and ends on the scrim.
        onPointerDown={(e) => {
          scrimPressRef.current = e.target === e.currentTarget;
        }}
        onClick={(e) => {
          if (scrimPressRef.current && e.target === e.currentTarget && !closing) dismiss();
          scrimPressRef.current = false;
        }}
      />
      <div
        ref={sheetRef}
        role={role}
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        data-closing={closing || undefined}
        style={{ ...style, maxHeight }}
        className={cn(
          "m3-sheet relative w-full sm:max-w-[640px] flex flex-col overflow-hidden outline-none",
          "rounded-t-[28px] bg-m3-surface-container-low text-m3-on-surface shadow-m3-3 font-m3-brand",
          "pb-[env(safe-area-inset-bottom,0px)]",
          closing && "pointer-events-none",
          className,
        )}
      >
        {!hideHandle && (
          <div data-sheet-handle="" className="flex justify-center pt-3 pb-3 -mb-1 shrink-0 cursor-grab active:cursor-grabbing touch-none">
            <span className="w-8 h-1 rounded-full bg-m3-on-surface-variant/40" />
          </div>
        )}
        <div className={bodyClassName ?? "flex-1 min-h-0 overflow-y-auto overscroll-contain"}>{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export default M3BottomSheet;
