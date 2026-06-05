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
