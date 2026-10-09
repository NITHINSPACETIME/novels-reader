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
    }
    if (wantsCenter) el.classList.add("text-center");
    if (wantsItalic) el.classList.add("italic");
    if (wantsBold) el.classList.add("font-semibold");
    if (el.tagName === "A") {
      el.removeAttribute("href");
    }
  }
  for (const p of Array.from(body.querySelectorAll("p"))) {
    const t = (p.textContent || "").replace(/\u00a0/g, " ").trim();
    if (!t && !p.querySelector("img, svg")) {
      p.remove();
      continue;
    }
    if (/^(\*\s*){3,}$|^(—|-|~|◆|◇|✦|❖|·){2,}$/.test(t)) {
      p.className = "text-center tracking-[0.5em] opacity-60 my-8 select-none";
      p.textContent = "✦  ✦  ✦";
    }
  }
  return splitSpineIntoChapters(body, fallbackTitle);
}

/**
 * Parses a user-selected local .epub file completely inside the browser.
 * Nothing is uploaded, sent to a server, or bundled in this repository.
 */
export async function parseLocalEpub(file: File): Promise<ParsedEpubBook> {
  const buf = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buf);
  const parser = new DOMParser();

  const containerXml = await zip.file("META-INF/container.xml")?.async("string");
  if (!containerXml) throw new Error("Invalid EPUB: missing META-INF/container.xml");

  const containerDoc = parser.parseFromString(containerXml, "application/xml");
  const opfPath = containerDoc.querySelector("rootfile")?.getAttribute("full-path");
  if (!opfPath) throw new Error("Invalid EPUB: missing OPF rootfile path");

  const opfXml = await zip.file(opfPath)?.async("string");
  if (!opfXml) throw new Error(`Invalid EPUB: could not read ${opfPath}`);

  const opfDoc = parser.parseFromString(opfXml, "application/xml");
  const opfDir = dirname(opfPath);

  const getText = (selector: string) => opfDoc.querySelector(selector)?.textContent?.trim() || "";
  const title = getText("metadata title, dc\\:title") || file.name.replace(/\.epub$/i, "");
  const author = getText("metadata creator, dc\\:creator") || "Unknown Author";
  const publisher = getText("metadata publisher, dc\\:publisher") || undefined;
  const language = getText("metadata language, dc\\:language") || undefined;

  const manifest = new Map<string, { href: string; mediaType: string; properties: string }>();
  for (const item of Array.from(opfDoc.querySelectorAll("manifest > item"))) {
    const id = item.getAttribute("id");
    const href = item.getAttribute("href");
    if (!id || !href) continue;
    manifest.set(id, {
      href: resolvePath(opfDir, decodeURIComponent(href)),
      mediaType: item.getAttribute("media-type") || "",
      properties: item.getAttribute("properties") || "",
    });
  }

  let coverDataUrl: string | undefined;
  const coverMetaId = opfDoc.querySelector('meta[name="cover"]')?.getAttribute("content");
  const coverItem =
    Array.from(manifest.values()).find((m) => m.properties.includes("cover-image")) ||
    (coverMetaId ? manifest.get(coverMetaId) : undefined);
  if (coverItem) {
    const imgFile = zip.file(coverItem.href);
    if (imgFile) {
      const b64 = await imgFile.async("base64");
      coverDataUrl = `data:${coverItem.mediaType || guessMime(coverItem.href)};base64,${b64}`;
    }
  }

  const spineIds = Array.from(opfDoc.querySelectorAll("spine > itemref"))
    .map((r) => r.getAttribute("idref"))
    .filter(Boolean) as string[];

  const chapters: ParsedEpubChapter[] = [];
  let totalWords = 0;

  for (const idref of spineIds) {
    const entry = manifest.get(idref);
    if (!entry) continue;
    const rawHtml = await zip.file(entry.href)?.async("string");
    if (!rawHtml) continue;

    const doc = parser.parseFromString(rawHtml, "text/html");
    const chapterDir = dirname(entry.href);

    for (const img of Array.from(doc.querySelectorAll("img"))) {
      const src = img.getAttribute("src");
      if (!src || src.startsWith("data:") || /^https?:\/\//i.test(src)) continue;
      const resolved = resolvePath(chapterDir, decodeURIComponent(src));
      const zf = zip.file(resolved);
      if (!zf) continue;
      try {
        const b64 = await zf.async("base64");
        img.setAttribute("src", `data:${guessMime(resolved)};base64,${b64}`);
        img.className = "max-w-full max-h-[76dvh] w-auto h-auto object-contain rounded-2xl mx-auto my-6 block";
      } catch {
        img.remove();
      }
    }

    for (const svgImg of Array.from(doc.querySelectorAll("svg image"))) {
      const rawRef = svgImg.getAttribute("xlink:href") || svgImg.getAttribute("href");
      if (!rawRef || rawRef.startsWith("data:") || /^https?:\/\//i.test(rawRef)) continue;
      const resolved = resolvePath(chapterDir, decodeURIComponent(rawRef));
      const zf = zip.file(resolved);
      if (!zf) continue;
      try {
        const b64 = await zf.async("base64");
        const replacement = doc.createElement("img");
        replacement.setAttribute("src", `data:${guessMime(resolved)};base64,${b64}`);
        replacement.setAttribute("alt", title);
        replacement.className = "max-w-full max-h-[76dvh] w-auto h-auto object-contain rounded-2xl mx-auto my-6 block";
        svgImg.closest("svg")?.replaceWith(replacement);
      } catch {
        /* leave as-is */
      }
    }

    const fallbackTitle =
      doc.querySelector("title")?.textContent?.replace(/\s+/g, " ").trim() ||
      `Chapter ${chapters.length + 1}`;
    const split = sanitizeChapterBody(doc, fallbackTitle);
    for (const seg of split) {
      if (seg.text.length < 15 && !seg.html.includes("<img") && !seg.html.includes("<svg")) continue;
      const wordCount = seg.text.split(/\s+/).filter(Boolean).length;
      totalWords += wordCount;
      chapters.push({
        index: chapters.length + 1,
        title: seg.title.slice(0, 120),
        html: seg.html,
        text: seg.text,
        wordCount,
        isImageOnly: seg.isImageOnly,
      });
    }
  }

  if (!chapters.length) {
    throw new Error("No readable chapters found inside this EPUB.");
  }

  return {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    author,
    publisher,
    language,
    coverDataUrl,
    chapters,
    totalWords,
    importedAt: new Date().toISOString(),
  };
}
