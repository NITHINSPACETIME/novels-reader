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

  const openMenu = () => {
    onOpen?.();
    setOpen(true);
  };

  // Focus the selected row (or the search field) when the menu opens.
  useLayoutEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      const root = listRef.current;
      if (!root) return;
      const search = root.querySelector<HTMLInputElement>("input[type=search]");
      const sel = root.querySelector<HTMLElement>('[aria-selected="true"]');
      sel?.scrollIntoView({ block: "center" });
      // Keyboard / mouse users get focus in the list; on touch it would pop the keyboard up.
      if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
      if (search) search.focus({ preventScroll: true });
      else sel?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [open]);

  const onListKey = (e: React.KeyboardEvent) => {
    const root = listRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[role="option"]'));
    const i = items.indexOf(document.activeElement as HTMLElement);
    const focus = (n: number) => items[Math.max(0, Math.min(items.length - 1, n))]?.focus();
    if (e.key === "ArrowDown") { e.preventDefault(); focus(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) root.querySelector<HTMLInputElement>("input[type=search]")?.focus(); else focus(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); focus(0); }
    else if (e.key === "End") { e.preventDefault(); focus(items.length - 1); }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
    else if (e.key === "Tab") { close(false); }
    else if (e.key.length === 1 && !(e.target instanceof HTMLInputElement)) {
      const k = e.key.toLowerCase();
      const start = i + 1;
      const hit = [...items.slice(start), ...items.slice(0, start)].find((el) => (el.dataset.label || "").toLowerCase().startsWith(k));
      hit?.focus();
    }
  };

  const list = (
    <div ref={listRef} id={listId} role="listbox" aria-label={label} onKeyDown={onListKey} className="flex flex-col gap-0.5">
      {showSearch && (
        <div className="sticky top-0 z-10 pb-2 bg-m3-surface-container-low">
          <label className="flex items-center gap-3 h-12 px-4 rounded-full bg-m3-surface-container-highest text-m3-on-surface focus-within:ring-2 focus-within:ring-m3-primary">
            <Search className="w-5 h-5 text-m3-on-surface-variant shrink-0" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  listRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
                } else if (e.key === "Enter" && filtered[0]) {
                  e.preventDefault();
                  choose(filtered[0].value);
                }
              }}
              placeholder={`Search ${label.toLowerCase()}`}
              aria-label={`Search ${label.toLowerCase()}`}
              autoComplete="off"
              className="flex-1 min-w-0 bg-transparent outline-none text-base sm:text-[0.9375rem] placeholder:text-m3-on-surface-variant [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="m3-icon-btn m3-state m3-focus-ring !w-11 !h-11 min-w-[44px] min-h-[44px] -mr-3">
                <X className="w-4 h-4" />
              </button>
            )}
          </label>
        </div>
      )}
      {filtered.map((o, idx) => {
        const isSel = o.value === value;
        const header = !query.trim() && o.group && o.group !== filtered[idx - 1]?.group ? o.group : null;
        return (
          <Fragment key={o.value}>
          {header && (
            <div role="presentation" className="px-4 pt-4 pb-1.5 text-xs font-semibold uppercase tracking-wider text-m3-primary first:pt-1">
              {header}
            </div>
          )}
          <button
            type="button"
            role="option"
            aria-selected={isSel}
            data-selected={isSel}
            data-label={o.label}
            tabIndex={-1}
            onClick={() => choose(o.value)}
            className="m3-menu-item m3-focus-ring shrink-0 min-h-[56px]"
          >
            {o.icon ? <span className="m3-menu-icon grid place-items-center">{o.icon}</span> : null}
            <span className="flex-1 min-w-0 truncate" style={o.labelStyle}>{o.label}</span>
            {o.count !== undefined && (
              <span className={cn("text-xs tabular-nums px-2 py-0.5 rounded-full", isSel ? "bg-m3-on-tertiary-container/12" : "bg-m3-surface-container-highest text-m3-on-surface-variant")}>
                {o.count}
              </span>
            )}
            <Check
              aria-hidden="true"
              className={cn(
                "!w-5 !h-5 shrink-0 transition-[opacity,transform] duration-300 ease-m3-bouncy-fast motion-reduce:transition-none",
                isSel ? "opacity-100 scale-100" : "opacity-0 scale-50"
              )}
            />
          </button>
          </Fragment>
        );
      })}
      {filtered.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-m3-on-surface-variant">Nothing matches “{query}”.</p>
      )}
    </div>
  );

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        tabIndex={tabIndex}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${selected?.label ?? value}`}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openMenu();
          }
        }}
        className={cn(
          "relative inline-flex items-center gap-2 text-left m3-focus-ring cursor-pointer select-none",
          "transition-[background-color,color,border-radius] duration-300 ease-m3-bouncy-fast motion-reduce:transition-none active:rounded-[16px] data-[pressed]:rounded-[16px]",
          open && "!rounded-[16px]",
          className
        )}
      >
        {leading}
        <span className="flex-1 min-w-0 truncate">{selected?.short ?? selected?.label ?? value}</span>
        <ChevronDown
          aria-hidden="true"
          className={cn("w-4 h-4 shrink-0 text-m3-on-surface-variant transition-transform duration-500 ease-m3-bouncy motion-reduce:transition-none", open && "rotate-180")}
        />
      </button>

      <M3BottomSheet open={open} onClose={() => close(false)} label={label} role="dialog" zIndex={170} popHistory="always" maxHeight="min(92dvh, 100% - 1rem, 44rem)">
        <div className="px-4 pb-2">
          <h2 className="px-2 pt-1 pb-3 text-[1.375rem] leading-7 font-normal text-m3-on-surface">{label}</h2>
          {list}
        </div>
      </M3BottomSheet>
    </>
  );
}

export default M3Select;
