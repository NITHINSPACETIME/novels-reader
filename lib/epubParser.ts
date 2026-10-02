"use client";

import JSZip from "jszip";

export interface ParsedEpubChapter {
  index: number;
  title: string;
  html: string;
  text: string;
  wordCount: number;
  isImageOnly?: boolean;
}

export interface ParsedEpubBook {
  id: string;
  title: string;
  author: string;
  publisher?: string;
  language?: string;
  coverDataUrl?: string;
  chapters: ParsedEpubChapter[];
  totalWords: number;
  importedAt: string;
}

function resolvePath(baseDir: string, relative: string): string {
  const cleaned = relative.split("#")[0].replace(/^\//, "");
  const parts = (baseDir ? `${baseDir}/${cleaned}` : cleaned).split("/");
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") out.pop();
    else out.push(part);
  }
  return out.join("/");
}

function dirname(filePath: string): string {
  const i = filePath.lastIndexOf("/");
  return i === -1 ? "" : filePath.slice(0, i);
}

function guessMime(path: string): string {
  const ext = path.toLowerCase().split(".").pop() || "";
  if (ext === "png") return "image/png";
  if (ext === "gif") return "image/gif";
  if (ext === "webp") return "image/webp";
  if (ext === "svg") return "image/svg+xml";
  return "image/jpeg";
}

function normalizeOpeningCap(root: ParentNode) {
  const paras = Array.from(root.querySelectorAll("p"));
  const firstProse = paras.find((p) => {
    const t = (p.textContent || "").trim();
    return t.length >= 45 && !p.classList.contains("text-center") && !/copyright|all rights reserved|isbn|project gutenberg/i.test(t);
  });
  if (!firstProse) return;
  firstProse.classList.add("reader-opening-cap");
  // Trim leading whitespace so ::first-letter sits flush against the word
  const firstChild = firstProse.firstChild;
  if (firstChild && firstChild.nodeType === Node.TEXT_NODE && firstChild.textContent) {
    firstChild.textContent = firstChild.textContent.replace(/^\s+/, "");
  }
}

const CHAPTER_HEADING_RE = /^(?:chapter|prologue|epilogue|interlude|afterword|part|book|volume|letter|stave|act|canto|section)\b/i;

/**
 * Splits multi-chapter spine XHTML files (common in Gutenberg EPUBs) into
 * individual chapters and removes the duplicate leading heading from each body.
 */
function splitSpineIntoChapters(body: HTMLElement, fallbackTitle: string): Array<{ title: string; html: string; text: string; isImageOnly: boolean }> {
  const headings = Array.from(body.querySelectorAll("h1, h2, h3")).filter((h) => {
    const t = (h.textContent || "").replace(/\s+/g, " ").trim();
    if (!t || t.length > 140) return false;
    return CHAPTER_HEADING_RE.test(t) || /^(?:[ivxlcdm]+|\d+)[.:\s—-]/i.test(t);
  });

  if (headings.length >= 2) {
    let container: Element = body;
    while (container.children.length === 1 && container.firstElementChild?.tagName === "DIV") {
      container = container.firstElementChild;
    }
    const splitPoints = new Set(headings);
    const segments: Array<{ title: string; nodes: Node[] }> = [];
    let current: { title: string; nodes: Node[] } = { title: fallbackTitle, nodes: [] };

    const walk = (parent: Node) => {
      for (const child of Array.from(parent.childNodes)) {
        if (child.nodeType === Node.ELEMENT_NODE && splitPoints.has(child as HTMLHeadingElement)) {
          if (current.nodes.length) segments.push(current);
          const hText = (child.textContent || "").replace(/\s+/g, " ").trim();
          current = { title: hText.slice(0, 120), nodes: [] };
          continue;
        }
        if (
          child.nodeType === Node.ELEMENT_NODE &&
          (child as Element).querySelector?.("h1, h2, h3") &&
          headings.some((h) => child.contains(h))
        ) {
          walk(child);
          continue;
        }
        current.nodes.push(child);
      }
    };
    walk(container);
    if (current.nodes.length) segments.push(current);

    const out: Array<{ title: string; html: string; text: string; isImageOnly: boolean }> = [];
    for (const seg of segments) {
      const wrap = body.ownerDocument.createElement("div");
      for (const n of seg.nodes) wrap.appendChild(n.cloneNode(true));
      const segText = (wrap.textContent || "").replace(/\s+/g, " ").trim();
      const hasMedia = Boolean(wrap.querySelector("img, svg image"));
      if (segText.length < 25 && !hasMedia) continue;
      const firstEl = wrap.firstElementChild;
      if (firstEl && /^H[1-3]$/.test(firstEl.tagName)) {
        const ft = (firstEl.textContent || "").replace(/\s+/g, " ").trim();
        if (ft.toLowerCase() === seg.title.toLowerCase()) firstEl.remove();
      }
      const isImageOnly = hasMedia && segText.length < 60;
      if (!isImageOnly) normalizeOpeningCap(wrap);
      out.push({ title: seg.title, html: wrap.innerHTML.trim(), text: segText, isImageOnly });
    }
    if (out.length >= 2) return out;
  }

  const firstHeading = body.querySelector("h1, h2, h3");
  const title = firstHeading?.textContent?.replace(/\s+/g, " ").trim().slice(0, 120) || fallbackTitle;
  const fullText = (body.textContent || "").replace(/\s+/g, " ").trim();
  const hasMedia = Boolean(body.querySelector("img, svg image"));
  const isImageOnly = hasMedia && fullText.length < 60;
  if (firstHeading && !isImageOnly) {
    const ht = (firstHeading.textContent || "").replace(/\s+/g, " ").trim();
    if (ht.length <= 120 && fullText.length > ht.length + 20) {
      firstHeading.remove();
    }
  }
  if (!isImageOnly) normalizeOpeningCap(body);
  return [{ title, html: body.innerHTML.trim(), text: fullText, isImageOnly }];
}

function sanitizeChapterBody(doc: Document, fallbackTitle: string): Array<{ title: string; html: string; text: string; isImageOnly: boolean }> {
  const body = doc.body;
  if (!body) return [];
  for (const el of Array.from(body.querySelectorAll("script, style, iframe, object, embed, link, meta"))) {
    el.remove();
  }
  for (const svg of Array.from(body.querySelectorAll("svg"))) {
    svg.classList.add("max-w-full", "max-h-[76dvh]", "w-auto", "h-auto", "mx-auto", "block");
    svg.removeAttribute("width");
    svg.removeAttribute("height");
  }
  for (const el of Array.from(body.querySelectorAll("*"))) {
    const inlineStyle = (el.getAttribute("style") || "").toLowerCase();
    const wantsCenter = /text-align\s*:\s*center/.test(inlineStyle);
    const wantsItalic = /font-style\s*:\s*italic/.test(inlineStyle);
    const wantsBold = /font-weight\s*:\s*(bold|[6-9]00)/.test(inlineStyle);
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith("on") || attr.name === "style" || attr.name === "class") {
        el.removeAttribute(attr.name);
      }
