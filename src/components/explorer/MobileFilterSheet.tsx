"use client";

import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SPRING_SHEET, TRANSITION_ENTER, TRANSITION_EXIT } from "@/lib/motion";
import type { CountriesMap, Language, ManifestIndicator } from "@/lib/types";
import { STORY_PRESETS, type StoryPreset } from "./presets";
import { IndicatorSelect } from "@/components/ui/SelectMenu";

interface MobileFilterSheetProps {
  open: boolean;
  onClose: () => void;
  groupedIndicators: [string, ManifestIndicator[]][];
  selectedIndicator: string;
  onSelectIndicator: (code: string) => void;
  fromYear: number;
  onSelectFromYear: (yr: number) => void;
  selectedCountries: string[];
  onToggleCountry: (iso3: string) => void;
  countriesMeta: CountriesMap;
  lang: Language;
  activePresetKey: string;
  onApplyPreset: (preset: StoryPreset) => void;
  returnFocusRef?: React.RefObject<HTMLButtonElement | null>;
}

export function MobileFilterSheet({
  open,
  onClose,
  groupedIndicators,
  selectedIndicator,
  onSelectIndicator,
  fromYear,
  onSelectFromYear,
  selectedCountries,
  onToggleCountry,
  countriesMeta,
  lang,
  activePresetKey,
  onApplyPreset,
  returnFocusRef,
}: MobileFilterSheetProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    const t = setTimeout(() => closeBtnRef.current?.focus(), 60);

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      returnFocusRef?.current?.focus();
    };
  }, [open, onClose, returnFocusRef]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sheet-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: TRANSITION_ENTER }}
          exit={{ opacity: 0, transition: TRANSITION_EXIT }}
          onClick={(ev) => {
            if (ev.target === ev.currentTarget) onClose();
          }}
          className="fixed inset-0 z-60 flex items-end bg-ink/45 md:hidden"
        >
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0, transition: SPRING_SHEET }}
            exit={{ y: "100%", transition: TRANSITION_EXIT }}
            className="flex max-h-[86dvh] w-full flex-col rounded-t-[20px] bg-surface pb-[env(safe-area-inset-bottom)]"
          >
            <div className="mx-auto mt-2.5 mb-1 h-1 w-9 rounded-full bg-rule-strong" />
            <div className="flex items-center justify-between border-b border-rule px-5 py-2.5">
              <h2 id="sheet-title" className="font-serif text-xl font-semibold text-ink">
                Customize chart
              </h2>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                className="min-h-[38px] rounded-full border border-rule-strong bg-surface px-3.5 text-xs font-semibold text-ink cursor-pointer"
              >
                Done
              </button>
            </div>

            <div className="grid gap-4 overflow-y-auto px-5 py-4">
              <div>
                <span className="mb-2 block text-xs font-bold text-muted">
                  Curated stories
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {STORY_PRESETS.map((p) => {
                    const key = `${p.ind}|${p.countries.join(",")}|${p.from}|${p.view}`;
                    const active = key === activePresetKey;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onApplyPreset(p);
                          onClose();
                        }}
                        className={`flex min-h-[44px] items-center rounded-[10px] border px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                          active
                            ? "border-accent bg-accent-soft font-semibold text-accent"
                            : "border-rule bg-surface text-ink"
                        }`}
                      >
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="sheet-indicator"
                  className="mb-2 block text-xs font-bold text-muted"
                >
                  Indicator
                </label>
                <IndicatorSelect
                  id="sheet-indicator"
                  value={selectedIndicator}
                  groupedIndicators={groupedIndicators}
                  onChange={onSelectIndicator}
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold text-muted">
                  Time window
                </span>
                <div className="grid grid-cols-4 gap-1 rounded-full bg-surface-tint p-1">
                  {[2000, 2005, 2010, 2015].map((yr) => {
                    const active = yr === fromYear;
                    return (
                      <button
                        key={yr}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectFromYear(yr)}
                        className={`min-h-[38px] rounded-full text-xs font-semibold cursor-pointer ${
                          active ? "bg-surface text-ink shadow-xs" : "text-muted"
                        }`}
                      >
                        {yr}+
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-xs font-bold text-muted">
                  Countries
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(countriesMeta).map(([iso3, meta]) => {
                    const active = selectedCountries.includes(iso3);
                    const name = lang === "am" && meta.amharic ? meta.amharic : meta.name;
                    return (
                      <button
                        key={iso3}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onToggleCountry(iso3)}
                        className={`flex min-h-[44px] items-center gap-2 rounded-[10px] border px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                          active
                            ? "border-accent bg-accent-soft font-semibold text-accent"
                            : "border-rule bg-surface text-ink"
                        }`}
                      >
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: meta.color, opacity: active ? 1 : 0.35 }}
                        />
                        <span>{name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="border-t border-rule px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] w-full rounded-full bg-ink text-sm font-semibold text-surface cursor-pointer"
              >
                Apply &amp; view chart
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
