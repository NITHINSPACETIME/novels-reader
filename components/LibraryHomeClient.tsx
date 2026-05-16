"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  ChevronRight,
  ExternalLink,
  LayoutGrid,
  List,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { HomeBento } from "@/components/HomeBento";
import { ExpressiveLoader } from "@/components/ui/expressive";
import { SurpriseToast } from "@/components/ui/SurpriseToast";
import { AmbientBackdrop, ThemePickerSheet } from "@/components/ui/ThemePickerSheet";
import { M3Select, type M3SelectOption } from "@/components/ui/M3Select";
import { NovelShellFooter } from "@/components/ui/NovelShellChrome";
import { CatalogCompactRowCard, CatalogSquircleCard } from "@/components/ui/CatalogCard";
import { fetchBooksPage, type BookIndexItem } from "@/lib/booksIndex";
import { fetchRanobePage, ranobeYear, type RanobeIndexItem } from "@/lib/ranobedb";
import { computeLibrarySnapshot, getSavedTheme, saveTheme } from "@/lib/localLibrary";
import { m3SchemeClass } from "@/lib/m3Scheme";
import { PLACEHOLDER_COVER, recoverCoverImage } from "@/lib/readerImages";
import { cn } from "@/lib/utils";

const BOOK_TOPIC_OPTIONS: M3SelectOption[] = [
  { value: "", label: "All Topics", short: "All topics" },
  { value: "Fiction", label: "Fiction" },
  { value: "Philosophy", label: "Philosophy" },
  { value: "History", label: "History" },
  { value: "Science", label: "Science" },
  { value: "Poetry", label: "Poetry" },
  { value: "Drama", label: "Drama" },
  { value: "Adventure", label: "Adventure" },
  { value: "Mystery", label: "Mystery" },
];

const SORT_OPTIONS: M3SelectOption[] = [
  { value: "popular", label: "Featured & Popular", short: "Popular" },
  { value: "az", label: "Title (A - Z)", short: "A - Z" },
  { value: "za", label: "Title (Z - A)", short: "Z - A" },
  { value: "year-desc", label: "Year (Newest)", short: "Newest" },
  { value: "year-asc", label: "Year (Oldest)", short: "Oldest" },
];

const ALPHABET_LETTERS = [
  "ALL",
  "#",
  "A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M",
  "N", "O", "P", "Q", "R", "S", "T", "U", "V", "W", "X", "Y", "Z",
];

type QuickMatch = {
  id: string;
  title: string;
  subtitle: string;
  cover: string;
  href: string;
  index: number;
};

export function LibraryHomeClient() {
  const router = useRouter();
  const [tab, setTab] = useState<"novels" | "books">("novels");
  const [view, setView] = useState<"grid" | "compact">("grid");
  const [queryInput, setQueryInput] = useState("");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const [sortBy, setSortBy] = useState("popular");
  const [letterFilter, setLetterFilter] = useState("all");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [isMac, setIsMac] = useState(false);

  const [theme, setTheme] = useState("dark");
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);
  const [surprise, setSurprise] = useState<{ id: string; title: string; subtitle: string; cover?: string; href: string } | null>(null);
  const [readingMap, setReadingMap] = useState<Map<string, number>>(() => new Map());

