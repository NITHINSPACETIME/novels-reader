import { cn } from "@/lib/utils";
import type { CSSProperties } from "react";

/**
 * Material 3 Expressive wavy (squiggly) linear progress indicator.
 *
 * - `value` 0–100 renders a determinate bar: wavy active indicator, gap,
 *   flat track and a stop dot. Omit `value` for the indeterminate sweep.
 * - `flat` drops the wave (e.g. when paused) but keeps the M3 gap + stop.
 * Pure CSS (see `.m3-wavy` in app/m3.css), so it is safe in server components.
 */
export function WavyProgress({
  value,
  flat = false,
  className,
  style,
  label,
}: {
  value?: number;
  flat?: boolean;
  className?: string;
  style?: CSSProperties;
  label?: string;
}) {
  const indeterminate = typeof value !== "number" || !Number.isFinite(value);
  const pct = indeterminate ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={indeterminate ? undefined : Math.round(pct)}
      data-flat={flat || undefined}
      data-complete={pct >= 100 || undefined}
      className={cn("m3-wavy", indeterminate && "m3-wavy-indeterminate", className)}
      style={style}
    >
      <span
        className="m3-wavy-active"
        style={indeterminate ? undefined : { width: pct <= 0 ? 0 : `max(8px, calc(${pct}% - 4px))` }}
      />
      <span className="m3-wavy-track" />
      {!indeterminate && <span className="m3-wavy-stop" />}
    </div>
  );
}

export default WavyProgress;
