"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { SimpleSelect } from "@/components/ui/SelectMenu";
import { FONT_SANS, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface ClimateCityData {
  id: string;
  name: string;
  amharic: string;
  lat: number;
  lon: number;
  elev_m: number;
  normal_rain_mm: number[];
  normal_temp_c: (number | null)[];
  annual: {
    year: number;
    total_rain_mm: number;
    kiremt_rain_mm: number;
    mean_temp_c: number | null;
  }[];
  monthly_rain_by_year: Record<string, number[]>;
  monthly_temp_by_year: Record<string, (number | null)[]>;
}

export interface ClimateDataset {
  source: string;
  source_url: string;
  updated_at: string;
  years: number[];
  months: string[];
  cities: ClimateCityData[];
}

type ClimateView = "monthly" | "warming" | "cities";

export function ClimateApp({ data }: { data: ClimateDataset }) {
  const [cityId, setCityId] = useState(data.cities[0]?.id || "addis-ababa");
  const [selectedYear, setSelectedYear] = useState(
    data.years[data.years.length - 1] || 2024
  );
  const [view, setView] = useState<ClimateView>("monthly");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const city = useMemo(
    () => data.cities.find((c) => c.id === cityId) || data.cities[0],
    [data.cities, cityId]
  );

  const yearRow = useMemo(
    () => city.annual.find((a) => a.year === selectedYear) || city.annual[city.annual.length - 1],
    [city, selectedYear]
  );

  const normalTotalRain = useMemo(
    () => Math.round(city.normal_rain_mm.reduce((s, v) => s + v, 0)),
    [city]
  );

  const renderChart = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;

      if (view === "monthly") {
        const yrRain = city.monthly_rain_by_year[String(selectedYear)] || city.normal_rain_mm;
        const normRain = city.normal_rain_mm;
        const maxVal = Math.max(120, ...yrRain, ...normRain);
        const scale = niceScale(0, maxVal, 5);

        const padL = isMobile ? 42 : 56;
        const padR = isMobile ? 16 : 24;
        const padT = 36;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);
        const slotW = plotW / 12;
        const yFor = (v: number) =>
          padT + plotH - ((v - scale.min) / (scale.max - scale.min || 1)) * plotH;

        // Subtle Kiremt (Jun-Sep, indices 5..8) shading
        ctx.fillStyle = "rgba(223, 242, 254, 0.5)";
        ctx.fillRect(padL + 5 * slotW, padT, 4 * slotW, plotH);
        ctx.fillStyle = "#144b6e";
        ctx.font = `600 10.5px ${FONT_SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillText("Kiremt rains", padL + 7 * slotW, padT + 6);

        // Y grid
        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (const t of scale.ticks) {
          const y = yFor(t);
          ctx.strokeStyle = "#e5eff6";
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.fillStyle = "#4e6a7e";
          ctx.fillText(`${Math.round(t)} mm`, padL - 8, y);
        }

        // Bars for selected year
        yrRain.forEach((v, idx) => {
          const bx = padL + idx * slotW + slotW * 0.18;
          const bw = slotW * 0.64;
          const by = yFor(v);
          ctx.fillStyle = "#144b6e";
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, padT + plotH - by, [4, 4, 0, 0]);
          ctx.fill();
        });

        // 25-year normal dashed line
        ctx.save();
        ctx.strokeStyle = "#d97724";
        ctx.lineWidth = 2.4;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        normRain.forEach((v, idx) => {
          const x = padL + idx * slotW + slotW / 2;
          const y = yFor(v);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();

        // X months
        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#4e6a7e";
        data.months.forEach((m, idx) => {
          ctx.fillText(
            isMobile ? m[0] : m,
            padL + idx * slotW + slotW / 2,
            padT + plotH + 10
          );
        });

        // Legend top-left
        ctx.font = `600 11px ${FONT_SANS}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#144b6e";
        ctx.fillRect(padL, 10, 10, 10);
        ctx.fillStyle = "#0c2638";
        ctx.fillText(`${selectedYear} rainfall`, padL + 15, 15);

        ctx.strokeStyle = "#d97724";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 2]);
        ctx.beginPath();
        ctx.moveTo(padL + 118, 15);
        ctx.lineTo(padL + 138, 15);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillText("25-yr normal", padL + 144, 15);
        return;
      }

      if (view === "warming") {
        const rows = city.annual.filter((a) => a.mean_temp_c !== null);
        const vals = rows.map((r) => r.mean_temp_c as number);
        const scale = niceScale(Math.min(...vals) - 0.6, Math.max(...vals) + 0.6, 5);

        const padL = isMobile ? 42 : 56;
        const padR = isMobile ? 16 : 32;
        const padT = 28;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);
        const xFor = (i: number) =>
          rows.length <= 1 ? padL + plotW / 2 : padL + (i / (rows.length - 1)) * plotW;
        const yFor = (v: number) =>
          padT + plotH - ((v - scale.min) / (scale.max - scale.min || 1)) * plotH;

        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (const t of scale.ticks) {
          const y = yFor(t);
          ctx.strokeStyle = "#e5eff6";
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.fillStyle = "#4e6a7e";
          ctx.fillText(`${t.toFixed(1)}°C`, padL - 8, y);
        }

        // Mean reference line
        const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
        ctx.save();
        ctx.strokeStyle = "#7a95a8";
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(padL, yFor(avg));
        ctx.lineTo(padL + plotW, yFor(avg));
        ctx.stroke();
        ctx.restore();

        // Line + points
        ctx.strokeStyle = "#144b6e";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        rows.forEach((r, i) => {
          const x = xFor(i);
          const y = yFor(r.mean_temp_c as number);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        rows.forEach((r, i) => {
          const x = xFor(i);
          const y = yFor(r.mean_temp_c as number);
          const isSel = r.year === selectedYear;
          ctx.fillStyle = isSel ? "#d97724" : "#144b6e";
          ctx.beginPath();
          ctx.arc(x, y, isSel ? 6 : 3.5, 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#4e6a7e";
        const step = Math.max(1, Math.ceil((rows.length - 1) / (isMobile ? 4 : 7)));
        for (let i = 0; i < rows.length; i += step) {
          ctx.fillText(String(rows[i].year), xFor(i), padT + plotH + 10);
        }
        return;
      }

      // Cities annual rainfall comparison
      const cityRows = data.cities
        .map((c) => {
          const rec = c.annual.find((a) => a.year === selectedYear);
          return {
            id: c.id,
            name: c.name,
            rain: rec?.total_rain_mm || 0,
            temp: rec?.mean_temp_c ?? null,
          };
        })
        .sort((a, b) => b.rain - a.rain);

      const padL = isMobile ? 84 : 124;
      const padR = 76;
      const padT = 24;
      const padB = 24;
      const plotW = Math.max(80, w - padL - padR);
      const maxRain = Math.max(1500, ...cityRows.map((r) => r.rain));
      const rowStep = (h - padT - padB) / Math.max(1, cityRows.length);

      cityRows.forEach((row, idx) => {
        const y = padT + rowStep * idx + rowStep * 0.5;
        const bw = (row.rain / maxRain) * plotW;
        const isActive = row.id === city.id;

        ctx.font = `${isActive ? "700" : "500"} 13px ${FONT_SANS}`;
        ctx.fillStyle = isActive ? "#144b6e" : "#0c2638";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(row.name, 8, y);

        ctx.fillStyle = "#e5eff6";
        ctx.beginPath();
        ctx.roundRect(padL, y - 10, plotW, 20, 6);
        ctx.fill();

        ctx.fillStyle = isActive ? "#144b6e" : "#2d7fb8";
        ctx.beginPath();
        ctx.roundRect(padL, y - 10, bw, 20, 6);
        ctx.fill();

        ctx.font = `700 12px ${FONT_SANS}`;
        ctx.fillStyle = isActive ? "#144b6e" : "#0c2638";
        ctx.fillText(`${Math.round(row.rain)} mm`, padL + bw + 10, y);
      });
    },
    [view, city, selectedYear, data]
  );

  useEffect(() => {
    if (canvasRef.current && stageRef.current) {
      renderChart(canvasRef.current, stageRef.current);
    }
  }, [renderChart]);

  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        if (canvasRef.current && stageRef.current) {
          renderChart(canvasRef.current, stageRef.current);
        }
      }, 100);
    };
    window.addEventListener("resize", onResize);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, [renderChart]);

  const handleExportPng = async (format: ExportFormat) => {
    const offscreen = document.createElement("canvas");
    renderChart(offscreen, null, {
      w: format === "portrait-4-5" ? 1080 : 1180,
      h: format === "portrait-4-5" ? 720 : 700,
      dpr: 1.5,
    });
    await downloadBrandedPng({
      chartCanvas: offscreen,
      format,
      title: `${city.name} rainfall & climate (${selectedYear})`,
      subtitle: `${Math.round(yearRow.total_rain_mm)} mm total rain · ${yearRow.mean_temp_c ?? "—"}°C mean temperature`,
      kickerText: `Kiremt: ${Math.round(yearRow.kiremt_rain_mm)} mm`,
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-climate-${city.id}-${selectedYear}-${format}.png`,
    });
  };

  const handleExportCsv = () => {
    downloadCsv({
      filename: `ethiopia-climate-${city.id}.csv`,
      headers: ["year", "total_rain_mm", "kiremt_rain_mm", "mean_temp_c"],
      rows: city.annual.map((r) => [r.year, r.total_rain_mm, r.kiremt_rain_mm, r.mean_temp_c]),
    });
  };

  return (
    <AppPageShell
      category="Climate"
      title={`${city.name} received ${Math.round(yearRow.total_rain_mm).toLocaleString("en-US")} mm of rain in ${selectedYear}`}
      subtitle={`25-year Open-Meteo archive (2000–2024) at ${city.elev_m.toLocaleString("en-US")}m elevation. 25-year annual average: ${normalTotalRain.toLocaleString("en-US")} mm.`}
      kpis={[
        {
          label: `Total rain · ${selectedYear}`,
          value: `${Math.round(yearRow.total_rain_mm)} mm`,
          sub: `Normal: ${normalTotalRain} mm`,
          accent: true,
        },
        {
          label: "Kiremt (Jun–Sep)",
          value: `${Math.round(yearRow.kiremt_rain_mm)} mm`,
          sub: `${Math.round((yearRow.kiremt_rain_mm / Math.max(1, yearRow.total_rain_mm)) * 100)}% of year`,
        },
        {
          label: "Mean temp",
          value: yearRow.mean_temp_c !== null ? `${yearRow.mean_temp_c.toFixed(1)}°C` : "—",
          sub: `${city.name}`,
        },
      ]}
      controls={
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-44">
            <SimpleSelect
              value={cityId}
              options={data.cities.map((c) => ({ value: c.id, label: c.name }))}
              onChange={(v) => setCityId(v)}
            />
          </div>
          <div className="w-28">
            <SimpleSelect
              value={selectedYear}
              options={[...data.years].reverse().map((y) => ({ value: y, label: String(y) }))}
              onChange={(v) => setSelectedYear(v)}
            />
          </div>
          <div role="group" aria-label="Climate view" className="inline-flex rounded-full bg-surface-tint p-1">
            {(
              [
                { id: "monthly", label: "Monthly vs normal" },
                { id: "warming", label: "Annual temp" },
                { id: "cities", label: "6-city rain" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setView(t.id)}
                aria-pressed={view === t.id}
                className={`min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  view === t.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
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
          onExportVideo={() => {}}
          onExportCsv={handleExportCsv}
          videoSupported={false}
          videoProgress={null}
          onCancelVideo={() => {}}
        />
      }
      sourceText={data.source}
      sourceUrl={data.source_url}
      updatedAt={data.updated_at}
    >
      <div ref={stageRef} className="relative h-[320px] w-full sm:h-[420px]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={`${city.name} climate visualization`}
          className="block h-full w-full"
        />
      </div>
    </AppPageShell>
  );
}
