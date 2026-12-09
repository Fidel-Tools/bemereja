"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Pause, Play } from "lucide-react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { FONT_SANS, FONT_SERIF, setupHiDpiCanvas } from "@/lib/charts/utils";
import {
  downloadBrandedPng,
  downloadCsv,
  pickSupportedVideoMime,
  recordBrandedVideo,
} from "@/lib/export";
import { formatValue } from "@/lib/format";
import { TAP_SCALE } from "@/lib/motion";
import type { ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface PopulationYearRecord {
  year: number;
  projected: boolean;
  total: number;
  male: number[];
  female: number[];
  median_age: number;
  youth_pct: number;
  working_pct: number;
  senior_pct: number;
  growth_pct: number | null;
  fertility: number | null;
}

export interface PopulationDataset {
  country: string;
  iso3: string;
  age_bands: string[];
  source: string;
  source_url: string;
  updated_at: string;
  years: PopulationYearRecord[];
}

export function PopulationPyramidApp({ data }: { data: PopulationDataset }) {
  const reduceMotion = useReducedMotion();
  const defaultIdx = Math.max(
    0,
    data.years.findIndex((y) => y.year === 2024)
  );
  const [yearIdx, setYearIdx] = useState<number>(defaultIdx);
  const [playing, setPlaying] = useState(false);
  const [birthYear, setBirthYear] = useState<string>("1998");
  const [hoveredBand, setHoveredBand] = useState<number | null>(null);
  const [videoSupported, setVideoSupported] = useState(false);
  const [videoProgress, setVideoProgress] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const videoJobRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    setVideoSupported(Boolean(pickSupportedVideoMime()));
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const current = data.years[yearIdx] || data.years[0];

  const maxCohortPop = useMemo(() => {
    let mx = 1;
    for (const yr of data.years) {
      for (const v of yr.male) if (v > mx) mx = v;
      for (const v of yr.female) if (v > mx) mx = v;
    }
    return mx;
  }, [data.years]);

  const birthComparison = useMemo(() => {
    const by = Number(birthYear);
    if (!Number.isFinite(by)) return null;
    const birthRec = data.years.find((y) => y.year === by);
    if (!birthRec) return null;
    const ageInActive = current.year - by;
    const bandIdx =
      ageInActive < 0
        ? null
        : Math.min(data.age_bands.length - 1, Math.floor(ageInActive / 5));
    const ratio = current.total / Math.max(1, birthRec.total);
    return {
      birthYear: by,
      birthTotal: birthRec.total,
      ageInActive,
      bandIdx,
      ratio,
    };
  }, [birthYear, current.year, current.total, data.years, data.age_bands.length]);

  const renderPyramid = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      rec: PopulationYearRecord,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;
      const padL = isMobile ? 12 : 36;
      const padR = isMobile ? 12 : 36;
      const padT = 36;
      const padB = 34;
      const centerGap = isMobile ? 46 : 58;
      const halfW = Math.max(60, (w - padL - padR - centerGap) / 2);
      const centerX = padL + halfW + centerGap / 2;
      const plotH = Math.max(120, h - padT - padB);
      const nBands = data.age_bands.length;
      const rowH = plotH / nBands;

      // Top headers: Male / Female
      ctx.font = `700 12px ${FONT_SANS}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "right";
      ctx.fillStyle = "#144b6e";
      ctx.fillText("Male", centerX - centerGap / 2 - 8, 16);

      ctx.textAlign = "left";
      ctx.fillStyle = "#2d7fb8";
      ctx.fillText("Female", centerX + centerGap / 2 + 8, 16);

      // Subtle year watermark in top-right
      ctx.save();
      ctx.fillStyle = rec.projected ? "#2d7fb8" : "#0c2638";
      ctx.globalAlpha = 0.08;
      ctx.font = `600 ${isMobile ? 48 : 80}px ${FONT_SERIF}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(String(rec.year), w - padR, padT);
      ctx.restore();

      const scaleMax = Math.ceil(maxCohortPop / 3_000_000) * 3_000_000;
      const wFor = (val: number) => (val / scaleMax) * halfW;

      // Vertical tick guides
      const tickVals = isMobile
        ? [scaleMax * 0.5, scaleMax]
        : [scaleMax / 3, (scaleMax * 2) / 3, scaleMax];
      ctx.font = `500 10.5px ${FONT_SANS}`;
      ctx.textBaseline = "top";
      ctx.textAlign = "center";
      for (const tv of tickVals) {
        const dx = wFor(tv);
        for (const sign of [-1, 1]) {
          const tx = centerX + sign * (centerGap / 2 + dx);
          ctx.strokeStyle = "#e5eff6";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(tx, padT);
          ctx.lineTo(tx, padT + plotH);
          ctx.stroke();

          ctx.fillStyle = "#4e6a7e";
          ctx.fillText(formatValue(tv, "compact", 0), tx, padT + plotH + 10);
        }
      }

      // Draw 17 mirrored bars (0-4 at bottom -> 80+ at top)
      for (let i = 0; i < nBands; i += 1) {
        const yBottom = padT + plotH - i * rowH;
        const barH = Math.max(4, rowH - 4);
        const yTop = yBottom - rowH + 2;
        const mVal = rec.male[i] || 0;
        const fVal = rec.female[i] || 0;
        const mw = wFor(mVal);
        const fw = wFor(fVal);

        const isBirthBand = birthComparison?.bandIdx === i;
        const isHovered = hoveredBand === i;

        if (isBirthBand || isHovered) {
          ctx.fillStyle = "rgba(223, 242, 254, 0.7)";
          ctx.fillRect(padL, yTop - 1, w - padL - padR, barH + 2);
        }

        // Male bar (left from center)
        ctx.fillStyle = isBirthBand ? "#0c2638" : "#144b6e";
        ctx.globalAlpha = rec.projected ? 0.78 : 0.94;
        ctx.beginPath();
        ctx.roundRect(centerX - centerGap / 2 - mw, yTop, mw, barH, [3, 0, 0, 3]);
        ctx.fill();

        // Female bar (right from center)
        ctx.fillStyle = isBirthBand ? "#144b6e" : "#2d7fb8";
        ctx.beginPath();
        ctx.roundRect(centerX + centerGap / 2, yTop, fw, barH, [0, 3, 3, 0]);
        ctx.fill();
        ctx.globalAlpha = 1;

        // Age label in center spine
        ctx.font = `${isBirthBand || isHovered ? "700" : "500"} 10.5px ${FONT_SANS}`;
        ctx.fillStyle = isBirthBand ? "#144b6e" : "#4e6a7e";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(data.age_bands[i], centerX, yTop + barH / 2);
      }

      if (hoveredBand !== null && hoveredBand >= 0 && hoveredBand < nBands) {
        const mVal = rec.male[hoveredBand] || 0;
        const fVal = rec.female[hoveredBand] || 0;
        const text = `Ages ${data.age_bands[hoveredBand]} (${rec.year}): ${formatValue(
          mVal,
          "compact",
          1
        )} M · ${formatValue(fVal, "compact", 1)} F`;
        ctx.save();
        ctx.font = `600 11.5px ${FONT_SANS}`;
        const tw = ctx.measureText(text).width + 20;
        ctx.fillStyle = "#0c2638";
        ctx.beginPath();
        ctx.roundRect(centerX - tw / 2, 4, tw, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(text, centerX, 16);
        ctx.restore();
      }
    },
    [data.age_bands, maxCohortPop, birthComparison, hoveredBand]
  );

  useEffect(() => {
    if (canvasRef.current && stageRef.current) {
      renderPyramid(canvasRef.current, stageRef.current, current);
    }
  }, [current, renderPyramid]);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        if (canvasRef.current && stageRef.current) {
          renderPyramid(canvasRef.current, stageRef.current, current);
        }
      }, 100);
    };
    window.addEventListener("resize", onResize);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, [current, renderPyramid]);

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
      setYearIdx(data.years.length - 1);
      return;
    }
    const startIdx = yearIdx >= data.years.length - 1 ? 0 : yearIdx;
    setYearIdx(startIdx);
    setPlaying(true);

    const t0 = performance.now();
    const dur = 5500;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur);
      const next = Math.round(startIdx + p * (data.years.length - 1 - startIdx));
      setYearIdx(next);
      if (p < 1) rafRef.current = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const handlePointer = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const py = clientY - rect.top;
    const padT = 36;
    const padB = 34;
    const plotH = rect.height - padT - padB;
    if (py < padT || py > padT + plotH) {
      setHoveredBand(null);
      return;
    }
    const idxFromTop = Math.floor(((py - padT) / plotH) * data.age_bands.length);
    const band = data.age_bands.length - 1 - idxFromTop;
    setHoveredBand(band >= 0 && band < data.age_bands.length ? band : null);
  };

  const handleExportPng = async (format: ExportFormat) => {
    const offscreen = document.createElement("canvas");
    renderPyramid(offscreen, null, current, {
      w: format === "portrait-4-5" ? 1080 : 1180,
      h: format === "portrait-4-5" ? 760 : 700,
      dpr: 1.5,
    });
    await downloadBrandedPng({
      chartCanvas: offscreen,
      format,
      title: `Ethiopia’s population pyramid in ${current.year}`,
      subtitle: `Median age ${current.median_age} years · Total ${formatValue(current.total, "compact", 1)}${current.projected ? " (UN projection)" : ""}`,
      kickerText: `ETH ${current.year}: ${current.youth_pct}% under 15`,
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-pyramid-${current.year}-${format}.png`,
    });
  };

  const handleExportVideo = async (format: ExportFormat) => {
    if (videoJobRef.current) {
      videoJobRef.current.cancel();
      return;
    }
    stopPlay();
    const offscreen = document.createElement("canvas");
    try {
      setVideoProgress(0);
      const job = await recordBrandedVideo({
        renderChartFrame: (p) => {
          const idx = Math.round(p * (data.years.length - 1));
          const rec = data.years[idx];
          renderPyramid(offscreen, null, rec, {
            w: format === "portrait-4-5" ? 1080 : 1180,
            h: format === "portrait-4-5" ? 760 : 700,
            dpr: 1,
          });
          return offscreen;
        },
        format,
        title: "Ethiopia’s demographic shift (1960–2050)",
        subtitle: "5-year male and female age cohorts · Historical & projected",
        getKickerForProgress: (p) => {
          const rec = data.years[Math.round(p * (data.years.length - 1))];
          return `${rec.year}: ${formatValue(rec.total, "compact", 1)} · Median ${rec.median_age}y`;
        },
        sourceText: `Source: ${data.source}`,
        filenameBase: `ethiopia-pyramid-1960-2050-${format}`,
        onProgress: setVideoProgress,
      });
      videoJobRef.current = job;
      await job.promise;
    } finally {
      videoJobRef.current = null;
      setVideoProgress(null);
    }
  };

  const handleExportCsv = () => {
    const headers = ["age_band", "male", "female", "total"];
    const rows = data.age_bands.map((b, i) => [
      b,
      current.male[i],
      current.female[i],
      current.male[i] + current.female[i],
    ]);
    downloadCsv({
      filename: `ethiopia-age-pyramid-${current.year}.csv`,
      headers,
      rows,
    });
  };

  return (
    <AppPageShell
      category="Demographics"
      title={`Ethiopia’s median age is ${current.median_age} years (${current.year})`}
      subtitle={`5-year age distribution from 1960 to 2050. ${current.youth_pct}% of Ethiopians are under 15 and ${current.working_pct}% are working age (15–64).`}
      kpis={[
        {
          label: `Total · ${current.year}`,
          value: formatValue(current.total, "compact", 1),
          sub: current.projected ? "Projected" : "Historical",
          accent: true,
        },
        {
          label: "Median age",
          value: `${current.median_age} yrs`,
          sub: `${current.youth_pct}% under 15`,
        },
        {
          label: "Fertility",
          value: current.fertility !== null ? `${current.fertility}` : "—",
          sub: "births / woman",
        },
      ]}
      controls={
        <div className="flex flex-wrap items-center gap-2">
          {[1980, 2000, 2024, 2050].map((yr) => {
            const idx = data.years.findIndex((y) => y.year === yr);
            if (idx < 0) return null;
            const active = current.year === yr;
            return (
              <button
                key={yr}
                type="button"
                onClick={() => {
                  stopPlay();
                  setYearIdx(idx);
                }}
                className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "bg-accent text-white"
                    : "bg-surface-tint text-muted hover:text-ink"
                }`}
              >
                {yr}
              </button>
            );
          })}
        </div>
      }
      actions={
        <ExportPopover
          onShare={async () => {
            try {
              await navigator.clipboard.writeText(window.location.href);
              return true;
            } catch {
              return false;
            }
          }}
          onExportPng={handleExportPng}
          onExportVideo={handleExportVideo}
          onExportCsv={handleExportCsv}
          videoSupported={videoSupported}
          videoProgress={videoProgress}
          onCancelVideo={() => videoJobRef.current?.cancel()}
        />
      }
      sourceText={data.source}
      sourceUrl={data.source_url}
      updatedAt={data.updated_at}
    >
      {/* Pyramid Canvas */}
      <div
        ref={stageRef}
        className="relative h-[400px] w-full sm:h-[460px] touch-pan-y"
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`Ethiopia population pyramid for ${current.year}`}
          onPointerDown={(e) => handlePointer(e.clientY)}
          onPointerMove={(e) => handlePointer(e.clientY)}
          onPointerLeave={() => setHoveredBand(null)}
          className="block h-full w-full"
        />
      </div>

      {/* Year Scrubber */}
      <div className="mt-3 flex items-center gap-3 rounded-[10px] bg-surface-tint px-3 py-2">
        <motion.button
          type="button"
          whileTap={TAP_SCALE}
          onClick={togglePlay}
          aria-label={playing ? "Pause pyramid replay" : "Play 1960 to 2050"}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
            playing
              ? "border-accent bg-accent text-white"
              : "border-rule-strong bg-surface text-ink hover:border-accent"
          }`}
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-px" />}
        </motion.button>

        <input
          type="range"
          min={0}
          max={data.years.length - 1}
          value={yearIdx}
          onChange={(e) => {
            stopPlay();
            setYearIdx(Number(e.target.value));
          }}
          aria-label="Select year from 1960 to 2050"
          className="flex-1"
        />

        <span className="min-w-[82px] text-right font-serif text-base font-semibold text-ink tabular-nums">
          {current.year}
          {current.projected && (
            <span className="ml-1 text-[11px] font-sans font-semibold text-accent">
              proj.
            </span>
          )}
        </span>
      </div>

      {/* "Born in ____?" Comparator */}
      <div className="mt-6 flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="birth-year-input" className="text-sm font-semibold text-ink">
            Born in year:
          </label>
          <input
            id="birth-year-input"
            type="number"
            min={1960}
            max={2024}
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            className="min-h-[40px] w-24 rounded-[10px] border border-rule bg-surface px-3 text-sm font-semibold text-ink tabular-nums focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none"
          />
        </div>

        {birthComparison && (
          <p className="text-sm text-muted tabular-nums">
            When you were born in <strong className="text-ink">{birthComparison.birthYear}</strong>,
            Ethiopia had <strong className="text-ink">{formatValue(birthComparison.birthTotal, "compact", 1)}</strong>{" "}
            people—in <strong className="text-ink">{current.year}</strong> it is{" "}
            <strong className="text-accent">{birthComparison.ratio.toFixed(1)}×</strong> larger
            {birthComparison.bandIdx !== null && birthComparison.ageInActive >= 0
              ? ` (highlighted cohort: ages ${data.age_bands[birthComparison.bandIdx]}).`
              : "."}
          </p>
        )}
      </div>
    </AppPageShell>
  );
}
