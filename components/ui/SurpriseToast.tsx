"use client";

import { X } from "lucide-react";
import { ExpressiveLoader } from "@/components/ui/expressive";
import { recoverCoverImage } from "@/lib/readerImages";

export function SurpriseToast({
  title,
  cover,
  statusText,
  onDismiss,
}: {
  title: string;
  cover?: string;
  statusText: string;
  onDismiss: () => void;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{ bottom: "calc(max(5.5rem, env(safe-area-inset-bottom, 0px) + 5rem))" }}
      className="m3-tab-in fixed left-3 right-3 sm:left-auto sm:right-6 z-[120] sm:w-full max-w-[calc(100vw-1.5rem)] sm:max-w-sm rounded-[24px] bg-m3-surface-container-high text-m3-on-surface shadow-m3-3 ring-1 ring-m3-outline-variant/25 p-3 pr-2 font-m3-brand"
    >
      <div className="flex items-center gap-3">
        {cover ? (
          <div className="w-11 h-14 rounded-[14px] shrink-0 overflow-hidden bg-m3-primary-container shadow-m3-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cover}
              alt={title}
              referrerPolicy="no-referrer"
              onError={(e) => recoverCoverImage(e.currentTarget)}
              className="w-full h-full object-cover"
            />
          </div>
        ) : (
          <div className="w-12 h-12 rounded-[16px] shrink-0 flex items-center justify-center bg-m3-primary-container text-m3-on-primary-container">
            <ExpressiveLoader size={28} bare className="text-current" label={statusText} />
          </div>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm sm:text-base font-medium truncate text-m3-on-surface">
            Surprise pick: {title}
          </p>
          <div className="flex items-center gap-1.5 text-xs sm:text-sm text-m3-on-surface-variant">
            <ExpressiveLoader size={14} bare className="text-current" label={statusText} />
            <span>{statusText}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="m3-btn m3-icon-btn m3-btn-sm m3-btn-standard m3-state m3-focus-ring !min-h-[44px] !min-w-[44px] shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
