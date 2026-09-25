"use client";

import { useEffect, useState } from "react";
import { BookOpen, ExternalLink, Heart } from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { NovelShellFooter, NovelShellHeader } from "@/components/ui/NovelShellChrome";
import { getSavedTheme } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

const STORES = [
  { name: "BookWalker Global", desc: "Official digital light novels & manga store.", href: "https://global.bookwalker.jp/" },
  { name: "J-Novel Club", desc: "Official English light novel publisher & subscription.", href: "https://j-novel.club/" },
  { name: "Yen Press", desc: "Print & digital light novel releases.", href: "https://yenpress.com/" },
  { name: "Seven Seas Entertainment", desc: "Licensed light novels and manga in print & digital.", href: "https://sevenseasentertainment.com/" },
];

export default function SupportAuthorPage() {
  const [theme, setTheme] = useState("dark");
  useEffect(() => setTheme(getSavedTheme()), []);
  const scheme = m3SchemeClass(theme === "light" || theme === "daylight" || theme === "sakura", theme === "sepia", theme);

  return (
    <div className={cn("min-h-screen flex flex-col bg-m3-surface text-m3-on-surface font-m3-brand", scheme)}>
      <NovelShellHeader backHref="/database" title="Support Authors" subtitle="Buy official releases & support creators" maxWidth="5xl" rightActions={<UserMenu profileMode="database" />} />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="rounded-[28px] bg-m3-primary-container text-m3-on-primary-container p-6 flex items-center gap-4">
          <span className="w-12 h-12 rounded-full bg-m3-primary text-m3-on-primary grid place-items-center shrink-0">
            <Heart className="w-6 h-6" />
          </span>
          <p className="text-sm leading-relaxed">
            Purchasing official print or digital editions directly supports authors, illustrators, and translators.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {STORES.map((s) => (
            <a
              key={s.name}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              className="m3-card-interactive rounded-[24px] bg-m3-surface-container ring-1 ring-m3-outline-variant/25 p-5 flex items-start justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 font-semibold text-sm">
                  <BookOpen className="w-4 h-4 text-m3-primary" /> {s.name}
                </div>
                <p className="text-xs text-m3-on-surface-variant">{s.desc}</p>
              </div>
              <ExternalLink className="w-4 h-4 text-m3-on-surface-variant shrink-0 mt-0.5" />
            </a>
          ))}
        </div>
      </main>
      <NovelShellFooter mode="database" backHref="/database" backLabel="Database" />
    </div>
  );
}
