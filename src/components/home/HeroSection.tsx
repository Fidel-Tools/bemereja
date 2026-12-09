"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Pause, Play } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatValue } from "@/lib/format";
import { SPRING_TACTILE, TAP_SCALE } from "@/lib/motion";
import type { CountriesMap, IndicatorPayload, Manifest } from "@/lib/types";
import { HeroMotionAtlas, type AtlasLens } from "./HeroMotionAtlas";

interface HeroSectionProps {
  manifest: Manifest;
  heroPayloads: Record<string, IndicatorPayload>;
  countriesMeta: CountriesMap;
}

const MILESTONE_YEARS = [2000, 2008, 2015, 2020, 2024];

export function HeroSection({
  heroPayloads,
  countriesMeta,
}: HeroSectionProps) {
  const { lang } = useLanguage();
  const reduceMotion = useReducedMotion();

  const pop = heroPayloads["SP.POP.TOTL"];
  const gdp = heroPayloads["NY.GDP.MKTP.CD"];
  const gdpPcap = heroPayloads["NY.GDP.PCAP.CD"];
  const elec = heroPayloads["EG.ELC.ACCS.ZS"];
  const internet = heroPayloads["IT.NET.USER.ZS"];
  const lifeExp = heroPayloads["SP.DYN.LE00.IN"];

  const years = useMemo(() => {
    const out: number[] = [];
    for (let y = 2000; y <= 2024; y += 1) out.push(y);
    return out;
  }, []);

  const [lens, setLens] = useState<AtlasLens>("wealth-health");
  const [progress, setProgress] = useState<number>(1);
  const [playing, setPlaying] = useState<boolean>(false);
  const rafRef = useRef<number | null>(null);

  const activeYearIdx = Math.max(
    0,
    Math.min(years.length - 1, Math.round(progress * (years.length - 1)))
  );
  const activeYear = years[activeYearIdx];

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const stopPlay = () => {
    setPlaying(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  const togglePlay = () => {
    if (playing) {
      stopPlay();
      return;
    }
    stopPlay();
    if (reduceMotion) {
      setProgress(1);
      return;
    }
    const startP = progress >= 0.99 ? 0 : progress;
    setProgress(startP);
    setPlaying(true);

    const t0 = performance.now();
    const durationMs = 5200;
    const tick = (now: number) => {
      const elapsed = now - t0;
      const nextP = Math.min(1, startP + (elapsed / durationMs) * (1 - startP));
      setProgress(nextP);
      if (nextP < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setPlaying(false);
        rafRef.current = null;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const getEthVal = (payload: IndicatorPayload) => {
    const idx = payload.years.indexOf(activeYear);
    return idx >= 0 ? payload.series.ETH?.[idx] ?? null : null;
  };

  const ethMetrics = [
    {
      label: lang === "am" ? "የሕዝብ ብዛት" : "Population",
      code: "SP.POP.TOTL",
      formatted: formatValue(getEthVal(pop), "compact", 1),
    },
    {
      label: lang === "am" ? "አጠቃላይ ኢኮኖሚ" : "Total GDP",
      code: "NY.GDP.MKTP.CD",
      formatted: formatValue(getEthVal(gdp), "currency_usd_compact", 1),
    },
    {
      label: lang === "am" ? "የኤሌክትሪክ አቅርቦት" : "Electricity access",
      code: "EG.ELC.ACCS.ZS",
      formatted: formatValue(getEthVal(elec), "percent", 1),
    },
    {
      label: lang === "am" ? "የዕድሜ ጣሪያ" : "Life expectancy",
      code: "SP.DYN.LE00.IN",
      formatted: `${formatValue(getEthVal(lifeExp), "number", 1)} yrs`,
    },
  ];

  const explorerHref =
    lens === "wealth-health"
      ? "/apps/east-africa/?ind=SP.DYN.LE00.IN&view=trend"
      : "/apps/east-africa/?ind=IT.NET.USER.ZS&view=dumbbell";

  return (
    <section className="border-b border-rule pt-12 pb-16 sm:pt-16 lg:pt-24 lg:pb-28">
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 items-start gap-6 px-4 sm:px-6 lg:grid-cols-12 lg:gap-x-10 lg:gap-y-7 lg:px-10">
        {/* 1. Headline & deck (top on mobile & desktop left col row 1) */}
        <div className="lg:col-span-5 lg:col-start-1 lg:row-start-1">
          <h1 className="font-serif text-[clamp(2rem,7vw,3.35rem)] font-medium leading-[1.06] tracking-tight text-ink">
            Ethiopia, measured{" "}
            <em className="italic text-accent">across a generation</em>
          </h1>
          <p className="mt-2.5 max-w-[46ch] text-[0.95rem] text-muted">
            {lang === "am"
              ? "ከ2000 እስከ 2024 ያለውን የኢትዮጵያንና የምስራቅ አፍሪካን ጉዞ በቀጥታ ይመልከቱ።"
              : "Scrub or play 25 years of World Bank history to watch Ethiopia and its East African peers evolve together."}
          </p>
        </div>

        {/* 2. Motion Bubble-Trail Atlas (2nd on mobile right below headline; desktop right column) */}
        <div className="flex flex-col justify-between lg:col-span-7 lg:col-start-6 lg:row-start-1 lg:row-span-2 lg:border-l lg:border-rule lg:pl-8">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink sm:text-xl">
                {lens === "wealth-health"
                  ? "Wealth vs. life expectancy"
                  : "Electricity vs. internet adoption"}
              </h2>
              <p className="text-xs text-muted">
                Ethiopia 2000–{activeYear} · Tap any peer to trace its path
              </p>
            </div>

            <div
              role="group"
              aria-label="Atlas lens"
              className="grid w-full grid-cols-2 rounded-full bg-surface-tint p-1 sm:inline-flex sm:w-auto"
            >
              {(
                [
                  { id: "wealth-health", label: "Wealth & Health" },
                  { id: "power-digital", label: "Power & Digital" },
                ] as const
              ).map((tab) => {
                const active = lens === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLens(tab.id)}
                    className={`relative min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      active ? "text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="atlas-lens-pill"
                        transition={SPRING_TACTILE}
                        className="absolute inset-0 rounded-full bg-surface shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <HeroMotionAtlas
            lens={lens}
            years={years}
            activeYearIdx={activeYearIdx}
            countriesMeta={countriesMeta}
            lang={lang}
            gdpPcap={gdpPcap}
            lifeExp={lifeExp}
            pop={pop}
            elec={elec}
            internet={internet}
          />

          <div className="mt-2 hidden flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-xs text-muted sm:flex">
            <span>Bubble size = population · Core East Africa (ETH, KEN, RWA, TZA, UGA)</span>
            <span>Source: World Bank Open Data</span>
          </div>
        </div>

        {/* 3. Time-Machine Scrubber + 2x2 Metrics + CTAs (3rd on mobile directly below Atlas; desktop left col row 2) */}
        <div className="flex flex-col justify-between gap-6 lg:col-span-5 lg:col-start-1 lg:row-start-2">
          <div className="border-t border-rule pt-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={togglePlay}
                  aria-pressed={playing}
                  aria-label={playing ? "Pause 25-year replay" : "Play 25-year replay"}
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                    playing
                      ? "border-accent bg-accent text-white"
                      : "border-rule-strong bg-surface-tint text-accent hover:border-accent hover:bg-accent-soft"
                  }`}
                >
                  {playing ? (
                    <Pause className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-px" aria-hidden="true" />
                  )}
                </motion.button>
                <div>
                  <div className="text-xs font-semibold text-muted">
                    {playing ? "Replaying 2000 → 2024" : "Year scrubber"}
                  </div>
                  <div className="text-xs text-faint">
                    Press Play or drag slider
                  </div>
                </div>
              </div>

              <div className="font-serif text-3xl font-semibold tracking-tight text-accent tabular-nums sm:text-4xl">
                {activeYear}
              </div>
            </div>

            <div className="py-3.5">
              <input
                type="range"
                min={0}
                max={1}
                step={0.001}
                value={progress}
                onChange={(e) => {
                  stopPlay();
                  setProgress(Number(e.target.value));
                }}
                aria-label="Replay year 2000 to 2024"
                className="w-full"
              />
              <div className="mt-2 flex items-center justify-between gap-1">
                {MILESTONE_YEARS.map((yr) => {
                  const active = yr === activeYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        stopPlay();
                        const idx = years.indexOf(yr);
                        if (idx >= 0) setProgress(idx / (years.length - 1));
                      }}
                      className={`min-h-[32px] rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                        active
                          ? "bg-accent-soft text-accent"
                          : "text-muted hover:bg-surface-tint hover:text-ink"
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 border-t border-rule">
              {ethMetrics.map((m, idx) => (
                <Link
                  key={m.code}
                  href={`/apps/east-africa/?ind=${encodeURIComponent(m.code)}`}
                  className={`group py-3.5 transition-colors hover:bg-surface-tint/60 ${
                    idx % 2 === 1 ? "border-l border-rule pl-4 sm:pl-5" : "pr-4"
                  } ${idx >= 2 ? "border-t border-rule" : ""}`}
                >
                  <div className="text-xs font-semibold text-muted group-hover:text-accent">
                    {m.label}
                  </div>
                  <div className="mt-0.5 font-serif text-xl font-semibold text-ink tabular-nums sm:text-[1.75rem]">
                    {m.formatted}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Mobile full-width stacked CTAs; Desktop inline */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
            <motion.div whileTap={TAP_SCALE} className="w-full sm:w-auto">
              <Link
                href={explorerHref}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover sm:inline-flex sm:w-auto"
              >
                <span>
                  {lang === "am"
                    ? "የምስራቅ አፍሪካ መመልከቻ ክፈት"
                    : "Open East Africa explorer"}
                </span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </motion.div>
            <Link
              href="/methodology/"
              className="flex min-h-[46px] w-full items-center justify-center rounded-full border border-rule-strong px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-surface-tint sm:inline-flex sm:w-auto"
            >
              Methodology &amp; CSV
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
