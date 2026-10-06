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

  for (const line of lines) {
    const trimmed = line.trim();
    const mdMatch = isMd ? trimmed.match(headingRe) : null;
    if (mdMatch || (!isMd && trimmed.length < 80 && headingRe.test(trimmed))) {
      flushChapter();
      curTitle = mdMatch ? mdMatch[1].trim() : trimmed;
      continue;
    }
    if (!trimmed) {
      flushPara();
    } else {
      buf.push(trimmed);
    }
  }
  flushChapter();

  if (!chapters.length) {
    throw new Error("No readable text found inside this file.");
  }

  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author: isMd ? "Local Markdown" : "Local Text",
    chapters,
    totalWords: chapters.reduce((acc, c) => acc + c.wordCount, 0),
    importedAt: new Date().toISOString(),
  };
}

async function parseLocalPdf(file: File): Promise<ParsedEpubBook> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/build/pdf.worker.min.mjs",
    import.meta.url
  ).toString();

  const buf = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;
  const meta = await doc.getMetadata().catch(() => null);
  const info = (meta?.info || {}) as Record<string, string | undefined>;
  const title = info.Title?.trim() || file.name.replace(/\.pdf$/i, "");
  const author = info.Author?.trim() || "Local PDF";

  // Extract a crisp cover thumbnail from page 1
  let coverDataUrl: string | undefined;
  try {
    const first = await doc.getPage(1);
    const vp = first.getViewport({ scale: 0.7 });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vp.width);
    canvas.height = Math.round(vp.height);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      await first.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
      coverDataUrl = canvas.toDataURL("image/jpeg", 0.78);
    }
  } catch {
    /* non-fatal */
  }

  const totalPages = doc.numPages;
  const groupSize = totalPages > 40 ? 10 : totalPages > 12 ? 5 : 1;
  const chapters: ParsedEpubChapter[] = [];

  for (let start = 1; start <= totalPages; start += groupSize) {
    const end = Math.min(start + groupSize - 1, totalPages);
    const paras: string[] = [];

    for (let p = start; p <= end; p++) {
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const lines: string[] = [];
      let curLine = "";
      for (const item of tc.items) {
        if (!("str" in item)) continue;
        curLine += item.str;
        if (item.hasEOL) {
          const clean = curLine.replace(/\s+/g, " ").trim();
          if (clean) lines.push(clean);
          curLine = "";
        }
      }
      if (curLine.trim()) lines.push(curLine.replace(/\s+/g, " ").trim());

      // Merge wrapped lines into proper paragraphs
      let paraBuf = "";
      for (const l of lines) {
        if (!paraBuf) {
          paraBuf = l;
        } else if (/[.!?:"”]$/.test(paraBuf) && /^[A-Z“"]/.test(l)) {
          paras.push(paraBuf);
          paraBuf = l;
        } else if (paraBuf.endsWith("-")) {
          paraBuf = paraBuf.slice(0, -1) + l;
        } else {
          paraBuf += ` ${l}`;
        }
      }
      if (paraBuf) paras.push(paraBuf);
    }

    const text = paras.join("\n\n").trim();
    if (!text) continue;
    chapters.push({
      index: chapters.length + 1,
      title: start === end ? `Page ${start}` : `Pages ${start}–${end}`,
      html: paragraphsToHtml(paras),
      text,
      wordCount: text.split(/\s+/).filter(Boolean).length,
    });
  }

  if (!chapters.length) {
    throw new Error("No selectable text found in this PDF (it may be an image-only scan).");
  }

  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author,
    coverDataUrl,
    chapters,
    totalWords: chapters.reduce((acc, c) => acc + c.wordCount, 0),
    importedAt: new Date().toISOString(),
  };
}

/**
 * Parses any user-selected local book (.epub, .pdf, .txt, .md) completely in the browser.
 * Nothing is uploaded or sent to any server.
 */
export async function parseLocalBookFile(file: File): Promise<ParsedEpubBook> {
  const name = file.name.toLowerCase();
  if (name.endsWith(".epub")) return parseLocalEpub(file);
  if (name.endsWith(".pdf")) return parseLocalPdf(file);
  if (name.endsWith(".txt") || name.endsWith(".md")) return parseLocalTextOrMd(file);
  throw new Error("Unsupported file type. Please choose an .epub, .pdf, .txt, or .md file.");
}
