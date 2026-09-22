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
    { name: "RanobeDB Metadata Proxy", detail: "/api/ranobedb", status: "checking" },
    { name: "Gutendex Metadata Proxy", detail: "/api/books", status: "checking" },
    { name: "Browser Speech Synthesis (TTS)", detail: "window.speechSynthesis", status: "checking" },
    { name: "Local Storage Persistence", detail: "localStorage", status: "checking" },
  ]);

  useEffect(() => {
    setTheme(getSavedTheme());
    const update = (i: number, status: "ok" | "error", detail?: string) =>
      setChecks((prev) => prev.map((c, idx) => (idx === i ? { ...c, status, ...(detail ? { detail } : {}) } : c)));

    fetch("/api/ranobedb?page=1&limit=12")
      .then((r) => (r.ok ? update(0, "ok", "Online · 1h cache") : update(0, "error", `HTTP ${r.status}`)))
      .catch(() => update(0, "error", "Unreachable"));

    fetch("/api/books?page=1")
      .then((r) => (r.ok ? update(1, "ok", "Online · 24h cache") : update(1, "error", `HTTP ${r.status}`)))
      .catch(() => update(1, "error", "Unreachable"));

    update(2, "speechSynthesis" in window ? "ok" : "error", "speechSynthesis" in window ? "Supported" : "Not supported");
    try {
      localStorage.setItem("__nr_probe", "1");
      localStorage.removeItem("__nr_probe");
      update(3, "ok", "Available");
    } catch {
      update(3, "error", "Blocked");
    }
