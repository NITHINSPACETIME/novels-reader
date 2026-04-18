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

