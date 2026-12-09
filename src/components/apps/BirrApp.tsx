"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { SimpleSelect } from "@/components/ui/SelectMenu";
import { FONT_SANS, FONT_SERIF, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface BirrDataset {
  currency: string;
  source: string;
  source_url: string;
  updated_at: string;
  events: { year: number; label: string; category: string }[];
  monthly_float: { month: string; rate: number; note: string }[];
  annual: {
    year: number;
    etb_per_usd: number | null;
    inflation_pct: number | null;
    cpi_index_1990_100: number | null;
  }[];
}

type BirrView = "fx" | "float" | "inflation";

export function BirrApp({ data }: { data: BirrDataset }) {
  const [view, setView] = useState<BirrView>("fx");
  const [usdInput, setUsdInput] = useState<string>("100");
  const [calcYear, setCalcYear] = useState<number>(2015);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const latestFx = useMemo(
    () => [...data.annual].reverse().find((r) => r.etb_per_usd !== null),
    [data.annual]
  );
  const latestInf = useMemo(
    () => [...data.annual].reverse().find((r) => r.inflation_pct !== null),
    [data.annual]
  );
  const latestFloat = data.monthly_float[data.monthly_float.length - 1];

  const calcResult = useMemo(() => {
    const usd = Number(usdInput) || 0;
    const rowThen = data.annual.find((r) => r.year === calcYear);
    const rateThen = rowThen?.etb_per_usd ?? 20.6;
    const rateNow = latestFloat?.rate || latestFx?.etb_per_usd || 126;
    return {
      etbThen: usd * rateThen,
      etbNow: usd * rateNow,
      rateThen,
      rateNow,
    };
  }, [usdInput, calcYear, data.annual, latestFloat, latestFx]);

  const renderChart = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;

      if (view === "float") {
        const rows = data.monthly_float;
        const vals = rows.map((r) => r.rate);
        const scale = niceScale(40, Math.max(...vals) + 10, 5);
        const padL = isMobile ? 46 : 60;
        const padR = isMobile ? 16 : 32;
        const padT = 32;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);
        const xFor = (i: number) => padL + (i / Math.max(1, rows.length - 1)) * plotW;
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
          ctx.fillText(`${t.toFixed(0)} ETB`, padL - 8, y);
        }

        // Float vertical marker at Jul 2024 (idx 1)
        const fx = xFor(1);
        ctx.save();
        ctx.strokeStyle = "rgba(20, 75, 110, 0.45)";
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(fx, padT);
        ctx.lineTo(fx, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.font = `italic 500 12px ${FONT_SERIF}`;
        ctx.fillStyle = "#144b6e";
        ctx.textAlign = "left";
        ctx.fillText("Jul 29, 2024 FX float", fx + 8, padT + 14);
        ctx.restore();

        ctx.strokeStyle = "#144b6e";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        rows.forEach((r, i) => {
          const x = xFor(i);
          const y = yFor(r.rate);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        rows.forEach((r, i) => {
          const x = xFor(i);
          const y = yFor(r.rate);
          ctx.fillStyle = "#144b6e";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.font = `700 11px ${FONT_SANS}`;
          ctx.fillStyle = "#0c2638";
          ctx.textAlign = "center";
          ctx.textBaseline = "bottom";
          ctx.fillText(r.rate.toFixed(1), x, y - 8);

          ctx.font = `500 11px ${FONT_SANS}`;
          ctx.fillStyle = "#4e6a7e";
          ctx.textBaseline = "top";
          ctx.fillText(r.month, x, padT + plotH + 10);
        });
        return;
      }

      const isInf = view === "inflation";
      const rows = data.annual.filter((r) =>
        isInf ? r.inflation_pct !== null : r.etb_per_usd !== null
      );
      const vals = rows.map((r) => (isInf ? r.inflation_pct! : r.etb_per_usd!));
      const scale = niceScale(Math.min(0, ...vals), Math.max(...vals), 5);

      const padL = isMobile ? 46 : 60;
      const padR = isMobile ? 16 : 32;
      const padT = 32;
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
        ctx.strokeStyle = Math.abs(t) < 1e-6 ? "#7a95a8" : "#e5eff6";
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();
        ctx.fillStyle = "#4e6a7e";
        ctx.fillText(isInf ? `${t.toFixed(0)}%` : `${t.toFixed(0)} ETB`, padL - 8, y);
      }

      if (!isInf) {
        for (const ev of data.events) {
          const idx = rows.findIndex((r) => r.year === ev.year);
          if (idx < 0) continue;
          const mx = xFor(idx);
          ctx.save();
          ctx.strokeStyle = "rgba(20, 75, 110, 0.35)";
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(mx, padT + 4);
          ctx.lineTo(mx, padT + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
          if (!isMobile || ev.year === 2024) {
            ctx.font = `italic 500 11px ${FONT_SERIF}`;
            ctx.fillStyle = "#144b6e";
            ctx.textAlign = idx > rows.length * 0.65 ? "right" : "left";
            ctx.textBaseline = "bottom";
            ctx.fillText(ev.label, mx + (idx > rows.length * 0.65 ? -4 : 4), padT + 14);
          }
          ctx.restore();
        }
      }

      ctx.strokeStyle = isInf ? "#d97724" : "#144b6e";
      ctx.lineWidth = 3;
      ctx.beginPath();
      rows.forEach((r, i) => {
        const v = isInf ? r.inflation_pct! : r.etb_per_usd!;
        const x = xFor(i);
        const y = yFor(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#4e6a7e";
      const step = Math.max(1, Math.ceil((rows.length - 1) / (isMobile ? 4 : 8)));
      for (let i = 0; i < rows.length; i += step) {
        ctx.fillText(String(rows[i].year), xFor(i), padT + plotH + 10);
      }
    },
    [view, data]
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
      title:
        view === "inflation"
          ? `Ethiopia annual CPI inflation (${latestInf?.year}: ${latestInf?.inflation_pct}%)`
          : view === "float"
            ? "Before & after Ethiopia’s July 2024 currency float"
            : `Ethiopian Birr per US Dollar (1990–${latestFx?.year})`,
      subtitle: "World Bank official period averages & NBE 2024 post-float indicative rates",
      kickerText: `Dec 2024: ${latestFloat?.rate} ETB/USD`,
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-birr-${view}-${format}.png`,
    });
  };

  const handleExportCsv = () => {
    downloadCsv({
      filename: "ethiopia-birr-inflation.csv",
      headers: ["year", "etb_per_usd", "inflation_pct"],
      rows: data.annual.map((r) => [r.year, r.etb_per_usd, r.inflation_pct]),
    });
  };

  return (
    <AppPageShell
      category="Macro"
      title={`Ethiopian Birr moved from 2.07 in 1990 to ${latestFloat?.rate} ETB/USD post-float`}
      subtitle="Long-run ETB/USD exchange rate (1990–2024), the July 2024 FX regime shift, and annual consumer price inflation."
      kpis={[
        {
          label: "Dec 2024 rate",
          value: `${latestFloat?.rate} ETB`,
          sub: "NBE indicative",
          accent: true,
        },
        {
          label: `WB avg · ${latestFx?.year}`,
          value: `${latestFx?.etb_per_usd} ETB`,
          sub: "annual average",
        },
        {
          label: `Inflation · ${latestInf?.year}`,
          value: `${latestInf?.inflation_pct}%`,
          sub: "annual CPI",
        },
      ]}
      controls={
        <div role="group" aria-label="Birr view" className="inline-flex rounded-full bg-surface-tint p-1">
          {(
            [
              { id: "fx", label: "ETB / USD (1990+)" },
              { id: "float", label: "2024 Float Zoom" },
              { id: "inflation", label: "CPI Inflation" },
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
          aria-label="Ethiopian Birr exchange rate and inflation chart"
          className="block h-full w-full"
        />
      </div>

      {/* Historical Birr Converter */}
      <div className="mt-6 flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="usd-calc" className="text-sm font-semibold text-ink">
            Compare USD:
          </label>
          <input
            id="usd-calc"
            type="number"
            min={1}
            value={usdInput}
            onChange={(e) => setUsdInput(e.target.value)}
            className="min-h-[40px] w-24 rounded-[10px] border border-rule bg-surface px-3 text-sm font-semibold text-ink tabular-nums focus:border-accent focus:ring-3 focus:ring-accent/15 focus:outline-none"
          />
          <span className="text-sm text-muted">in year</span>
          <div className="w-28">
            <SimpleSelect
              value={calcYear}
              options={[1995, 2000, 2005, 2010, 2015, 2020, 2023].map((y) => ({
                value: y,
                label: String(y),
              }))}
              onChange={(y) => setCalcYear(y)}
            />
          </div>
        </div>

        <p className="text-sm text-muted tabular-nums">
          <strong className="text-ink">${Number(usdInput || 0).toLocaleString("en-US")}</strong> was{" "}
          <strong className="text-ink">{Math.round(calcResult.etbThen).toLocaleString("en-US")} ETB</strong> in{" "}
          {calcYear} ({calcResult.rateThen} ETB/$) vs{" "}
          <strong className="text-accent">{Math.round(calcResult.etbNow).toLocaleString("en-US")} ETB</strong> at{" "}
          {calcResult.rateNow} ETB/$.
        </p>
      </div>
    </AppPageShell>
  );
}
