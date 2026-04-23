import { NextResponse } from "next/server";
import { mapGutendexBook } from "@/app/api/books/route";

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<number, { ts: number; data: unknown }>();
const HEADERS = {
  "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const num = Number(String(id).replace(/^pg-/, ""));
  if (!Number.isInteger(num) || num <= 0) {
    return NextResponse.json({ error: "Invalid book id" }, { status: 400 });
  }

  const hit = cache.get(num);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return NextResponse.json(hit.data, { headers: HEADERS });
  }

  try {
    const res = await fetch(`https://gutendex.com/books/${num}/`, {
      next: { revalidate: 86400 },
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return NextResponse.json({ error: `Gutendex HTTP ${res.status}` }, { status: res.status });
    }
    const mapped = mapGutendexBook(await res.json());
    cache.set(num, { ts: Date.now(), data: mapped });
    return NextResponse.json(mapped, { headers: HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upstream error" },
      { status: 502 }
    );
  }
}
