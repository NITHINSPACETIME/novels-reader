"use client";

import { useEffect, useState } from "react";
import { Download, PlusSquare, Share, Smartphone, X } from "lucide-react";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";
import { cn } from "@/lib/utils";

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
      navigator.serviceWorker.register("/sw.js").catch(() => {});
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
