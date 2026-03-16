"use client";

import { Fragment, useCallback, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { M3BottomSheet } from "@/components/ui/M3BottomSheet";

export interface M3SelectOption {
  value: string;
  label: string;
  /** Short text shown on the trigger when this option is selected (defaults to label). */
  short?: string;
  /** Trailing count / hint, e.g. number of novels in a genre. */
  count?: number | string;
  icon?: ReactNode;
  /** Section header: consecutive options with the same group are listed under it (hidden while searching). */
  group?: string;
  /** Inline style for the row label, e.g. a font preview in a font picker. */
  labelStyle?: CSSProperties;
}

interface M3SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: M3SelectOption[];
  /** Accessible name and the sheet's title. */
  label: string;
  /** Classes for the trigger button (shape, height, colours). */
  className?: string;
  /** Show a search field (auto when there are more than 12 options). */
  searchable?: boolean;
  tabIndex?: number;
  id?: string;
  /** Optional leading icon on the trigger. */
  leading?: ReactNode;
  /** Called when the menu opens (e.g. to load options lazily, like device voices). */
  onOpen?: () => void;
}

/**
 * Material 3 Expressive select ("exposed dropdown menu").
 * Opens a native-feeling bottom sheet (on every screen size) with a title,
 * search and big rows; arrow keys, Home/End, type-ahead and Esc all work.
 */
export function M3Select({ value, onChange, options, label, className, searchable, tabIndex, id, leading, onOpen }: M3SelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const showSearch = searchable ?? options.length > 12;

  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    // Prefix matches first ("roman" → Romance before Aromantic), then word starts, then the rest.
    const rank = (label: string) => {
      const l = label.toLowerCase();
      if (l.startsWith(q)) return 0;
      if (l.split(/[\s\-/]+/).some((w) => w.startsWith(q))) return 1;
      return 2;
    };
    return options
      .filter((o) => o.label.toLowerCase().includes(q))
      .map((o, i) => ({ o, i, r: rank(o.label) }))
      .sort((a, b) => a.r - b.r || a.i - b.i)
      .map((x) => x.o);
  }, [options, query]);

  const close = useCallback((refocus = true) => {
    setOpen(false);
    setQuery("");
    if (refocus) window.setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0);
  }, []);

  const choose = (v: string) => {
    if (v !== value) onChange(v);
    close();
  };

