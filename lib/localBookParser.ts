"use client";

import { parseLocalEpub, type ParsedEpubBook, type ParsedEpubChapter } from "@/lib/epubParser";

export type { ParsedEpubBook, ParsedEpubChapter };

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function paragraphsToHtml(paragraphs: string[]): string {
  return paragraphs
    .map((p, i) => {
      const trimmed = p.trim();
      if (!trimmed) return "";
      if (/^(\*\s*){3,}$|^(—|-|~|◆|◇|✦|❖|·){2,}$/.test(trimmed)) {
        return `<p class="text-center tracking-[0.5em] opacity-60 my-8 select-none">✦  ✦  ✦</p>`;
      }
      const cls = i === 0 && trimmed.length >= 45 ? ` class="reader-opening-cap"` : "";
      return `<p${cls}>${escapeHtml(trimmed)}</p>`;
    })
    .filter(Boolean)
    .join("\n");
}

function inlineMdToHtml(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

async function parseLocalTextOrMd(file: File): Promise<ParsedEpubBook> {
  const isMd = /\.md$/i.test(file.name);
  const raw = (await file.text()).replace(/\r\n/g, "\n");
  const title = file.name.replace(/\.(txt|md)$/i, "");
  const lines = raw.split("\n");

  const headingRe = isMd
    ? /^#{1,2}\s+(.+)$/
    : /^(?:chapter|prologue|epilogue|part|book|stave|act)\s+(?:[ivxlcdm]+|\d+|[a-z]+)\b.*$/i;

  const chapters: ParsedEpubChapter[] = [];
  let curTitle = title;
  let curBlocks: string[] = [];
  let buf: string[] = [];

  const flushPara = () => {
    const joined = buf.join(" ").replace(/\s+/g, " ").trim();
    if (joined) curBlocks.push(joined);
    buf = [];
  };

  const flushChapter = () => {
    flushPara();
    if (!curBlocks.length) return;
    const text = curBlocks.join("\n\n");
    const html = isMd
      ? curBlocks
          .map((p, i) => {
            if (p.startsWith("### ")) return `<h3>${inlineMdToHtml(p.slice(4))}</h3>`;
            if (p.startsWith("> ")) return `<blockquote>${inlineMdToHtml(p.slice(2))}</blockquote>`;
            const cls = i === 0 && p.length >= 45 ? ` class="reader-opening-cap"` : "";
            return `<p${cls}>${inlineMdToHtml(p)}</p>`;
          })
          .join("\n")
      : paragraphsToHtml(curBlocks);
    chapters.push({
      index: chapters.length + 1,
      title: curTitle.slice(0, 120),
      html,
      text,
      wordCount: text.split(/\s+/).filter(Boolean).length,
    });
    curBlocks = [];
  };
