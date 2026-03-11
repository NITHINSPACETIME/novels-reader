"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * Number that rolls up to its value (expo ease-out). Starts from 0 on mount and
 * from the previous value on updates. Digits are written straight to the DOM
 * each frame, so rolling numbers never re-render React.
 */
export function CountUp({
  value,
  format = (n) => Math.round(n).toLocaleString(),
  duration = 900,
  delay = 120,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const shownRef = useRef<number | null>(null);
  const formatRef = useRef(format);
  useLayoutEffect(() => {
    formatRef.current = format;
  });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fmt = (n: number) => formatRef.current(n);
    const reduce = prefersReducedMotion();
    const from = shownRef.current ?? (reduce ? value : 0);
    if (reduce || from === value) {
      shownRef.current = value;
      el.textContent = fmt(value);
      return;
    }
    el.textContent = fmt(from);
    let raf = 0;
    let start = 0;
    const timer = window.setTimeout(() => {
      const tick = (t: number) => {
        if (!start) start = t;
        const p = Math.min(1, (t - start) / duration);
        const eased = p === 1 ? 1 : 1 - 2 ** (-10 * p);
        const v = p === 1 ? value : Math.round(from + (value - from) * eased);
        shownRef.current = v;
        el.textContent = fmt(v);
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    }, delay);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
    };
  }, [value, duration, delay]);

  return <span ref={ref} className={cn("tabular-nums", className)} suppressHydrationWarning />;
}

/* ---- M3 Expressive shapes ------------------------------------------------
   Every shape is a 72-point polygon, so CSS can morph one into another with a
   clip-path transition (cookie -> circle on hover/press). */
const POINTS = 72;

function radialPolygon(r: (theta: number) => number): string {
  const rs: number[] = [];
  for (let i = 0; i < POINTS; i++) rs.push(r((i / POINTS) * Math.PI * 2));
  const max = Math.max(...rs);
  const pts = rs.map((ri, i) => {
    const theta = (i / POINTS) * Math.PI * 2 - Math.PI / 2;
    const k = (ri / max) * 50;
    return `${(50 + k * Math.cos(theta)).toFixed(2)}% ${(50 + k * Math.sin(theta)).toFixed(2)}%`;
  });
  return `polygon(${pts.join(",")})`;
}

export const M3_SHAPES = {
  circle: radialPolygon(() => 1),
  cookie9: radialPolygon((t) => 1 + 0.075 * Math.cos(9 * t)),
  cookie12: radialPolygon((t) => 1 + 0.05 * Math.cos(12 * t)),
  clover4: radialPolygon((t) => 1 + 0.2 * Math.cos(4 * t)),
  sunny8: radialPolygon((t) => 1 + 0.06 * Math.cos(8 * t)),
  pentagon: radialPolygon((t) => 1 + 0.09 * Math.cos(5 * t)),
  burst10: radialPolygon((t) => 1 + 0.12 * Math.cos(10 * t)),
} as const;

export type M3ShapeName = keyof typeof M3_SHAPES;

