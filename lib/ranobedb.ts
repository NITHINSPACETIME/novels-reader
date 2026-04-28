export interface RanobeIndexItem {
  id: string;
  ranobeId: number;
  title: string;
  romaji: string | null;
  nativeTitle: string | null;
  lang: string;
  olang: string;
  volumes: number;
  startDate: number | null;
  endDate: number | null;
  cover: string | null;
  nsfw?: boolean;
}

export interface RanobeVolume {
  id: number;
  title: string;
  titleOrig: string | null;
  bookType: string;
  releaseDate: string | null;
  releaseDateEn: string | null;
  releaseDateJa: string | null;
  sortOrder: number;
  cover: string | null;
}

export interface RanobePublisher {
  name: string;
  romaji: string | null;
  type: string;
  lang: string;
}

export interface RanobeStaffMember {
  name: string;
  romaji: string | null;
  role: string;
  lang: string | null;
}

export interface RanobeDetail {
  id: number;
  title: string;
  titleOrig: string | null;
  romaji: string | null;
  description: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  rating: number | null;
  ratingCount: number;
  tags: string[];
  publishers: string[];
  publisherDetails: RanobePublisher[];
  authors: string[];
  illustrators: string[];
  translators: string[];
  staffDetails: RanobeStaffMember[];
  anilistId: number | null;
  malId: number | null;
  anidbId: number | null;
  wikidataId: number | null;
  bookwalkerId: string | null;
  website: string | null;
  webNovelUrl: string | null;
  aliases: string[];
  volumes: RanobeVolume[];
}

export interface AniListEnrichment {
  banner: string | null;
  description: string | null;
  score: number | null;
  genres: string[];
  characters: Array<{ id: number; name: string; image: string | null; role: string }>;
  related: Array<{ id: number; title: string; cover: string; type: string; format: string; score: number | null }>;
}

export interface RanobePageResult {
  items: RanobeIndexItem[];
  count: number;
  page: number;
  totalPages: number;
}

const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const pageCache = new Map<string, RanobePageResult>();
const pageInflight = new Map<string, Promise<RanobePageResult>>();
const detailCache = new Map<string, RanobeDetail>();
const detailInflight = new Map<string, Promise<RanobeDetail | null>>();
const anilistCache = new Map<string, AniListEnrichment | null>();
const anilistInflight = new Map<string, Promise<AniListEnrichment | null>>();

export async function fetchRanobePage(opts: { page?: number; query?: string; limit?: number } = {}): Promise<RanobePageResult> {
  const page = Math.max(1, opts.page || 1);
  const limit = opts.limit || 24;
  const query = (opts.query || "").trim();
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (query) params.set("q", query);

  const key = params.toString();
  const mem = pageCache.get(key);
  if (mem) return mem;

  const storageKey = `nr_rdbp_${key}`;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { ts: number; data: RanobePageResult } | null;
      if (saved && Date.now() - saved.ts < 60 * 60 * 1000 && saved.data) {
        pageCache.set(key, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }

  const existing = pageInflight.get(key);
  if (existing) return existing;

  const task = fetch(`/api/ranobedb?${key}`)
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as RanobePageResult;
      pageCache.set(key, data);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          /* ignore */
        }
      }
      return data;
    })
    .catch(() => ({ items: [], count: 0, page, totalPages: 1 }))
    .finally(() => {
      pageInflight.delete(key);
    });

  pageInflight.set(key, task);
  return task;
}

export async function loadRanobeIndex(): Promise<RanobeIndexItem[]> {
  const first = await fetchRanobePage({ page: 1, limit: 24 });
  return first.items;
}

export async function fetchRanobeDetail(idOrSlug: string | number): Promise<RanobeDetail | null> {
  const numId = String(idOrSlug).replace(/^rdb-/, "");
  if (!/^\d+$/.test(numId)) return null;
  const cached = detailCache.get(numId);
  if (cached) return cached;
  const existing = detailInflight.get(numId);
  if (existing) return existing;

  const storageKey = `nr_rdb_v1_${numId}`;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || "null") as { ts: number; data: RanobeDetail } | null;
      if (saved && Date.now() - saved.ts < CLIENT_CACHE_TTL_MS && saved.data) {
        detailCache.set(numId, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }

  const promise = fetch(`/api/ranobedb/${encodeURIComponent(numId)}`)
    .then((r) => (r.ok ? (r.json() as Promise<RanobeDetail>) : null))
    .then((data) => {
      if (data) {
        detailCache.set(numId, data);
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data }));
          } catch {
            /* ignore */
          }
        }
      }
      return data;
    })
    .catch(() => null)
    .finally(() => {
      detailInflight.delete(numId);
    });

  detailInflight.set(numId, promise);
  return promise;
}

export function formatRanobeDate(n: number | string | null | undefined): string | null {
  if (!n) return null;
  const s = String(n).replace(/\D/g, "");
  if (s.length < 4 || s.startsWith("9999")) return null;
  const y = s.slice(0, 4);
  if (s.length < 8) return y;
  return `${y}-${s.slice(4, 6)}-${s.slice(6, 8)}`;
}

export function ranobeYear(n: number | string | null | undefined): string {
  const formatted = formatRanobeDate(n);
  return formatted ? formatted.slice(0, 4) : "—";
}

export async function fetchAniListEnrichment(
  anilistId?: number | null,
  searchTitle?: string
): Promise<AniListEnrichment | null> {
  const cacheKey = `nr_anilist_v1_${anilistId || (searchTitle || "").toLowerCase().trim()}`;
  if (!anilistId && !searchTitle) return null;
  if (anilistCache.has(cacheKey)) return anilistCache.get(cacheKey) ?? null;
  if (typeof window !== "undefined") {
    try {
      const saved = JSON.parse(localStorage.getItem(cacheKey) || "null") as { ts: number; data: AniListEnrichment | null } | null;
      if (saved && Date.now() - saved.ts < CLIENT_CACHE_TTL_MS) {
        anilistCache.set(cacheKey, saved.data);
        return saved.data;
      }
    } catch {
      /* ignore */
    }
  }
  const existing = anilistInflight.get(cacheKey);
  if (existing) return existing;

  const promise = (async (): Promise<AniListEnrichment | null> => {
    const byId = Number.isFinite(anilistId) && (anilistId as number) > 0;
    const query = byId
      ? `query ($id: Int) {
          Media(id: $id, type: MANGA) {
            bannerImage
            description(asHtml: false)
            averageScore
            genres
            characters(sort: [ROLE, FAVOURITES_DESC], perPage: 12) {
              edges { role node { id name { full } image { large } } }
            }
