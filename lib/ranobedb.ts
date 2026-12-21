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

const ANILIST_ENDPOINT = "https://graphql.anilist.co";
const CLIENT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const pageCache = new Map<string, RanobePageResult>();
const pageInflight = new Map<string, Promise<RanobePageResult>>();
const detailCache = new Map<string, RanobeDetail>();
const detailInflight = new Map<string, Promise<RanobeDetail | null>>();
const anilistCache = new Map<string, AniListEnrichment | null>();
const anilistInflight = new Map<string, Promise<AniListEnrichment | null>>();

function formatFuzzyDateNum(d?: { year?: number | null; month?: number | null; day?: number | null } | null): number | null {
  if (!d?.year) return null;
  const m = String(d.month || 1).padStart(2, "0");
  const day = String(d.day || 1).padStart(2, "0");
  return Number(`${d.year}${m}${day}`);
}

function formatFuzzyDateStr(d?: { year?: number | null; month?: number | null; day?: number | null } | null): string | null {
  if (!d?.year) return null;
  if (!d.month) return String(d.year);
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day || 1).padStart(2, "0")}`;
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

interface AniListPageMedia {
  id: number;
  title?: { english?: string | null; romaji?: string | null; native?: string | null };
  volumes?: number | null;
  startDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  endDate?: { year?: number | null; month?: number | null; day?: number | null } | null;
  coverImage?: { extraLarge?: string | null; large?: string | null } | null;
  countryOfOrigin?: string | null;
  isAdult?: boolean | null;
}

/** Direct browser-CORS light novel catalog lookup via AniList GraphQL (`format: NOVEL`). */
export async function fetchRanobePage(opts: { page?: number; query?: string; limit?: number } = {}): Promise<RanobePageResult> {
  const page = Math.max(1, opts.page || 1);
  const limit = Math.min(50, opts.limit || 24);
  const search = (opts.query || "").trim();
  const key = `${page}_${limit}_${search}`;
  const mem = pageCache.get(key);
  if (mem) return mem;

  const storageKey = `nr_al_novels_${key}`;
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

  const gql = `query ($page: Int, $perPage: Int${search ? ", $search: String" : ""}) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total lastPage currentPage hasNextPage }
      media(type: MANGA, format: NOVEL, isAdult: false, sort: ${search ? "[SEARCH_MATCH, POPULARITY_DESC]" : "[POPULARITY_DESC]"} ${search ? ", search: $search" : ""}) {
        id
        title { english romaji native }
        volumes
        startDate { year month day }
        endDate { year month day }
        coverImage { extraLarge large }
        countryOfOrigin
        isAdult
      }
    }
  }`;

  const task = fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: gql, variables: search ? { page, perPage: limit, search } : { page, perPage: limit } }),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const p = json?.data?.Page;
      const media: AniListPageMedia[] = Array.isArray(p?.media) ? p.media : [];
      const items: RanobeIndexItem[] = media.map((m) => ({
        id: `rdb-${m.id}`,
        ranobeId: m.id,
        title: m.title?.english || m.title?.romaji || m.title?.native || `Novel #${m.id}`,
        romaji: m.title?.romaji || null,
        nativeTitle: m.title?.native || null,
        lang: "en",
        olang: (m.countryOfOrigin || "jp").toLowerCase(),
        volumes: Math.max(1, Number(m.volumes) || 1),
        startDate: formatFuzzyDateNum(m.startDate),
        endDate: formatFuzzyDateNum(m.endDate),
        cover: m.coverImage?.extraLarge || m.coverImage?.large || null,
        nsfw: Boolean(m.isAdult),
      }));
      const total = Number(p?.pageInfo?.total || items.length);
      const data: RanobePageResult = {
        items,
        count: total,
        page,
        totalPages: Math.max(1, Number(p?.pageInfo?.lastPage) || 1),
      };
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
  const numId = String(idOrSlug).replace(/^(?:rdb|al)-/, "");
  if (!/^\d+$/.test(numId)) return null;
  const cached = detailCache.get(numId);
  if (cached) return cached;
  const existing = detailInflight.get(numId);
  if (existing) return existing;

  const storageKey = `nr_al_det_v1_${numId}`;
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

  const gql = `query ($id: Int) {
    Media(id: $id, type: MANGA) {
      id
      idMal
      title { english romaji native }
      synonyms
      description(asHtml: false)
      status
      volumes
      averageScore
      popularity
      genres
      tags { name rank }
      startDate { year month day }
      endDate { year month day }
      coverImage { extraLarge large }
      bannerImage
      siteUrl
      externalLinks { site url language }
      staff(perPage: 12) {
        edges {
          role
          node { name { full native } }
        }
      }
      characters(sort: [ROLE, FAVOURITES_DESC], perPage: 12) {
        edges { role node { id name { full } image { large } } }
      }
      relations {
        edges { node { id title { english romaji } coverImage { large } type format averageScore } }
      }
    }
  }`;

  const promise = fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: gql, variables: { id: Number(numId) } }),
  })
    .then(async (r) => (r.ok ? r.json() : null))
    .then((json) => {
      const m = json?.data?.Media;
      if (!m) return null;

      const authors: string[] = [];
      const illustrators: string[] = [];
      const translators: string[] = [];
      const staffDetails: RanobeStaffMember[] = [];
      for (const edge of m.staff?.edges || []) {
        const name = edge?.node?.name?.full || edge?.node?.name?.native;
        const role = String(edge?.role || "");
        if (!name) continue;
        staffDetails.push({ name, romaji: name, role, lang: null });
        const low = role.toLowerCase();
        if (low.includes("art") || low.includes("illus")) illustrators.push(name);
        else if (low.includes("translat")) translators.push(name);
        else if (low.includes("story") || low.includes("original") || low.includes("author")) authors.push(name);
      }

      const links: Array<{ site?: string; url?: string; language?: string }> = m.externalLinks || [];
      const bwLink = links.find((l) => /bookwalker/i.test(l.site || "") || /bookwalker\.jp/i.test(l.url || ""));
      const bwIdMatch = bwLink?.url?.match(/series\/(\d+)/i);
      const officialSite = links.find((l) => /official/i.test(l.site || ""))?.url || m.siteUrl || null;
      const wnLink = links.find((l) => /syosetsu|kakuyomu|novel/i.test(l.url || ""))?.url || null;

      const volCount = Math.max(1, Number(m.volumes) || 1);
      const coverUrl = m.coverImage?.extraLarge || m.coverImage?.large || null;
      const startDateStr = formatFuzzyDateStr(m.startDate);

      const volumes: RanobeVolume[] = Array.from({ length: volCount }, (_, idx) => ({
        id: idx + 1,
        title: `Volume ${idx + 1}`,
        titleOrig: null,
        bookType: "main",
        releaseDate: idx === 0 ? startDateStr : null,
        releaseDateEn: idx === 0 ? startDateStr : null,
        releaseDateJa: null,
        sortOrder: idx + 1,
        cover: coverUrl,
      }));

      const desc = typeof m.description === "string"
        ? m.description.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim()
        : "";

      const data: RanobeDetail = {
        id: m.id,
        title: m.title?.english || m.title?.romaji || m.title?.native || `Novel #${m.id}`,
        titleOrig: m.title?.native || null,
        romaji: m.title?.romaji || null,
        description: desc,
        status: String(m.status || "RELEASING").toLowerCase(),
        startDate: startDateStr,
        endDate: formatFuzzyDateStr(m.endDate),
        rating: typeof m.averageScore === "number" ? m.averageScore / 10 : null,
        ratingCount: Number(m.popularity || 0),
        tags: Array.from(
          new Set([
            ...(Array.isArray(m.genres) ? m.genres : []),
            ...(Array.isArray(m.tags) ? m.tags.slice(0, 6).map((t: { name?: string }) => t.name).filter(Boolean) : []),
          ])
        ) as string[],
        publishers: [],
        publisherDetails: [],
        authors: Array.from(new Set(authors)),
        illustrators: Array.from(new Set(illustrators)),
        translators: Array.from(new Set(translators)),
        staffDetails,
        anilistId: m.id,
        malId: m.idMal || null,
        anidbId: null,
        wikidataId: null,
        bookwalkerId: bwIdMatch?.[1] || null,
        website: officialSite,
        webNovelUrl: wnLink,
        aliases: Array.isArray(m.synonyms) ? m.synonyms : [],
        volumes,
      };

      detailCache.set(numId, data);
      // Seed AniList enrichment cache from the same response so we avoid a duplicate request!
      const enrKey = `nr_anilist_v1_${m.id}`;
      const enrichment: AniListEnrichment = {
        banner: m.bannerImage || null,
        description: desc || null,
        score: typeof m.averageScore === "number" ? m.averageScore : null,
        genres: Array.isArray(m.genres) ? m.genres : [],
        characters: (m.characters?.edges || []).map((e: { role?: string; node?: { id: number; name?: { full?: string }; image?: { large?: string } } }) => ({
          id: e.node?.id || 0,
          name: e.node?.name?.full || "Unknown",
          image: e.node?.image?.large || null,
          role: e.role || "",
        })),
        related: (m.relations?.edges || [])
          .filter((e: { node?: { coverImage?: { large?: string } } }) => e.node?.coverImage?.large)
          .slice(0, 8)
          .map((e: { node: { id: number; title?: { english?: string; romaji?: string }; coverImage?: { large?: string }; type?: string; format?: string; averageScore?: number } }) => ({
            id: e.node.id,
            title: e.node.title?.english || e.node.title?.romaji || "Untitled",
            cover: e.node.coverImage?.large || "",
            type: e.node.type || "",
            format: e.node.format || "",
            score: typeof e.node.averageScore === "number" ? e.node.averageScore : null,
          })),
      };
      anilistCache.set(enrKey, enrichment);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(storageKey, JSON.stringify({ ts: Date.now(), data }));
          localStorage.setItem(enrKey, JSON.stringify({ ts: Date.now(), data: enrichment }));
        } catch {
          /* ignore */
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
            bannerImage description(asHtml: false) averageScore genres
            characters(sort: [ROLE, FAVOURITES_DESC], perPage: 12) { edges { role node { id name { full } image { large } } } }
            relations { edges { node { id title { english romaji } coverImage { large } type format averageScore } } }
          }
        }`
      : `query ($search: String) {
          Media(search: $search, type: MANGA, format: NOVEL) {
            bannerImage description(asHtml: false) averageScore genres
            characters(sort: [ROLE, FAVOURITES_DESC], perPage: 12) { edges { role node { id name { full } image { large } } } }
            relations { edges { node { id title { english romaji } coverImage { large } type format averageScore } } }
          }
        }`;

    const variables = byId ? { id: anilistId } : { search: searchTitle };
    try {
      const res = await fetch(ANILIST_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, variables }),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const m = json?.data?.Media;
      if (!m) {
        anilistCache.set(cacheKey, null);
        return null;
      }
      const desc = typeof m.description === "string"
        ? m.description.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").trim()
        : null;
      const data: AniListEnrichment = {
        banner: m.bannerImage || null,
        description: desc,
        score: typeof m.averageScore === "number" ? m.averageScore : null,
        genres: Array.isArray(m.genres) ? m.genres : [],
        characters: (m.characters?.edges || []).map((e: { role?: string; node?: { id: number; name?: { full?: string }; image?: { large?: string } } }) => ({
          id: e.node?.id || 0,
          name: e.node?.name?.full || "Unknown",
          image: e.node?.image?.large || null,
          role: e.role || "",
        })),
        related: (m.relations?.edges || [])
          .filter((e: { node?: { coverImage?: { large?: string } } }) => e.node?.coverImage?.large)
          .slice(0, 8)
          .map((e: { node: { id: number; title?: { english?: string; romaji?: string }; coverImage?: { large?: string }; type?: string; format?: string; averageScore?: number } }) => ({
            id: e.node.id,
            title: e.node.title?.english || e.node.title?.romaji || "Untitled",
            cover: e.node.coverImage?.large || "",
            type: e.node.type || "",
            format: e.node.format || "",
            score: typeof e.node.averageScore === "number" ? e.node.averageScore : null,
          })),
      };
      anilistCache.set(cacheKey, data);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data }));
        } catch {
          /* ignore */
        }
      }
      return data;
    } catch {
      return null;
    } finally {
      anilistInflight.delete(cacheKey);
    }
  })();

  anilistInflight.set(cacheKey, promise);
  return promise;
}
