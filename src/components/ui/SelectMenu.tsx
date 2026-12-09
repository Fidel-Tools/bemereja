"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Search } from "lucide-react";
import { TRANSITION_ENTER, TRANSITION_EXIT } from "@/lib/motion";
import type { ManifestIndicator } from "@/lib/types";

interface IndicatorSelectProps {
  id?: string;
  value: string;
  groupedIndicators: [string, ManifestIndicator[]][];
  onChange: (code: string) => void;
}

export function IndicatorSelect({
  id,
  value,
  groupedIndicators,
  onChange,
}: IndicatorSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const selectedItem = useMemo(() => {
    for (const [, items] of groupedIndicators) {
      const found = items.find((i) => i.code === value);
      if (found) return found;
    }
    return null;
  }, [groupedIndicators, value]);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groupedIndicators;
    return groupedIndicators
      .map(
        ([cat, items]) =>
          [
            cat,
            items.filter(
              (item) =>
                item.title.toLowerCase().includes(q) ||
                item.short_title.toLowerCase().includes(q) ||
                cat.toLowerCase().includes(q) ||
                item.code.toLowerCase().includes(q)
            ),
          ] as [string, ManifestIndicator[]]
      )
      .filter(([, items]) => items.length > 0);
  }, [groupedIndicators, query]);

  const flatItems = useMemo(
    () => filteredGroups.flatMap(([, items]) => items),
    [filteredGroups]
  );

  useEffect(() => {
    if (!open) return;
    setQuery("");
    const idx = Math.max(
      0,
      flatItems.findIndex((i) => i.code === value)
    );
    setActiveIndex(idx);
    const t = setTimeout(() => searchRef.current?.focus(), 30);

    const onDocMouseDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(t);
      document.removeEventListener("mousedown", onDocMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (ev: React.KeyboardEvent) => {
    if (!open || flatItems.length === 0) return;
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
    } else if (ev.key === "Enter") {
      ev.preventDefault();
      const target = flatItems[activeIndex];
      if (target) {
        onChange(target.code);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={rootRef} className="relative" onKeyDown={handleKeyDown}>
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-[10px] border bg-surface px-3.5 py-2 text-left text-sm font-semibold text-ink transition-all cursor-pointer ${
          open
            ? "border-accent ring-3 ring-accent/15"
            : "border-rule hover:border-rule-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/15"
        }`}
      >
        <span className="truncate">
          {selectedItem
            ? selectedItem.sparse
              ? `${selectedItem.title} (periodic)`
              : selectedItem.title
            : value}
        </span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
            open ? "rotate-180 text-accent" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: TRANSITION_ENTER }}
            exit={{ opacity: 0, scale: 0.97, y: -4, transition: TRANSITION_EXIT }}
            style={{ transformOrigin: "top left" }}
            className="absolute left-0 right-0 z-50 mt-1.5 min-w-[290px] overflow-hidden rounded-[14px] border border-rule bg-surface shadow-xl"
          >
            <div className="border-b border-rule p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  ref={searchRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search indicators…"
                  aria-label="Search indicators"
                  className="min-h-[36px] w-full rounded-[8px] border border-rule bg-parchment/70 pl-8 pr-3 text-xs font-medium text-ink placeholder:text-muted transition-all focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/15 focus:outline-none"
                />
              </div>
            </div>

            <div
              role="listbox"
              aria-label="Indicators"
              className="max-h-[340px] overflow-y-auto p-1.5"
            >
              {filteredGroups.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-muted">
                  No indicators match “{query}”.
                </div>
              ) : (
                filteredGroups.map(([cat, items]) => (
                  <div key={cat} className="mb-1.5 last:mb-0">
                    <div className="sticky top-0 z-10 bg-surface/95 px-2.5 py-1 text-[11px] font-bold tracking-wide text-muted uppercase backdrop-blur-xs">
                      {cat}
                    </div>
                    {items.map((item) => {
                      const isSelected = item.code === value;
                      const flatIdx = flatItems.findIndex((f) => f.code === item.code);
                      const isHighlighted = flatIdx === activeIndex;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => {
                            if (flatIdx >= 0) setActiveIndex(flatIdx);
                          }}
                          onClick={() => {
                            onChange(item.code);
                            setOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                            isSelected
                              ? "bg-accent-soft font-semibold text-accent"
                              : isHighlighted
                                ? "bg-surface-tint text-ink"
                                : "font-medium text-ink hover:bg-surface-tint"
                          }`}
                        >
                          <span className="leading-snug">
                            {item.title}
                            {item.sparse && (
                              <span className="ml-1.5 text-[11px] font-normal text-muted">
                                (periodic)
                              </span>
                            )}
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface SimpleSelectOption<T extends string | number> {
  value: T;
  label: string;
}

interface SimpleSelectProps<T extends string | number> {
  id?: string;
  value: T;
  options: SimpleSelectOption<T>[];
  onChange: (value: T) => void;
}

export function SimpleSelect<T extends string | number>({
  id,
  value,
  options,
  onChange,
}: SimpleSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[10px] border bg-surface px-3.5 py-2 text-left text-sm font-semibold text-ink transition-all cursor-pointer ${
          open
            ? "border-accent ring-3 ring-accent/15"
            : "border-rule hover:border-rule-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/15"
        }`}
      >
        <span className="truncate">{selected?.label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-muted transition-transform duration-200 ${
            open ? "rotate-180 text-accent" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, scale: 0.97, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0, transition: TRANSITION_ENTER }}
            exit={{ opacity: 0, scale: 0.97, y: -4, transition: TRANSITION_EXIT }}
            style={{ transformOrigin: "top left" }}
            className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-[12px] border border-rule bg-surface p-1.5 shadow-xl"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] transition-colors cursor-pointer ${
                    active
                      ? "bg-accent-soft font-semibold text-accent"
                      : "font-medium text-ink hover:bg-surface-tint"
                  }`}
                >
                  <span>{opt.label}</span>
                  {active && (
                    <Check className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
