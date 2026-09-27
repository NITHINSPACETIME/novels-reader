"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { UserMenu } from "@/components/UserMenu";
import { NovelShellFooter, NovelShellHeader } from "@/components/ui/NovelShellChrome";
import { getSavedTheme } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { cn } from "@/lib/utils";

export default function LegalPage() {
  const [theme, setTheme] = useState("dark");
  useEffect(() => setTheme(getSavedTheme()), []);
  const scheme = m3SchemeClass(theme === "light" || theme === "daylight" || theme === "sakura", theme === "sepia", theme);

  return (
    <div className={cn("min-h-screen flex flex-col bg-m3-surface text-m3-on-surface font-m3-brand", scheme)}>
      <NovelShellHeader backHref="/" title="Legal & Privacy" subtitle="Metadata-only policy" maxWidth="5xl" rightActions={<UserMenu />} />
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-4">
        <section className="rounded-[28px] bg-m3-surface-container p-6 space-y-3">
          <div className="inline-flex items-center gap-2 text-m3-primary text-sm font-semibold">
            <ShieldCheck className="w-5 h-5" /> No Copyrighted Content Hosted
          </div>
          <p className="text-sm text-m3-on-surface-variant leading-relaxed">
            Novels Reader does not host, bundle, cache, scrape, or distribute copyrighted light novels, books, or direct download links. All catalog pages display informational metadata only.
          </p>
        </section>
        <section className="rounded-[28px] bg-m3-surface-container p-6 space-y-2 text-sm text-m3-on-surface-variant leading-relaxed">
          <h2 className="text-base font-bold text-m3-on-surface">Metadata Sources</h2>
          <p>Light novel metadata is retrieved from the public RanobeDB v0 API and enriched with AniList GraphQL data. Book catalog metadata is retrieved from Gutendex (Project Gutenberg index). All upstream requests are cached and deduplicated to respect rate limits.</p>
        </section>
        <section className="rounded-[28px] bg-m3-surface-container p-6 space-y-2 text-sm text-m3-on-surface-variant leading-relaxed">
          <h2 className="text-base font-bold text-m3-on-surface">Local Reader Privacy</h2>
          <p>When you open an .epub, .pdf, .txt, or .md file in the Local Reader (/epub), it is parsed entirely in your browser using client-side JavaScript. Files never leave your device and are never uploaded to any server.</p>
        </section>
      </main>
      <NovelShellFooter mode="home" backHref="/" backLabel="Home" />
    </div>
  );
}
