"use client";

import { useEffect, useState } from "react";
import { Download, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { cn, withBasePath } from "@/lib/utils";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

// Keep deferred prompt across Next.js client navigations so 1-tap install works everywhere
let cachedPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notify() {
  for (const cb of listeners) cb();
}

export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      cachedPrompt = e as BeforeInstallPromptEvent;
      notify();
    };
    const onInstalled = () => {
      cachedPrompt = null;
      notify();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(withBasePath("/sw.js")).catch(() => {});
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return null;
}

export function usePwaInstall() {
  const [canPrompt, setCanPrompt] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const standalone =
      window.matchMedia?.("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    setInstalled(Boolean(standalone));
    setIsIos(/iphone|ipad|ipod/i.test(window.navigator.userAgent));
    setCanPrompt(Boolean(cachedPrompt));

    const sync = () => {
      setCanPrompt(Boolean(cachedPrompt));
      const nowStandalone =
        window.matchMedia?.("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      setInstalled(Boolean(nowStandalone));
    };
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const promptInstall = async (): Promise<"accepted" | "dismissed" | "manual"> => {
    if (!cachedPrompt) return "manual";
    const ev = cachedPrompt;
    cachedPrompt = null;
    notify();
    try {
      await ev.prompt();
      const choice = await ev.userChoice;
      if (choice.outcome === "accepted") setInstalled(true);
      return choice.outcome;
    } catch {
      return "dismissed";
    }
  };

  return { canPrompt, installed, isIos, promptInstall };
}

export function InstallAppButton({
  variant = "pill",
  className,
}: {
  variant?: "pill" | "icon" | "footer";
  className?: string;
}) {
  const { canPrompt, installed, isIos, promptInstall } = usePwaInstall();
  const [guideOpen, setGuideOpen] = useState(false);

  if (installed) return null;

  const handleClick = async () => {
    const result = await promptInstall();
    if (result === "manual") {
      setGuideOpen(true);
    }
  };

  return (
    <>
      {variant === "icon" ? (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install app"
          title={canPrompt ? "Install Novels Reader" : "Install as app"}
          className={cn(
            "m3-btn m3-icon-btn m3-btn-md m3-btn-wide m3-btn-surface m3-state m3-focus-ring cursor-pointer",
            className
          )}
        >
          <Download />
        </button>
      ) : variant === "footer" ? (
        <button
          type="button"
          onClick={handleClick}
          className={cn(
            "m3-touch-target m3-focus-ring rounded-sm text-m3-primary font-semibold inline-flex items-center gap-1 text-xs cursor-pointer hover:underline",
            className
          )}
        >
          <Download className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          aria-label="Install Novels Reader app"
          className={cn(
            "m3-btn m3-btn-filled m3-btn-sm m3-state m3-focus-ring !min-h-[42px] px-3.5 text-xs font-semibold cursor-pointer shadow-m3-1 whitespace-nowrap",
            className
          )}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span>Install</span>
        </button>
      )}

      <M3BottomSheet open={guideOpen} onClose={() => setGuideOpen(false)} label="Install Novels Reader">
        <div className="px-5 pb-7 space-y-4 font-m3-brand">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={withBasePath("/icon-192.png")} alt="" width={36} height={36} className="w-9 h-9 rounded-[12px] shadow-m3-1" />
              <div>
                <h2 className="text-base font-bold text-m3-on-surface">Install Novels Reader</h2>
                <p className="text-xs text-m3-on-surface-variant">Offline-ready app on your home screen</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              aria-label="Close"
              className="w-10 h-10 rounded-full grid place-items-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIos ? (
            <ol className="space-y-2.5 text-sm text-m3-on-surface-variant">
              <li className="flex items-center gap-3 p-3 rounded-[18px] bg-m3-surface-container">
                <Share className="w-5 h-5 text-m3-primary shrink-0" />
                <span>Tap the <strong className="text-m3-on-surface">Share</strong> button in Safari.</span>
              </li>
              <li className="flex items-center gap-3 p-3 rounded-[18px] bg-m3-surface-container">
                <PlusSquare className="w-5 h-5 text-m3-primary shrink-0" />
                <span>Scroll and tap <strong className="text-m3-on-surface">Add to Home Screen</strong>.</span>
              </li>
            </ol>
          ) : (
            <div className="flex items-start gap-3 p-4 rounded-[20px] bg-m3-surface-container text-sm text-m3-on-surface-variant leading-relaxed">
              <Smartphone className="w-5 h-5 text-m3-primary shrink-0 mt-0.5" />
              <p>
                Open your browser menu (<strong className="text-m3-on-surface">⋮</strong>) and choose{" "}
                <strong className="text-m3-on-surface">Install app</strong> or{" "}
                <strong className="text-m3-on-surface">Add to Home screen</strong>.
                On Chromium browsers, the direct install prompt also triggers automatically once eligible.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="w-full m3-btn m3-btn-tonal m3-btn-md font-semibold cursor-pointer"
          >
            Got it
          </button>
        </div>
      </M3BottomSheet>
    </>
  );
}
