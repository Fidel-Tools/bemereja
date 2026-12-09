"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronDown, Pause, Play, SlidersHorizontal } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { renderBumpChart } from "@/lib/charts/bump";
import { renderDumbbellChart } from "@/lib/charts/dumbbell";
import { renderRadialChart } from "@/lib/charts/radial";
import { renderTrajectoryChart } from "@/lib/charts/trajectory";
import type { ChartHitModel } from "@/lib/charts/utils";
import {
  downloadBrandedPng,
  downloadCsv,
  pickSupportedVideoMime,
  recordBrandedVideo,
} from "@/lib/export";
import {
  formatDelta,
  formatValue,
  getCountrySummary,
  rankCountries,
} from "@/lib/format";
import { SPRING_TACTILE, TAP_SCALE, TRANSITION_ENTER, TRANSITION_EXIT } from "@/lib/motion";
import type {
  ChartView,
  CountriesMap,
  ExportFormat,
  IndicatorPayload,
  Manifest,
  ManifestIndicator,
  SlicedSeriesData,
} from "@/lib/types";
import { ExportPopover } from "./ExportPopover";
import { MobileFilterSheet } from "./MobileFilterSheet";
import { MobileViewDock } from "./MobileViewDock";
import { STORY_PRESETS, type StoryPreset } from "./presets";
import { IndicatorSelect, SimpleSelect } from "@/components/ui/SelectMenu";

const VALID_VIEWS = new Set<ChartView>(["trend", "radial", "dumbbell", "bump"]);
const VALID_FROMS = new Set([2000, 2005, 2010, 2015]);

const VIEW_TABS: { id: ChartView; label: string }[] = [
  { id: "trend", label: "Trajectory" },
  { id: "radial", label: "Radial" },
  { id: "dumbbell", label: "Then vs now" },
  { id: "bump", label: "Bump rank" },
];

interface EastAfricaExplorerProps {
  manifest: Manifest;
  countriesMeta: CountriesMap;
  initialIndicatorData: IndicatorPayload;
}

