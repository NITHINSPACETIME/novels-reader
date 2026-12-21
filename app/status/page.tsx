"use client";

import { useEffect, useState } from "react";
import { Activity, CheckCircle2, XCircle } from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { NovelShellFooter, NovelShellHeader } from "@/components/ui/NovelShellChrome";
import { getSavedTheme } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

type CheckState = { name: string; detail: string; status: "checking" | "ok" | "error" };

export default function StatusPage() {
  const [theme, setTheme] = useState("dark");
  const [checks, setChecks] = useState<CheckState[]>([
    { name: "AniList GraphQL Metadata", detail: "graphql.anilist.co (CORS)", status: "checking" },
    { name: "Gutendex Catalog Metadata", detail: "gutendex.com (CORS)", status: "checking" },
    { name: "Browser Speech Synthesis (TTS)", detail: "window.speechSynthesis", status: "checking" },
    { name: "Local Storage Persistence", detail: "localStorage", status: "checking" },
  ]);

  useEffect(() => {
    setTheme(getSavedTheme());
    const update = (i: number, status: "ok" | "error", detail?: string) =>
      setChecks((prev) => prev.map((c, idx) => (idx === i ? { ...c, status, ...(detail ? { detail } : {}) } : c)));

    fetch("https://graphql.anilist.co", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query: "query { Page(perPage: 1) { pageInfo { total } } }" }),
    })
      .then((r) => (r.ok ? update(0, "ok", "Online · Browser CORS") : update(0, "error", `HTTP ${r.status}`)))
      .catch(() => update(0, "error", "Unreachable"));

    fetch("https://gutendex.com/books/?page=1")
      .then((r) => (r.ok ? update(1, "ok", "Online · Browser CORS") : update(1, "error", `HTTP ${r.status}`)))
      .catch(() => update(1, "error", "Unreachable"));

    update(2, "speechSynthesis" in window ? "ok" : "error", "speechSynthesis" in window ? "Supported" : "Not supported");
    try {
      localStorage.setItem("__nr_probe", "1");
      localStorage.removeItem("__nr_probe");
      update(3, "ok", "Available");
    } catch {
      update(3, "error", "Blocked");
    }
  }, []);

  const scheme = m3SchemeClass(theme === "light" || theme === "daylight" || theme === "sakura", theme === "sepia", theme);

  return (
    <div className={cn("min-h-screen flex flex-col bg-m3-surface text-m3-on-surface font-m3-brand", scheme)}>
      <NovelShellHeader backHref="/database" title="System Status" subtitle="Live metadata & browser engine checks" maxWidth="5xl" rightActions={<UserMenu profileMode="database" />} />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        {checks.map((c) => (
          <div key={c.name} className="rounded-[24px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <Activity className="w-5 h-5 text-m3-primary shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold truncate">{c.name}</div>
                <div className="text-xs text-m3-on-surface-variant truncate">{c.detail}</div>
              </div>
            </div>
            {c.status === "checking" ? (
              <span className="px-3 py-1 rounded-full bg-m3-surface-container-highest text-xs font-medium">Checking…</span>
            ) : c.status === "ok" ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-400 text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Operational
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-m3-error-container text-m3-on-error-container text-xs font-semibold">
                <XCircle className="w-4 h-4" /> Unavailable
              </span>
            )}
          </div>
        ))}
      </main>
      <NovelShellFooter mode="database" backHref="/database" backLabel="Database" />
    </div>
  );
}
