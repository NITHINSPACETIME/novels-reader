"use client";

import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";
import { cn } from "@/lib/utils";

export interface ReaderSeekbarHandle {
  paint: (pct: number) => void;
  isSeeking: () => boolean;
}

export const ReaderSeekbar = forwardRef<ReaderSeekbarHandle, { scheme: string }>(
  function ReaderSeekbar({ scheme }, ref) {
    const trackRef = useRef<HTMLDivElement | null>(null);
    const activeTrackRef = useRef<HTMLDivElement | null>(null);
    const inactiveTrackRef = useRef<HTMLDivElement | null>(null);
    const handleRef = useRef<HTMLDivElement | null>(null);
    const tooltipRef = useRef<HTMLDivElement | null>(null);
    const tooltipTextRef = useRef<HTMLSpanElement | null>(null);
    const isSeekingRef = useRef(false);
    const rectRef = useRef<{ left: number; width: number } | null>(null);

    const paint = useCallback((pct: number) => {
      const c = Math.max(0, Math.min(100, pct));
      const rounded = Math.round(c);
      if (activeTrackRef.current) activeTrackRef.current.style.transform = `translate3d(calc(${c}% - 100% - 6px), 0, 0)`;
      if (inactiveTrackRef.current) inactiveTrackRef.current.style.transform = `translate3d(calc(${c}% + 6px), 0, 0)`;
      if (handleRef.current) handleRef.current.style.transform = `translate3d(${c}%, 0, 0)`;
      if (trackRef.current) {
        trackRef.current.setAttribute("aria-valuenow", String(rounded));
        trackRef.current.setAttribute("aria-valuetext", `${rounded}%`);
      }
    }, []);

    const updateTooltip = useCallback((pct: number | null, clientX?: number) => {
      const tip = tooltipRef.current;
      if (!tip) return;
      if (pct === null) {
        tip.style.opacity = "0";
        return;
      }
      const c = Math.max(0, Math.min(100, pct));
      if (tooltipTextRef.current) tooltipTextRef.current.textContent = `${Math.round(c)}%`;
      const halfPill = 24;
      const vw = window.innerWidth || 1280;
      const rawX = clientX ?? (rectRef.current ? rectRef.current.left + (c / 100) * rectRef.current.width : vw / 2);
      const clampedX = Math.max(halfPill + 8, Math.min(vw - halfPill - 8, rawX));
      tip.style.transform = `translate3d(calc(${clampedX}px - 50%), 0, 0)`;
      tip.style.opacity = "1";
    }, []);

    const seekAt = (clientX: number, el: HTMLDivElement) => {
      let rect = rectRef.current;
      if (!rect || rect.width <= 0) {
        const b = el.getBoundingClientRect();
        rect = { left: b.left, width: b.width };
        rectRef.current = rect;
      }
      const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / Math.max(1, rect.width)) * 100));
      const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: (pct / 100) * max, behavior: "auto" });
      paint(pct);
      updateTooltip(pct, clientX);
    };

    const endSeek = (el: HTMLDivElement) => {
      isSeekingRef.current = false;
      rectRef.current = null;
      el.removeAttribute("data-seeking");
      updateTooltip(null);
    };

    useImperativeHandle(
      ref,
      () => ({
        paint,
        isSeeking: () => isSeekingRef.current,
      }),
      [paint]
    );

    return (
      <>
        <div
          ref={trackRef}
          role="slider"
          aria-label="Chapter reading progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          aria-valuetext="0%"
          tabIndex={0}
          onPointerDown={(e) => {
            isSeekingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.setAttribute("data-seeking", "true");
            const b = e.currentTarget.getBoundingClientRect();
            rectRef.current = { left: b.left, width: b.width };
            seekAt(e.clientX, e.currentTarget);
          }}
          onPointerMove={(e) => {
            if (isSeekingRef.current) {
              seekAt(e.clientX, e.currentTarget);
            } else if (e.pointerType === "mouse") {
              let rect = rectRef.current;
              if (!rect || rect.width <= 0) {
                const b = e.currentTarget.getBoundingClientRect();
                rect = { left: b.left, width: b.width };
                rectRef.current = rect;
              }
              const pct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100));
              updateTooltip(pct, e.clientX);
            }
          }}
          onPointerUp={(e) => endSeek(e.currentTarget)}
          onPointerCancel={(e) => endSeek(e.currentTarget)}
          onPointerLeave={() => {
            if (!isSeekingRef.current) {
              rectRef.current = null;
              updateTooltip(null);
            }
          }}
          onKeyDown={(e) => {
            const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
            let nextTop: number | null = null;
            if (e.key === "ArrowRight" || e.key === "ArrowUp") {
              e.preventDefault();
              nextTop = Math.min(max, window.scrollY + Math.max(120, max * 0.05));
            } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
              e.preventDefault();
              nextTop = Math.max(0, window.scrollY - Math.max(120, max * 0.05));
            } else if (e.key === "Home") {
              e.preventDefault();
              nextTop = 0;
            } else if (e.key === "End") {
              e.preventDefault();
              nextTop = max;
            }
            if (nextTop !== null) {
              window.scrollTo({ top: nextTop, behavior: "auto" });
              paint(max > 0 ? (nextTop / max) * 100 : 0);
            }
          }}
          className={cn(
            "m3-seekbar fixed bottom-[env(safe-area-inset-bottom,0px)] md:bottom-0 left-3 right-3 sm:left-5 sm:right-5 h-11 z-[38] select-none touch-none flex items-end pb-0.5 pointer-events-auto cursor-pointer group focus-visible:outline-none",
            scheme
          )}
          title="Click or drag to seek chapter position"
        >
          <div className="relative w-full h-2.5">
            <div className="m3-seekbar-rail absolute inset-0">
              <div className="absolute inset-0 overflow-hidden rounded-l-full">
                <div
                  ref={activeTrackRef}
                  className="w-full h-full rounded-r-[4px] bg-m3-primary will-change-transform"
                  style={{ transform: "translate3d(calc(0% - 100% - 6px), 0, 0)" }}
                />
              </div>
              <div className="absolute inset-0 overflow-hidden rounded-r-full">
                <div
                  ref={inactiveTrackRef}
                  className="w-full h-full rounded-l-[4px] bg-m3-secondary-container will-change-transform"
                  style={{ transform: "translate3d(calc(0% + 6px), 0, 0)" }}
                />
              </div>
            </div>
            <div
              ref={handleRef}
              className="absolute inset-0 pointer-events-none flex items-center will-change-transform"
              style={{ transform: "translate3d(0%, 0, 0)" }}
            >
              <div className={cn("m3-seekbar-handle w-1.5 h-5 rounded-full bg-m3-primary shrink-0", scheme)} />
            </div>
          </div>
        </div>

        <div
          ref={tooltipRef}
          aria-hidden="true"
          className={cn(
            "m3-seekbar-tooltip fixed left-0 bottom-[calc(env(safe-area-inset-bottom,0px)+2.75rem)] md:bottom-11 z-[45] px-2.5 py-1 rounded-full bg-m3-inverse-surface text-m3-inverse-on-surface text-xs font-bold tabular-nums shadow-m3-2 pointer-events-none opacity-0 transition-opacity duration-150 will-change-transform font-m3-brand",
            scheme
          )}
          style={{ transform: "translate3d(0px, 0, 0)" }}
        >
          <span ref={tooltipTextRef}>0%</span>
        </div>
      </>
    );
  }
);