export function EastAfricaExplorer({
  manifest,
  countriesMeta,
  initialIndicatorData,
}: EastAfricaExplorerProps) {
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const { lang, countryName } = useLanguage();

  const defaultInd = useMemo(
    () =>
      manifest.indicators.find((i) => i.default)?.code ||
      manifest.indicators[0].code,
    [manifest.indicators]
  );

  const defaultCountries = useMemo(
    () =>
      Object.entries(countriesMeta)
        .filter(([, meta]) => meta.default)
        .map(([iso3]) => iso3),
    [countriesMeta]
  );

  const validCodes = useMemo(
    () => new Set(manifest.indicators.map((i) => i.code)),
    [manifest.indicators]
  );

  // Initial URL state parsing
  const initialState = useMemo(() => {
    const urlInd = searchParams.get("ind");
    const ind = urlInd && validCodes.has(urlInd) ? urlInd : defaultInd;

    const urlCountries = (searchParams.get("countries") || "")
      .split(",")
      .map((c) => c.trim().toUpperCase())
      .filter((c) => Boolean(countriesMeta[c]));
    const countries = urlCountries.length > 0 ? urlCountries : defaultCountries;

    const urlFrom = Number(searchParams.get("from"));
    const fromYear = VALID_FROMS.has(urlFrom) ? urlFrom : 2000;

    const rawView = searchParams.get("view");
    let view: ChartView = "trend";
    if (rawView === "bars") view = "dumbbell";
    else if (rawView === "indexed") view = "radial";
    else if (rawView && VALID_VIEWS.has(rawView as ChartView)) {
      view = rawView as ChartView;
    }

    const urlIndexed = searchParams.get("indexed");
    const indMeta = manifest.indicators.find((i) => i.code === ind);
    const indexed =
      urlIndexed === "1"
        ? true
        : urlIndexed === "0"
          ? false
          : Boolean(indMeta?.indexable && countries.length > 1);

    return { ind, countries, fromYear, view, indexed };
  }, [searchParams, validCodes, defaultInd, countriesMeta, defaultCountries, manifest.indicators]);

  const [indicator, setIndicator] = useState<string>(initialState.ind);
  const [countries, setCountries] = useState<string[]>(initialState.countries);
  const [fromYear, setFromYear] = useState<number>(initialState.fromYear);
  const [view, setView] = useState<ChartView>(initialState.view);
  const [indexed, setIndexed] = useState<boolean>(initialState.indexed);
  const [activeYearIdx, setActiveYearIdx] = useState<number | null>(null);
  const [progress, setProgress] = useState<number>(1);
  const [playing, setPlaying] = useState<boolean>(false);
  const [sheetOpen, setSheetOpen] = useState<boolean>(false);
  const [tableOpen, setTableOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [videoSupported, setVideoSupported] = useState<boolean>(false);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);

  const cacheRef = useRef<Map<string, IndicatorPayload>>(
    new Map([[initialIndicatorData.code, initialIndicatorData]])
  );
  const [currentData, setCurrentData] = useState<IndicatorPayload>(
    initialIndicatorData
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hitModelRef = useRef<ChartHitModel | null>(null);
  const rafRef = useRef<number | null>(null);
  const videoJobRef = useRef<{ cancel: () => void } | null>(null);
  const mobileFilterTriggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setVideoSupported(Boolean(pickSupportedVideoMime()));
  }, []);

  // Sync URL while preserving UTM parameters
  useEffect(() => {
    if (typeof window === "undefined") return;
    const currentParams = new URLSearchParams(window.location.search);
    const nextParams = new URLSearchParams();
    for (const [k, v] of currentParams.entries()) {
      if (k.startsWith("utm_")) nextParams.set(k, v);
    }
    nextParams.set("ind", indicator);
    nextParams.set("countries", countries.join(","));
    if (fromYear !== 2000) nextParams.set("from", String(fromYear));
    if (view !== "trend") nextParams.set("view", view);
    if (indexed) nextParams.set("indexed", "1");

    const nextUrl = `${window.location.pathname}?${nextParams.toString()}`;
    window.history.replaceState(null, "", nextUrl);
  }, [indicator, countries, fromYear, view, indexed]);

  // Fetch indicator JSON on indicator change
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const cached = cacheRef.current.get(indicator);
      if (cached) {
        setCurrentData(cached);
        setErrorMsg(null);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/data/clean/east_africa/${indicator}.json`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as IndicatorPayload;
        cacheRef.current.set(indicator, json);
        if (!cancelled) {
          setCurrentData(json);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : "Failed to load indicator data"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [indicator]);

  const groupedIndicators = useMemo(() => {
    const byCategory = new Map<string, ManifestIndicator[]>();
    for (const ind of manifest.indicators) {
      if (!byCategory.has(ind.category)) byCategory.set(ind.category, []);
      byCategory.get(ind.category)!.push(ind);
    }
    return Array.from(byCategory.entries());
  }, [manifest.indicators]);

  const sliced = useMemo<SlicedSeriesData>(() => {
    const startIdx = Math.max(
      0,
      currentData.years.findIndex((y) => y >= fromYear)
    );
    let endIdx = currentData.years.length - 1;
    while (endIdx > startIdx) {
      const hasAny = countries.some(
        (iso3) => currentData.series[iso3]?.[endIdx] !== null
      );
      if (hasAny) break;
      endIdx -= 1;
    }
    const years = currentData.years.slice(startIdx, endIdx + 1);
    const series: Record<string, (number | null)[]> = {};
    for (const iso3 of countries) {
      series[iso3] = (currentData.series[iso3] || []).slice(
        startIdx,
        endIdx + 1
      );
    }
    return { years, series };
  }, [currentData, fromYear, countries]);

  const indMeta = useMemo(
    () => manifest.indicators.find((i) => i.code === currentData.code),
    [manifest.indicators, currentData.code]
  );

  const shortLabel = indMeta
    ? indMeta.short_title.toLowerCase()
    : currentData.title;

  const headlines = useMemo(() => {
    const eth = getCountrySummary(currentData, sliced, "ETH");
    const yrSpan = sliced.years.length
      ? `${sliced.years[0]}–${sliced.years[sliced.years.length - 1]}`
      : "";

    let title = currentData.title;
    if (countries.includes("ETH") && eth.latest) {
      const latestStr = formatValue(
        eth.latest.value,
        currentData.format,
        currentData.decimals
      );
      if (view === "radial") {
        title = `Radial comparison of ${shortLabel} across East Africa (${yrSpan})`;
      } else if (view === "bump") {
        title = `How Ethiopia’s ${shortLabel} rank shifted (${yrSpan})`;
      } else if (
        view === "dumbbell" &&
        eth.earliest &&
        eth.earliest.year < eth.latest.year
      ) {
        const firstStr = formatValue(
          eth.earliest.value,
          currentData.format,
          currentData.decimals
        );
        title = `Ethiopia ${shortLabel}: ${firstStr} (${eth.earliest.year}) → ${latestStr} (${eth.latest.year})`;
      } else if (eth.earliest && eth.earliest.year < eth.latest.year) {
        const deltaStr = formatDelta(
          eth.earliest.value,
          eth.latest.value,
          currentData.format,
          currentData.decimals
        );
        title = `Ethiopia ${shortLabel} reached ${latestStr} in ${eth.latest.year} (${deltaStr})`;
      } else {
        title = `Ethiopia ${shortLabel}: ${latestStr} in ${eth.latest.year}`;
      }
    }

    const subtitle =
      view === "radial"
        ? `${currentData.title} (${currentData.unit}) · Press Play or scrub year`
        : view === "trend" && indexed
          ? `${currentData.title} (% change since ${sliced.years[0] ?? fromYear}), ${yrSpan}`
          : `${currentData.title} (${currentData.unit}), ${yrSpan}`;

    let note = currentData.note;
    if (!note && countries.length > 6) {
      note = `Showing ${countries.length} countries; four to six reads clearest on mobile.`;
    }
    return { title, subtitle, note };
  }, [currentData, sliced, countries, view, indexed, shortLabel]);

  const kpi = useMemo(() => {
    const eth = getCountrySummary(currentData, sliced, "ETH");
    if (!eth.latest) return null;

    const latestStr = formatValue(
      eth.latest.value,
      currentData.format,
      currentData.decimals
    );
    const deltaStr =
      eth.earliest && eth.earliest.year < eth.latest.year
        ? formatDelta(
            eth.earliest.value,
            eth.latest.value,
            currentData.format,
            currentData.decimals
          )
        : "—";
    const fromLbl = eth.earliest ? `vs ${eth.earliest.year}` : "1 year";

    const items = countries.map((iso3) => ({
      iso3,
      value: getCountrySummary(currentData, sliced, iso3).latest?.value ?? null,
    }));
    const { sorted, ranks } = rankCountries(items, currentData.polarity);
    const ethRank = ranks.ETH;
    const rankStr =
      ethRank !== null && ethRank !== undefined
        ? `#${ethRank} of ${sorted.length}`
        : null;

    return {
      year: eth.latest.year,
      latestStr,
      deltaStr,
      fromLbl,
      rankStr,
      polarityNote:
        currentData.polarity === "low" ? "Lower is better" : "Selected peers",
    };
  }, [currentData, sliced, countries]);

  // Draw active chart
  const drawChart = useCallback(() => {
    const canvas = canvasRef.current;
    const stageEl = stageRef.current;
    if (!canvas || !stageEl || loading || errorMsg) return;

    const isMobile = window.innerWidth < 540;
    if (view === "dumbbell") {
      const perRow = isMobile ? 64 : 52;
      stageEl.style.height = `${Math.max(240, countries.length * perRow + 72)}px`;
      hitModelRef.current = renderDumbbellChart({
        canvas,
        stageEl,
        data: currentData,
        sliced,
        countries,
        countriesMeta,
        lang,
        activeYearIdx,
        progress,
      });
    } else if (view === "radial") {
      stageEl.style.height = isMobile ? "330px" : "450px";
      hitModelRef.current = renderRadialChart({
        canvas,
        stageEl,
        data: currentData,
        sliced,
        countries,
        countriesMeta,
        lang,
        activeYearIdx,
        progress,
      });
    } else if (view === "bump") {
      stageEl.style.height = isMobile ? "285px" : "420px";
      hitModelRef.current = renderBumpChart({
        canvas,
        stageEl,
        data: currentData,
        sliced,
        countries,
        countriesMeta,
        lang,
        activeYearIdx,
        progress,
      });
    } else {
      stageEl.style.height = isMobile ? "290px" : "450px";
      hitModelRef.current = renderTrajectoryChart({
        canvas,
        stageEl,
        data: currentData,
        sliced,
        countries,
        countriesMeta,
        lang,
        indexed,
        activeYearIdx,
        progress,
      });
    }
  }, [
    currentData,
    sliced,
    countries,
    countriesMeta,
    lang,
    view,
    indexed,
    activeYearIdx,
    progress,
    loading,
    errorMsg,
  ]);

  useEffect(() => {
    drawChart();
  }, [drawChart]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => drawChart(), 120);
    };
    window.addEventListener("resize", onResize);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [drawChart]);

  // Entry reveal animation when data/view changes
  const stopPlayback = useCallback(() => {
    setPlaying(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const triggerReveal = useCallback(() => {
    stopPlayback();
    if (reduceMotion) {
      setProgress(1);
      return;
    }
    setProgress(0);
    const start = performance.now();
    const dur = 760;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setProgress(p);
      if (p < 1) rafRef.current = requestAnimationFrame(step);
      else rafRef.current = null;
    };
    rafRef.current = requestAnimationFrame(step);
  }, [reduceMotion, stopPlayback]);

  useEffect(() => {
    triggerReveal();
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [currentData.code, view, fromYear, indexed, triggerReveal]);

  const togglePlay = () => {
    if (playing) {
      stopPlayback();
      return;
    }
    stopPlayback();
    if (reduceMotion) {
      setProgress(1);
      setActiveYearIdx(null);
      return;
    }
    const startP = progress >= 0.99 ? 0 : progress;
    setProgress(startP);
    setActiveYearIdx(null);
    setPlaying(true);

    const startTime = performance.now();
    const durationMs = 2400;
    const tick = (now: number) => {
      const elapsed = now - startTime;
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

  const activePresetKey = `${indicator}|${countries.join(",")}|${fromYear}|${view}`;

  const handleSelectIndicator = (code: string) => {
    const meta = manifest.indicators.find((i) => i.code === code);
    setIndicator(code);
    setActiveYearIdx(null);
    setIndexed(Boolean(meta?.indexable && countries.length > 1));
  };

  const handleApplyPreset = (preset: StoryPreset) => {
    const meta = manifest.indicators.find((i) => i.code === preset.ind);
    setIndicator(preset.ind);
    setCountries([...preset.countries]);
    setFromYear(preset.from);
    setView(preset.view);
    setActiveYearIdx(null);
    setIndexed(Boolean(meta?.indexable && preset.countries.length > 1));
  };

  const handleToggleCountry = (iso3: string) => {
    setCountries((prev) => {
      if (prev.includes(iso3)) {
        if (prev.length === 1) return prev;
        return prev.filter((c) => c !== iso3);
      }
      return [...prev, iso3];
    });
  };

  const handleCanvasPointer = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const hit = hitModelRef.current;
    if (!hit) return;

    if (view === "radial" && hit.findNearestNode) {
      const node = hit.findNearestNode(ev.clientX, ev.clientY);
      if (node) {
        setTip({
          text: `${node.name} (${node.year}): ${node.val}`,
          x: ev.clientX,
          y: ev.clientY,
        });
      } else {
        setTip(null);
      }
      return;
    }

    if (view === "dumbbell" && hit.findDumbbellRow) {
      const row = hit.findDumbbellRow(ev.clientY);
      if (row) {
        setTip({
          text: `${row.name}: ${row.firstStr} (${row.firstYear}) → ${row.latestStr} (${row.latestYear}) · ${row.deltaStr}`,
          x: ev.clientX,
          y: ev.clientY,
        });
      } else {
        setTip(null);
      }
      return;
    }

    if (hit.getIndexForX) {
      stopPlayback();
      setProgress(1);
      const nextIdx = hit.getIndexForX(ev.clientX);
      if (nextIdx !== activeYearIdx) {
        setActiveYearIdx(nextIdx);
      }
    }
  };

  const renderExportCanvas = (
    p: number,
    sizeOverride: { w: number; h: number; dpr?: number },
    targetCanvas: HTMLCanvasElement = document.createElement("canvas")
  ) => {
    const opts = {
      canvas: targetCanvas,
      stageEl: null,
      data: currentData,
      sliced,
      countries,
      countriesMeta,
      lang,
      indexed,
      activeYearIdx: null,
      progress: p,
      sizeOverride,
    };
    if (view === "dumbbell") renderDumbbellChart(opts);
    else if (view === "radial") renderRadialChart(opts);
    else if (view === "bump") renderBumpChart(opts);
    else renderTrajectoryChart(opts);
    return targetCanvas;
  };

  const handleExportPng = async (format: ExportFormat) => {
    const size =
      format === "portrait-4-5"
        ? { w: 1080, h: 720, dpr: 1.5 }
        : { w: 1180, h: 700, dpr: 1.5 };
    const offscreen = renderExportCanvas(1, size);
    const ethSummary = getCountrySummary(currentData, sliced, "ETH");
    const kicker = ethSummary.latest
      ? `ETH ${ethSummary.latest.year}: ${formatValue(
          ethSummary.latest.value,
          currentData.format,
          currentData.decimals
        )}`
      : "";
    await downloadBrandedPng({
      chartCanvas: offscreen,
      format,
      title: headlines.title,
      subtitle: headlines.subtitle,
      kickerText: kicker,
      sourceText: `Source: ${currentData.source}`,
      filename: `${currentData.code.toLowerCase()}-${view}-${format}.png`,
    });
  };

  const handleExportVideo = async (format: ExportFormat) => {
    if (videoJobRef.current) {
      videoJobRef.current.cancel();
      return;
    }
    stopPlayback();
    const offscreen = document.createElement("canvas");
    const size =
      format === "portrait-4-5"
        ? { w: 1080, h: 720, dpr: 1 }
        : { w: 1180, h: 700, dpr: 1 };

    try {
      setVideoProgress(0);
      const job = await recordBrandedVideo({
        renderChartFrame: (p) => renderExportCanvas(p, size, offscreen),
        format,
        title: headlines.title,
        subtitle: headlines.subtitle,
        getKickerForProgress: (p) => {
          const years = sliced.years;
          if (!years.length) return "";
          const idx = Math.max(
            0,
            Math.min(years.length - 1, Math.round(p * (years.length - 1)))
          );
          const val = sliced.series.ETH?.[idx];
          if (val !== null && val !== undefined) {
            return `ETH ${years[idx]}: ${formatValue(
              val,
              currentData.format,
              currentData.decimals
            )}`;
          }
          return String(years[idx]);
        },
        sourceText: `Source: ${currentData.source}`,
        filenameBase: `${currentData.code.toLowerCase()}-${view}-${format}`,
        onProgress: (p) => setVideoProgress(p),
      });
      videoJobRef.current = job;
      await job.promise;
    } catch {
      // handled cleanly in finally
    } finally {
      videoJobRef.current = null;
      setVideoProgress(null);
    }
  };

  const handleExportCsv = () => {
    const headers = ["year", ...countries];
    const rows = sliced.years.map((yr, idx) => [
      yr,
      ...countries.map((iso3) => sliced.series[iso3]?.[idx] ?? null),
    ]);
    downloadCsv({
      filename: `${currentData.code.toLowerCase()}-east-africa.csv`,
      headers,
      rows,
    });
  };

  const handleShare = async (): Promise<boolean> => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      return true;
    } catch {
      return false;
    }
  };

  const scrubbedYearIndex =
    sliced.years.length > 0
      ? activeYearIdx !== null
        ? activeYearIdx
        : Math.max(
            0,
            Math.min(
              sliced.years.length - 1,
              Math.round(progress * (sliced.years.length - 1))
            )
          )
      : null;

  const displayYear =
    scrubbedYearIndex !== null ? sliced.years[scrubbedYearIndex] : "—";

  const getBadgeForCountry = (iso3: string) => {
    const yrIdx =
      activeYearIdx !== null
        ? activeYearIdx
        : progress < 0.99 && sliced.years.length > 0
          ? Math.max(
              0,
              Math.min(
                sliced.years.length - 1,
                Math.round(progress * (sliced.years.length - 1))
              )
            )
          : null;

    if (view === "bump" && hitModelRef.current?.ranks && yrIdx !== null) {
      const r = hitModelRef.current.ranks[iso3]?.[yrIdx];
      return r ? `#${r}` : "—";
    }
    if (yrIdx !== null) {
      return formatValue(
        sliced.series[iso3]?.[yrIdx],
        currentData.format,
        currentData.decimals
      );
    }
    const latest = getCountrySummary(currentData, sliced, iso3).latest;
    return latest
      ? formatValue(latest.value, currentData.format, currentData.decimals)
      : "—";
  };

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-4 pt-0 pb-24 sm:px-6 lg:px-10 md:py-6 md:pb-12">
        {/* Seamless edge-to-edge mobile filter bar */}
        <button
          ref={mobileFilterTriggerRef}
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          className="-mx-4 mb-5 flex min-h-[54px] w-[calc(100%+2rem)] items-center justify-between gap-3 border-b border-rule bg-surface-tint/70 px-4 py-2.5 text-left transition-colors active:bg-surface-tint md:hidden cursor-pointer"
        >
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-sm font-semibold text-ink">
              {indMeta ? indMeta.title : currentData.title}
            </span>
            <span className="text-xs text-muted tabular-nums">
              {fromYear}–Latest · {countries.length}{" "}
              {countries.length === 1 ? "country" : "countries"}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1.5 text-xs font-semibold text-ink">
            <SlidersHorizontal className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Filters</span>
          </span>
        </button>

        {/* Desktop controls */}
        <div className="hidden md:block">
          <div
            className="no-scrollbar mb-4 flex gap-5 overflow-x-auto border-b border-rule"
            role="group"
            aria-label="Curated stories"
          >
            {STORY_PRESETS.map((p) => {
              const key = `${p.ind}|${p.countries.join(",")}|${p.from}|${p.view}`;
              const active = key === activePresetKey;
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleApplyPreset(p)}
                  className={`relative min-h-[44px] shrink-0 px-0.5 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                    active ? "text-accent" : "text-muted hover:text-ink"
                  }`}
                >
                  <span>{p.label}</span>
                  {active && (
                    <motion.span
                      layoutId="preset-active-bar"
                      transition={SPRING_TACTILE}
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-accent"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mb-5 grid grid-cols-[minmax(220px,1.4fr)_minmax(145px,0.7fr)_auto] items-center gap-3">
            <div>
              <label className="sr-only" htmlFor="indicator-select">
                Indicator
              </label>
              <IndicatorSelect
                id="indicator-select"
                value={indicator}
                groupedIndicators={groupedIndicators}
                onChange={handleSelectIndicator}
              />
            </div>

            <div>
              <label className="sr-only" htmlFor="range-select">
                Time window
              </label>
              <SimpleSelect
                id="range-select"
                value={fromYear}
                options={[
                  { value: 2000, label: "2000 – Latest" },
                  { value: 2005, label: "2005 – Latest" },
                  { value: 2010, label: "2010 – Latest" },
                  { value: 2015, label: "2015 – Latest" },
                ]}
                onChange={(yr) => {
                  setFromYear(yr);
                  setActiveYearIdx(null);
                }}
              />
            </div>

            <div
              role="group"
              aria-label="Visualization mode"
              className="inline-flex flex-wrap gap-1 rounded-full bg-surface-tint p-1"
            >
              {VIEW_TABS.map((tab) => {
                const active = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setView(tab.id);
                      setActiveYearIdx(null);
                    }}
                    className={`relative min-h-[38px] rounded-full px-3.5 text-[0.84rem] font-semibold transition-colors cursor-pointer ${
                      active ? "text-ink" : "text-muted hover:text-ink"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="view-tab-pill"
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
        </div>

        {/* Main Editorial Stage (open, hairline-separated on desktop) */}
        <section
          className="min-w-0 md:border-t md:border-rule md:pt-6"
          aria-live="polite"
        >
          {errorMsg ? (
            <div className="rounded-[10px] bg-danger-soft p-5 text-sm text-danger">
              Data failed to load ({errorMsg}).{" "}
              <button
                type="button"
                onClick={() => setIndicator(indicator)}
                className="ml-2 rounded-full border border-danger px-3 py-1 text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <>
              <div className="mb-3.5 flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div>
                  <h1 className="max-w-[34ch] font-serif text-[clamp(1.32rem,4.2vw,2rem)] font-medium leading-[1.15] tracking-tight text-ink">
                    {headlines.title}
                  </h1>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                    <p className="text-sm text-muted">{headlines.subtitle}</p>
                    {view === "trend" && countries.length > 1 && (
                      <button
                        type="button"
                        aria-pressed={indexed}
                        onClick={() => setIndexed((v) => !v)}
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors cursor-pointer ${
                          indexed
                            ? "border-accent bg-accent-soft text-accent"
                            : "border-rule bg-surface-tint text-muted hover:text-ink"
                        }`}
                      >
                        {indexed
                          ? `Showing % change ✓`
                          : `% change since ${fromYear}`}
                      </button>
                    )}
                  </div>
                </div>

                {kpi && (
                  <div className="grid shrink-0 grid-cols-3 gap-3 border-b border-rule pb-3 lg:flex lg:flex-nowrap lg:gap-9 lg:border-b-0 lg:pb-0">
                    <div className="shrink-0">
                      <div className="text-xs font-semibold text-muted whitespace-nowrap">
                        Ethiopia · {kpi.year}
                      </div>
                      <div className="mt-0.5 font-serif text-[clamp(1.25rem,3vw,1.8rem)] font-semibold leading-none whitespace-nowrap text-ink tabular-nums">
                        {kpi.latestStr}
                      </div>
                    </div>
                    <div className="shrink-0">
                      <div className="text-xs font-semibold text-muted whitespace-nowrap">
                        Change
                      </div>
                      <div className="mt-0.5 font-serif text-[clamp(1.25rem,3vw,1.8rem)] font-semibold leading-none whitespace-nowrap text-ink tabular-nums">
                        {kpi.deltaStr}
                      </div>
                      <div className="mt-0.5 text-[11px] whitespace-nowrap text-muted tabular-nums">
                        {kpi.fromLbl}
                      </div>
                    </div>
                    {kpi.rankStr && (
                      <div className="shrink-0">
                        <div className="text-xs font-semibold text-muted whitespace-nowrap">
                          Rank
                        </div>
                        <div className="mt-0.5 font-serif text-[clamp(1.25rem,3vw,1.8rem)] font-semibold leading-none whitespace-nowrap text-ink tabular-nums">
                          {kpi.rankStr}
                        </div>
                        <div className="mt-0.5 text-[11px] whitespace-nowrap text-muted">
                          {kpi.polarityNote}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {headlines.note && (
                <p className="mt-2 border-l-2 border-accent/40 bg-accent-soft/60 px-3 py-2 text-xs sm:text-sm text-ink">
                  {headlines.note}
                </p>
              )}

              {/* Canvas stage */}
              <div
                ref={stageRef}
                className={`relative my-3.5 w-full touch-pan-y transition-opacity ${
                  loading ? "opacity-50" : "opacity-100"
                }`}
                style={{ height: "410px" }}
              >
                <canvas
                  ref={canvasRef}
                  role="img"
                  aria-label={headlines.title}
                  onPointerDown={handleCanvasPointer}
                  onPointerMove={handleCanvasPointer}
                  onPointerLeave={() => {
                    setTip(null);
                    if (activeYearIdx !== null && view !== "dumbbell") {
                      setActiveYearIdx(null);
                    }
                  }}
                />
              </div>

              {/* Play + Scrubber */}
              <div className="mb-3.5 flex items-center gap-3 rounded-[10px] bg-surface-tint px-3 py-2">
                <motion.button
                  type="button"
                  whileTap={TAP_SCALE}
                  onClick={togglePlay}
                  aria-pressed={playing}
                  aria-label={playing ? "Pause timeline" : "Play timeline"}
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
                    playing
                      ? "border-accent bg-accent text-surface"
                      : "border-rule-strong bg-surface text-ink hover:border-accent hover:text-accent"
                  }`}
                >
                  {playing ? (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Play className="h-3.5 w-3.5 translate-x-px" aria-hidden="true" />
                  )}
                </motion.button>

                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.001}
                  value={
                    activeYearIdx !== null && sliced.years.length > 1
                      ? activeYearIdx / (sliced.years.length - 1)
                      : progress
                  }
                  onChange={(e) => {
                    stopPlayback();
                    const v = Number(e.target.value);
                    if (view === "dumbbell" && sliced.years.length > 1) {
                      setActiveYearIdx(
                        Math.round(v * (sliced.years.length - 1))
                      );
                      setProgress(1);
                    } else {
                      setActiveYearIdx(null);
                      setProgress(v);
                    }
                  }}
                  aria-label="Timeline year"
                  className="h-1.5 flex-1 cursor-pointer accent-accent"
                />

                <span className="min-w-[44px] text-right font-serif text-base font-semibold text-ink tabular-nums">
                  {displayYear}
                </span>
              </div>

              {/* Mobile legend readout */}
              <div
                className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-y border-rule py-3 md:hidden"
                aria-label="Selected countries"
              >
                {countries.map((iso3) => {
                  const meta = countriesMeta[iso3];
                  if (!meta) return null;
                  return (
                    <div
                      key={iso3}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ background: meta.color }}
                        />
                        <span>{countryName(meta)}</span>
                      </span>
                      <span className="font-bold text-ink tabular-nums">
                        {getBadgeForCountry(iso3)}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Desktop country toggle chips */}
              <div
                className="hidden flex-wrap gap-2 border-y border-rule py-4 md:flex"
                role="group"
                aria-label="Toggle countries"
              >
                {Object.entries(countriesMeta).map(([iso3, meta]) => {
                  const active = countries.includes(iso3);
                  const badge = active ? getBadgeForCountry(iso3) : "";
                  return (
                    <motion.button
                      key={iso3}
                      type="button"
                      whileTap={TAP_SCALE}
                      aria-pressed={active}
                      onClick={() => handleToggleCountry(iso3)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 text-xs sm:text-[0.84rem] transition-colors cursor-pointer ${
                        active
                          ? "border-rule-strong bg-surface font-semibold text-ink"
                          : "border-transparent bg-surface-tint font-medium text-muted hover:text-ink"
                      }`}
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{
                          background: meta.color,
                          opacity: active ? 1 : 0.3,
                        }}
                      />
                      <span>{countryName(meta)}</span>
                      {badge && (
                        <span className="ml-0.5 text-xs text-muted tabular-nums">
                          {badge}
                        </span>
                      )}
                    </motion.button>
                  );
                })}
              </div>

              {/* Actions & Source footer */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                <ExportPopover
                  onShare={handleShare}
                  onExportPng={handleExportPng}
                  onExportVideo={handleExportVideo}
                  onExportCsv={handleExportCsv}
                  videoSupported={videoSupported}
                  videoProgress={videoProgress}
                  onCancelVideo={() => videoJobRef.current?.cancel()}
                />

                <div className="text-xs text-muted">
                  <a
                    href={currentData.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-rule-strong hover:text-accent"
                  >
                    Source: {currentData.source}
                  </a>{" "}
                  · Updated {manifest.updated_at} ·{" "}
                  <Link href="/methodology/" className="hover:text-accent underline">
                    Methodology
                  </Link>
                </div>
              </div>

              {/* Collapsible Data Table */}
              <div className="mt-4 border-t border-rule pt-2.5">
                <button
                  type="button"
                  aria-expanded={tableOpen}
                  aria-controls="table-panel"
                  onClick={() => setTableOpen((v) => !v)}
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-ink cursor-pointer"
                >
                  <span>Inspect underlying data table</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      tableOpen ? "rotate-180" : ""
                    }`}
                    aria-hidden="true"
                  />
                </button>

                <AnimatePresence initial={false}>
                  {tableOpen && (
                    <motion.div
                      id="table-panel"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{
                        opacity: 1,
                        height: "auto",
                        transition: TRANSITION_ENTER,
                      }}
                      exit={{
                        opacity: 0,
                        height: 0,
                        transition: TRANSITION_EXIT,
                      }}
                      className="no-scrollbar mt-2 w-full overflow-x-auto"
                    >
                      <table className="w-full border-collapse text-xs sm:text-sm tabular-nums">
                        <thead>
                          <tr>
                            <th className="border-b border-rule-strong py-2 pr-3 text-left font-semibold text-muted">
                              Year
                            </th>
                            {countries.map((iso3) => (
                              <th
                                key={iso3}
                                className={`border-b border-rule-strong px-3 py-2 text-right font-semibold whitespace-nowrap ${
                                  iso3 === "ETH" ? "text-accent" : "text-muted"
                                }`}
                              >
                                {countryName(countriesMeta[iso3])}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {[...sliced.years].reverse().map((yr, revIdx) => {
                            const idx = sliced.years.length - 1 - revIdx;
                            return (
                              <tr key={yr}>
                                <td className="border-b border-rule py-2 pr-3 text-left font-semibold text-ink">
                                  {yr}
                                </td>
                                {countries.map((iso3) => (
                                  <td
                                    key={iso3}
                                    className={`border-b border-rule px-3 py-2 text-right whitespace-nowrap ${
                                      iso3 === "ETH"
                                        ? "font-semibold text-accent"
                                        : "text-ink"
                                    }`}
                                  >
                                    {formatValue(
                                      sliced.series[iso3]?.[idx],
                                      currentData.format,
                                      currentData.decimals
                                    )}
                                  </td>
                                ))}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Floating radial/dumbbell tooltip */}
      {tip && (
        <div
          role="tooltip"
          style={{
            left: Math.min(tip.x + 12, window.innerWidth - 250),
            top: Math.min(tip.y + 12, window.innerHeight - 80),
          }}
          className="pointer-events-none fixed z-80 max-w-[240px] rounded-lg bg-ink px-2.5 py-1.5 text-xs font-medium text-surface shadow-lg"
        >
          {tip.text}
        </div>
      )}

      <MobileFilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        groupedIndicators={groupedIndicators}
        selectedIndicator={indicator}
        onSelectIndicator={handleSelectIndicator}
        fromYear={fromYear}
        onSelectFromYear={(yr) => {
          setFromYear(yr);
          setActiveYearIdx(null);
        }}
        selectedCountries={countries}
        onToggleCountry={handleToggleCountry}
        countriesMeta={countriesMeta}
        lang={lang}
        activePresetKey={activePresetKey}
        onApplyPreset={handleApplyPreset}
        returnFocusRef={mobileFilterTriggerRef}
      />

      <MobileViewDock
        activeView={view}
        onSelectView={(v) => {
          setView(v);
          setActiveYearIdx(null);
        }}
      />
    </>
  );
}
