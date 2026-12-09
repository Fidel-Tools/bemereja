"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Check, Copy, Download, ExternalLink } from "lucide-react";
import { TAP_SCALE } from "@/lib/motion";
import type { SourcesRegistry } from "@/lib/types";

export function MethodologyClient({ sources }: { sources: SourcesRegistry }) {
  const [copied, setCopied] = useState(false);

  const citationText = `በመረጃ · Ethiopia in Data (Fidel Tools). East Africa World Bank Indicators (2000–2025), cleaned dataset updated ${sources.updated_at}. Derived from World Bank Open Data (CC BY 4.0).`;

  const handleCopyCitation = async () => {
    try {
      await navigator.clipboard.writeText(citationText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-7 pb-14 sm:px-6 lg:px-10 md:py-10">
      <article className="max-w-[820px]">
        <h1 className="font-serif text-[clamp(1.75rem,5vw,2.4rem)] font-medium tracking-tight text-ink">
          Sources &amp; Methodology
        </h1>
        <p className="mt-3 text-[0.95rem] text-muted">
          Every chart in <strong className="font-semibold text-ink">በመረጃ · Ethiopia in Data</strong>{" "}
          uses published figures from international and Ethiopian institutions. Numbers are never
          estimated or filled in where official reporting is missing.
        </p>

        {/* Action row: Download full CSV + Copy citation */}
        <div className="mt-5 flex flex-wrap gap-2.5 border-y border-rule py-4">
          <motion.a
            whileTap={TAP_SCALE}
            href="/data/clean/east_africa/east_africa_indicators.csv"
            download="east_africa_indicators.csv"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-ink px-4 text-xs sm:text-sm font-semibold text-surface transition-colors hover:bg-accent"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download full cleaned dataset (CSV)</span>
          </motion.a>

          <motion.button
            type="button"
            whileTap={TAP_SCALE}
            onClick={handleCopyCitation}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-rule-strong bg-surface px-4 text-xs sm:text-sm font-semibold text-ink transition-colors hover:border-ink hover:bg-surface-tint cursor-pointer"
          >
            {copied ? (
              <Check className="h-4 w-4 text-accent" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copied ? "Citation copied" : "Copy citation"}</span>
          </motion.button>
        </div>

        <h2 className="mt-7 font-serif text-xl font-medium text-ink">
          How figures are handled
        </h2>
        <ul className="mt-3 grid gap-2.5 pl-5 text-[0.94rem] text-muted list-disc">
          <li>
            <strong className="font-semibold text-ink">Survey gaps:</strong> Indicators collected
            periodically (such as adult literacy) show only the years with published surveys, rather
            than drawing synthetic straight lines across missing years.
          </li>
          <li>
            <strong className="font-semibold text-ink">Calendars:</strong> World Bank series use
            standard Gregorian calendar years. Where Ethiopian fiscal years (July 8 – July 7) apply,
            charts label them explicitly.
          </li>
          <li>
            <strong className="font-semibold text-ink">Exchange rate averages &amp; indexing:</strong>{" "}
            Annual official exchange rates smooth over mid-year policy shifts—including Ethiopia’s
            July 2024 currency float. Because raw currency units vary widely across East Africa,
            the explorer defaults to <strong className="font-semibold text-ink">Indexed (Base = 100)</strong>{" "}
            when comparing multiple countries.
          </li>
          <li>
            <strong className="font-semibold text-ink">Polarity-aware ranking:</strong> Rank badges
            and Bump charts rank lower values as #1 for metrics where lower is better (under-5
            mortality, maternal mortality, CPI inflation, external debt), and omit rankings on
            structural/neutral indicators.
          </li>
        </ul>

        <h2 className="mt-8 font-serif text-xl font-medium text-ink">Datasets</h2>
        <div className="mt-3 grid gap-4">
          {sources.datasets.length === 0 ? (
            <div className="rounded-[10px] bg-surface-tint p-4 text-sm text-muted">
              No datasets registered yet.
            </div>
          ) : (
            sources.datasets.map((d) => (
              <div key={d.id} className="border-t border-rule pt-4">
                <h3 className="text-base font-semibold text-ink">{d.title}</h3>
                <p className="mt-1 text-sm text-muted">
                  <strong className="font-semibold text-ink">Provider:</strong> {d.provider} ·{" "}
                  <strong className="font-semibold text-ink">License:</strong>{" "}
                  <a
                    href={d.license_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline decoration-rule-strong hover:text-accent"
                  >
                    <span>{d.license}</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </p>
                <p className="mt-1 text-sm text-muted tabular-nums">
                  <strong className="font-semibold text-ink">Updated:</strong> {d.downloaded_at} ·{" "}
                  <strong className="font-semibold text-ink">Coverage:</strong> {d.year_range} (
                  {d.indicator_count} indicators)
                </p>
                <p className="mt-1.5 text-sm text-muted">{d.notes}</p>
              </div>
            ))
          )}
        </div>
      </article>
    </div>
  );
}
