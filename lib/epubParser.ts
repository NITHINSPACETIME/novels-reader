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

