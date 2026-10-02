"use client";

export interface LocalReaderProfile {
  displayName: string;
  username: string;
  bio: string;
  avatarDataUrl: string;
  bannerGradient: string;
  dailyGoalMinutes: number;
  yearlyBookGoal: number;
  joinedAt: string;
}

export const LOCAL_BANNER_PRESETS = [
  { id: "violet", label: "Violet Dusk", css: "linear-gradient(135deg, #2e1065 0%, #581c87 40%, #9d174d 80%, #0f172a 100%)" },
  { id: "indigo", label: "Midnight", css: "linear-gradient(135deg, #1e1b4b 0%, #312e81 40%, #0f766e 85%, #0b1120 100%)" },
  { id: "sakura", label: "Sakura", css: "linear-gradient(135deg, #831843 0%, #be185d 45%, #ec4899 80%, #1f1422 100%)" },
  { id: "forest", label: "Moss", css: "linear-gradient(135deg, #064e3b 0%, #047857 45%, #0d9488 85%, #071917 100%)" },
  { id: "amber", label: "Warm Paper", css: "linear-gradient(135deg, #7c2d12 0%, #b45309 45%, #d97706 80%, #1c1917 100%)" },
];

const LOCAL_PROFILE_KEY = "nr_local_reader_profile_v1";
const LOCAL_PREFS_KEY = "nr_local_reader_prefs_v1";
const LOCAL_THEME_KEY = "nr_local_reader_theme_v1";

export const LOCAL_PROFILE_EVENT = "nr-local-profile-updated";

export const DEFAULT_LOCAL_READER_PROFILE: LocalReaderProfile = {
  displayName: "Local Reader",
  username: "local-reader",
  bio: "Private offline profile tracking only my imported books and light novels on this device.",
  avatarDataUrl: "",
  bannerGradient: LOCAL_BANNER_PRESETS[0].css,
  dailyGoalMinutes: 30,
  yearlyBookGoal: 24,
  joinedAt: "2026-01-01",
};

export function getLocalReaderProfile(): LocalReaderProfile {
  if (typeof window === "undefined") return DEFAULT_LOCAL_READER_PROFILE;
  try {
    const raw = JSON.parse(localStorage.getItem(LOCAL_PROFILE_KEY) || "{}");
    return {
      ...DEFAULT_LOCAL_READER_PROFILE,
      ...raw,
      dailyGoalMinutes: Math.max(5, Math.min(480, Number(raw?.dailyGoalMinutes) || DEFAULT_LOCAL_READER_PROFILE.dailyGoalMinutes)),
      yearlyBookGoal: Math.max(1, Math.min(500, Number(raw?.yearlyBookGoal) || DEFAULT_LOCAL_READER_PROFILE.yearlyBookGoal)),
    };
  } catch {
    return DEFAULT_LOCAL_READER_PROFILE;
  }
}

