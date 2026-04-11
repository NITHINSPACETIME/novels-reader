import { NextResponse } from "next/server";

const CACHE_TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { ts: number; data: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
const HEADERS = {
  "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
};

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const limit = Math.min(48, Math.max(12, Number(searchParams.get("limit")) || 24));
  const query = (searchParams.get("q") || "").trim();
  const rl = searchParams.get("rl") === "all" ? "" : "en";

  const upstream = new URL("https://ranobedb.org/api/v0/series");
  upstream.searchParams.set("page", String(page));
  upstream.searchParams.set("limit", String(limit));
  if (rl) upstream.searchParams.set("rl", rl);
  if (query) upstream.searchParams.set("q", query);

  const key = upstream.toString();
  const hit = cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return NextResponse.json(hit.data, { headers: HEADERS });
  }

  try {
    let task = inflight.get(key);
    if (!task) {
      task = fetch(key, {
        next: { revalidate: 3600 },
        headers: { Accept: "application/json" },
      })
        .then(async (res) => {
          if (!res.ok) throw new Error(`RanobeDB HTTP ${res.status}`);
          const d = await res.json();
          const items = (Array.isArray(d?.series) ? d.series : [])
            .filter((s: { hidden?: boolean }) => !s.hidden)
            .map((s: {
              id: number;
              title?: string;
              romaji?: string;
              romaji_orig?: string;
              title_orig?: string;
