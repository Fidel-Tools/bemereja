"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Search } from "lucide-react";
import { formatValue } from "@/lib/format";
import { SPRING_TACTILE } from "@/lib/motion";
import type { ManifestIndicator } from "@/lib/types";

function MiniSparkline({ points }: { points: [number, number][] }) {
  if (points.length < 2) return null;
  const w = 58;
  const h = 20;
  const pad = 2;
  const vals = points.map((p) => p[1]);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = maxV - minV || 1;

  const d = points
    .map(([, v], idx) => {
      const x = pad + (idx / (points.length - 1)) * (w - pad * 2);
      const y = h - pad - ((v - minV) / span) * (h - pad * 2);
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="hidden shrink-0 sm:block"
      aria-hidden="true"
    >
      <path
        d={d}
        fill="none"
        stroke="#144b6e"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.8"
      />
    </svg>
  );
}

export function IndicatorDirectory({
  indicators,
}: {
  indicators: ManifestIndicator[];
}) {
  const categories = useMemo(() => {
    const unique = Array.from(new Set(indicators.map((i) => i.category)));
    return ["All", ...unique];
  }, [indicators]);

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return indicators.filter((ind) => {
      const catOk = selectedCategory === "All" || ind.category === selectedCategory;
      const qOk =
        !q ||
        ind.title.toLowerCase().includes(q) ||
        ind.short_title.toLowerCase().includes(q) ||
        ind.category.toLowerCase().includes(q) ||
        ind.code.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [indicators, selectedCategory, query]);

  return (
    <section className="py-16 pb-24 md:py-24 md:pb-28" aria-labelledby="index-heading">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2
              id="index-heading"
              className="font-serif text-[clamp(1.45rem,4vw,1.95rem)] font-medium tracking-tight text-ink"
            >
              All {indicators.length} World Bank indicators
            </h2>
            <p className="mt-1 text-sm text-muted">
              Click any series to open its trajectory, radial pulse, and 4:5 LinkedIn export.
            </p>
          </div>

          <div className="relative w-full md:w-68">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter indicators…"
              aria-label="Filter World Bank indicators"
              className="min-h-[42px] w-full rounded-[10px] border border-rule bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted transition-all hover:border-rule-strong focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none"
            />
          </div>
        </div>

        {/* Category pills (edge-to-edge scroll on mobile) */}
        <div
          className="no-scrollbar -mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
          role="group"
          aria-label="Indicator category"
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                aria-pressed={active}
                className={`relative shrink-0 min-h-[38px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? "text-white" : "bg-surface-tint text-muted hover:text-ink"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="dir-cat-pill"
                    transition={SPRING_TACTILE}
                    className="absolute inset-0 rounded-full bg-accent"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-[10px] bg-surface-tint p-5 text-sm text-muted">
            No indicators match “{query}”.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((ind) => {
              const val = ind.latest_eth
                ? `${formatValue(ind.latest_eth.value, ind.format, ind.decimals)} (${ind.latest_eth.year})`
                : "—";
              return (
                <Link
                  key={ind.code}
                  href={`/apps/east-africa/?ind=${encodeURIComponent(ind.code)}`}
                  className="flex min-h-[58px] items-center justify-between gap-3 border-b border-rule py-3 transition-all hover:pl-1.5"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate text-[0.91rem] font-medium leading-snug text-ink">
                      {ind.title}
                    </span>
                    <span className="text-xs text-muted">
                      {ind.category}
                      {ind.sparse ? " · periodic survey" : ""}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-3">
                    <MiniSparkline points={ind.eth_sparkline} />
                    <span className="whitespace-nowrap text-sm font-semibold text-accent tabular-nums">
                      {val}
                    </span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
