"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { FONT_SANS, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { CountriesMap, ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface AgricultureDataset {
  country: string;
  source: string;
  source_url: string;
  updated_at: string;
  crop_years: number[];
  crops: {
    id: string;
    name: string;
    slug: string;
    color: string;
    unit: string;
    values: (number | null)[];
  }[];
  yield_years: number[];
  cereal_yield_kg_ha: Record<string, (number | null)[]>;
  eth_ag_gdp_pct: (number | null)[];
  eth_ag_employment_pct: (number | null)[];
}

type AgView = "crops" | "yield";

export function AgricultureApp({
  data,
  countriesMeta,
}: {
  data: AgricultureDataset;
  countriesMeta: CountriesMap;
}) {
  const [view, setView] = useState<AgView>("crops");
  const [selectedCrops, setSelectedCrops] = useState<string[]>(
    data.crops.map((c) => c.id)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const toggleCrop = (id: string) => {
    setSelectedCrops((prev) =>
      prev.includes(id)
        ? prev.length === 1
          ? prev
          : prev.filter((x) => x !== id)
        : [...prev, id]
    );
  };

  const latestCropIdx = data.crop_years.length - 1;
  const maizeCrop = data.crops.find((c) => c.id === "maize");
  const wheatCrop = data.crops.find((c) => c.id === "wheat");
  const coffeeCrop = data.crops.find((c) => c.id === "coffee");

  const latestYieldIdx = (() => {
    for (let i = data.yield_years.length - 1; i >= 0; i -= 1) {
      if (data.cereal_yield_kg_ha.ETH?.[i] !== null) return i;
    }
    return 0;
  })();

  const renderChart = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;

      if (view === "crops") {
        const activeCrops = data.crops.filter((c) => selectedCrops.includes(c.id));
        const years = data.crop_years;
        const allVals = activeCrops.flatMap((c) =>
          c.values.filter((v): v is number => v !== null)
        );
        const scale = niceScale(0, Math.max(100, ...allVals), 5);
        const padL = isMobile ? 48 : 66;
        const padR = isMobile ? 16 : 136;
        const padT = 28;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);
        const xFor = (i: number) => padL + (i / Math.max(1, years.length - 1)) * plotW;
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
          ctx.fillText(
            t >= 1000 ? `${(t / 1000).toFixed(1)}M t` : `${Math.round(t)}k t`,
            padL - 8,
            y
          );
        }

        for (const crop of activeCrops) {
          ctx.strokeStyle = crop.color;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          let started = false;
          let lastPt: { x: number; y: number; v: number } | null = null;
          crop.values.forEach((v, i) => {
            if (v === null) return;
            const x = xFor(i);
            const y = yFor(v);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
            lastPt = { x, y, v };
          });
          ctx.stroke();

          if (lastPt) {
            const pt = lastPt as { x: number; y: number; v: number };
            ctx.fillStyle = crop.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            if (!isMobile) {
              ctx.font = `600 12px ${FONT_SANS}`;
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              const txt =
                pt.v >= 1000 ? `${(pt.v / 1000).toFixed(1)}M t` : `${Math.round(pt.v)}k t`;
              ctx.fillText(`${crop.name} ${txt}`, pt.x + 8, pt.y);
            }
          }
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#4e6a7e";
        const step = Math.max(1, Math.ceil((years.length - 1) / (isMobile ? 4 : 7)));
        for (let i = 0; i < years.length; i += step) {
          ctx.fillText(String(years[i]), xFor(i), padT + plotH + 10);
        }
        return;
      }

      // Cereal yield comparison across East Africa
      const years = data.yield_years;
      const peers = Object.keys(data.cereal_yield_kg_ha);
      const allVals = peers
        .flatMap((iso) => data.cereal_yield_kg_ha[iso] || [])
        .filter((v): v is number => v !== null);
      const scale = niceScale(0, Math.max(1000, ...allVals), 5);
      const padL = isMobile ? 48 : 66;
      const padR = isMobile ? 16 : 136;
      const padT = 28;
      const padB = 34;
      const plotW = Math.max(80, w - padL - padR);
      const plotH = Math.max(80, h - padT - padB);
      const xFor = (i: number) => padL + (i / Math.max(1, years.length - 1)) * plotW;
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
        ctx.fillText(`${Math.round(t)} kg`, padL - 8, y);
      }

      const ordered = [...peers].sort((a, b) => (a === "ETH" ? 1 : b === "ETH" ? -1 : 0));
      for (const iso of ordered) {
        const meta = countriesMeta[iso];
        const isEth = iso === "ETH";
        ctx.strokeStyle = meta?.color || "#4e6a7e";
        ctx.lineWidth = isEth ? 3.2 : 1.9;
        ctx.globalAlpha = isEth ? 1 : 0.78;
        ctx.beginPath();
        let started = false;
        let lastPt: { x: number; y: number; v: number } | null = null;
        (data.cereal_yield_kg_ha[iso] || []).forEach((v, i) => {
          if (v === null) return;
          const x = xFor(i);
          const y = yFor(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else {
            ctx.lineTo(x, y);
          }
          lastPt = { x, y, v };
        });
        ctx.stroke();
        ctx.globalAlpha = 1;

        if (lastPt) {
          const pt = lastPt as { x: number; y: number; v: number };
          ctx.fillStyle = meta?.color || "#4e6a7e";
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isEth ? 5 : 3.5, 0, Math.PI * 2);
          ctx.fill();
          if (!isMobile) {
            ctx.font = `${isEth ? "700" : "500"} 12px ${FONT_SANS}`;
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(`${meta?.name || iso} ${Math.round(pt.v)}`, pt.x + 8, pt.y);
          }
        }
      }

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#4e6a7e";
      const step = Math.max(1, Math.ceil((years.length - 1) / (isMobile ? 4 : 7)));
      for (let i = 0; i < years.length; i += step) {
        ctx.fillText(String(years[i]), xFor(i), padT + plotH + 10);
      }
    },
    [view, selectedCrops, data, countriesMeta]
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
        view === "crops"
          ? `Ethiopia major crop harvests (${data.crop_years[0]}–${data.crop_years[latestCropIdx]})`
          : "Cereal yield across East Africa (kg per hectare)",
      subtitle: "FAOSTAT crop production (via OWID) & World Bank agricultural yields",
      kickerText: `Maize: ${((maizeCrop?.values[latestCropIdx] || 0) / 1000).toFixed(1)}M tonnes`,
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-agriculture-${view}-${format}.png`,
    });
  };

  const handleExportCsv = () => {
    downloadCsv({
      filename: "ethiopia-crops-production.csv",
      headers: ["year", ...data.crops.map((c) => `${c.id}_thousand_tonnes`)],
      rows: data.crop_years.map((yr, idx) => [yr, ...data.crops.map((c) => c.values[idx])]),
    });
  };

  return (
    <AppPageShell
      category="Agriculture"
      title={`Ethiopia’s cereal yield leads East Africa at ${Math.round(data.cereal_yield_kg_ha.ETH?.[latestYieldIdx] || 0).toLocaleString("en-US")} kg/ha`}
      subtitle="Annual production of maize, wheat, barley, green coffee, and sesame (2000–2023) plus regional cereal yield comparison."
      kpis={[
        {
          label: `Maize · ${data.crop_years[latestCropIdx]}`,
          value: `${((maizeCrop?.values[latestCropIdx] || 0) / 1000).toFixed(1)}M t`,
          sub: "top grain harvest",
          accent: true,
        },
        {
          label: `Wheat · ${data.crop_years[latestCropIdx]}`,
          value: `${((wheatCrop?.values[latestCropIdx] || 0) / 1000).toFixed(1)}M t`,
          sub: "annual harvest",
        },
        {
          label: `Coffee · ${data.crop_years[latestCropIdx]}`,
          value: `${Math.round(coffeeCrop?.values[latestCropIdx] || 0).toLocaleString("en-US")}k t`,
          sub: "green beans",
        },
      ]}
      controls={
        <div role="group" aria-label="Agriculture view" className="inline-flex rounded-full bg-surface-tint p-1">
          {(
            [
              { id: "crops", label: "Major crops" },
              { id: "yield", label: "Cereal yield vs peers" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              aria-pressed={view === t.id}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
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
          aria-label="Ethiopia agriculture production and cereal yield visualization"
          className="block h-full w-full"
        />
      </div>

      {view === "crops" && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-rule pt-4" role="group" aria-label="Toggle crops">
          {data.crops.map((c) => {
            const active = selectedCrops.includes(c.id);
            const latest = c.values[latestCropIdx];
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={active}
                onClick={() => toggleCrop(c.id)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-full border px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-rule-strong bg-surface text-ink"
                    : "border-transparent bg-surface-tint text-muted hover:text-ink"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: c.color, opacity: active ? 1 : 0.35 }}
                />
                <span>{c.name}</span>
                {active && latest !== null && (
                  <span className="text-muted tabular-nums">
                    {latest >= 1000 ? `${(latest / 1000).toFixed(1)}M t` : `${Math.round(latest)}k t`}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </AppPageShell>
  );
}
