"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { FONT_SANS, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { CountriesMap, ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface EnergyDataset {
  country: string;
  source: string;
  source_url: string;
  updated_at: string;
  power_mix: {
    year: number;
    total_twh: number | null;
    hydro_twh: number;
    wind_twh: number;
    solar_twh: number;
    fossil_twh: number;
    other_renew_twh: number;
    renewables_share_pct: number | null;
    per_capita_kwh: number | null;
  }[];
  access: {
    year: number;
    total: number | null;
    urban: number | null;
    rural: number | null;
  }[];
  peer_comparison: {
    iso3: string;
    year: number;
    renewables_share_pct: number | null;
    total_twh: number | null;
    per_capita_kwh: number | null;
  }[];
}

type EnergyView = "mix" | "access" | "peers";

export function EnergyApp({
  data,
  countriesMeta,
}: {
  data: EnergyDataset;
  countriesMeta: CountriesMap;
}) {
  const [view, setView] = useState<EnergyView>("mix");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const latestMix = data.power_mix[data.power_mix.length - 1];
  const latestAcc = data.access[data.access.length - 1];

  const renderChart = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;

      if (view === "mix") {
        const rows = data.power_mix;
        const padL = isMobile ? 42 : 56;
        const padR = isMobile ? 16 : 24;
        const padT = 36;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);

        const totals = rows.map(
          (r) => r.hydro_twh + r.wind_twh + r.solar_twh + r.fossil_twh + r.other_renew_twh
        );
        const scale = niceScale(0, Math.max(10, ...totals), 5);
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
          ctx.fillText(`${t.toFixed(0)} TWh`, padL - 8, y);
        }

        const layers = [
          { key: "hydro_twh" as const, label: "Hydropower", color: "#144b6e" },
          { key: "wind_twh" as const, label: "Wind", color: "#2d7fb8" },
          { key: "solar_twh" as const, label: "Solar & other", color: "#1f8a70" },
          { key: "fossil_twh" as const, label: "Fossil", color: "#d97724" },
        ];

        const cumBase = new Array(rows.length).fill(0);
        for (const layer of layers) {
          const nextCum = rows.map((r, i) => {
            const extra =
              layer.key === "solar_twh" ? r.solar_twh + r.other_renew_twh : r[layer.key];
            return cumBase[i] + extra;
          });

          ctx.save();
          ctx.fillStyle = layer.color;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.moveTo(xFor(0), yFor(cumBase[0]));
          rows.forEach((_, i) => ctx.lineTo(xFor(i), yFor(nextCum[i])));
          for (let i = rows.length - 1; i >= 0; i -= 1) {
            ctx.lineTo(xFor(i), yFor(cumBase[i]));
          }
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          for (let i = 0; i < rows.length; i += 1) cumBase[i] = nextCum[i];
        }

        // Legend top-left
        let lx = padL;
        ctx.font = `600 11px ${FONT_SANS}`;
        ctx.textBaseline = "middle";
        ctx.textAlign = "left";
        for (const l of layers) {
          ctx.fillStyle = l.color;
          ctx.fillRect(lx, 10, 10, 10);
          ctx.fillStyle = "#0c2638";
          ctx.fillText(l.label, lx + 14, 15);
          lx += ctx.measureText(l.label).width + 26;
        }

        // X ticks
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#4e6a7e";
        const step = Math.max(1, Math.ceil((rows.length - 1) / (isMobile ? 4 : 7)));
        for (let i = 0; i < rows.length; i += step) {
          ctx.fillText(String(rows[i].year), xFor(i), padT + plotH + 10);
        }

        if (hoverIdx !== null && rows[hoverIdx]) {
          const r = rows[hoverIdx];
          const cx = xFor(hoverIdx);
          ctx.strokeStyle = "rgba(12, 38, 56, 0.35)";
          ctx.beginPath();
          ctx.moveTo(cx, padT);
          ctx.lineTo(cx, padT + plotH);
          ctx.stroke();

          const lbl = `${r.year} · Total ${r.total_twh?.toFixed(1) ?? "—"} TWh (${r.renewables_share_pct?.toFixed(0) ?? "—"}% renewable)`;
          ctx.font = `600 11.5px ${FONT_SANS}`;
          const tw = ctx.measureText(lbl).width + 20;
          const px = Math.min(padL + plotW - tw, Math.max(padL, cx - tw / 2));
          ctx.fillStyle = "#0c2638";
          ctx.beginPath();
          ctx.roundRect(px, 28, tw, 24, 12);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(lbl, px + tw / 2, 40);
        }
        return;
      }

      if (view === "access") {
        const rows = data.access;
        const padL = isMobile ? 42 : 56;
        const padR = isMobile ? 16 : 96;
        const padT = 32;
        const padB = 34;
        const plotW = Math.max(80, w - padL - padR);
        const plotH = Math.max(80, h - padT - padB);

        const xFor = (i: number) =>
          rows.length <= 1 ? padL + plotW / 2 : padL + (i / (rows.length - 1)) * plotW;
        const yFor = (v: number) => padT + plotH - (v / 100) * plotH;

        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        for (const t of [0, 25, 50, 75, 100]) {
          const y = yFor(t);
          ctx.strokeStyle = "#e5eff6";
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + plotW, y);
          ctx.stroke();
          ctx.fillStyle = "#4e6a7e";
          ctx.fillText(`${t}%`, padL - 8, y);
        }

        const series = [
          { key: "urban" as const, label: "Urban", color: "#1f8a70" },
          { key: "total" as const, label: "National", color: "#144b6e" },
          { key: "rural" as const, label: "Rural", color: "#d97724" },
        ];

        for (const s of series) {
          ctx.save();
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.key === "total" ? 3.2 : 2.2;
          ctx.beginPath();
          let started = false;
          let lastPt: { x: number; y: number; v: number } | null = null;
          rows.forEach((r, i) => {
            const v = r[s.key];
            if (v === null || v === undefined) return;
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
          ctx.restore();

          if (lastPt) {
            const pt = lastPt as { x: number; y: number; v: number };
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
            if (!isMobile) {
              ctx.font = `600 12px ${FONT_SANS}`;
              ctx.textAlign = "left";
              ctx.textBaseline = "middle";
              ctx.fillText(`${s.label} ${pt.v.toFixed(0)}%`, pt.x + 8, pt.y);
            }
          }
        }

        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#4e6a7e";
        const step = Math.max(1, Math.ceil((rows.length - 1) / (isMobile ? 4 : 7)));
        for (let i = 0; i < rows.length; i += step) {
          ctx.fillText(String(rows[i].year), xFor(i), padT + plotH + 10);
        }
        return;
      }

      // Peers renewable share horizontal bars
      const peers = [...data.peer_comparison].sort(
        (a, b) => (b.renewables_share_pct || 0) - (a.renewables_share_pct || 0)
      );
      const padL = isMobile ? 76 : 112;
      const padR = 72;
      const padT = 24;
      const padB = 24;
      const plotW = Math.max(80, w - padL - padR);
      const rowStep = (h - padT - padB) / Math.max(1, peers.length);

      peers.forEach((p, idx) => {
        const y = padT + rowStep * idx + rowStep * 0.5;
        const val = p.renewables_share_pct || 0;
        const bw = (val / 100) * plotW;
        const meta = countriesMeta[p.iso3];
        const isEth = p.iso3 === "ETH";

        ctx.font = `${isEth ? "700" : "500"} 13px ${FONT_SANS}`;
        ctx.fillStyle = isEth ? "#144b6e" : "#0c2638";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(meta?.name || p.iso3, 8, y);

        ctx.fillStyle = "#e5eff6";
        ctx.beginPath();
        ctx.roundRect(padL, y - 10, plotW, 20, 6);
        ctx.fill();

        ctx.fillStyle = meta?.color || "#144b6e";
        ctx.beginPath();
        ctx.roundRect(padL, y - 10, bw, 20, 6);
        ctx.fill();

        ctx.font = `700 12px ${FONT_SANS}`;
        ctx.fillStyle = isEth ? "#144b6e" : "#0c2638";
        ctx.fillText(`${val.toFixed(1)}%`, padL + bw + 10, y);
      });
    },
    [view, data, countriesMeta, hoverIdx]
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
        view === "mix"
          ? `Ethiopia generated ${latestMix?.total_twh?.toFixed(1)} TWh in ${latestMix?.year}`
          : view === "access"
            ? `Urban (${latestAcc?.urban?.toFixed(0)}%) vs. rural (${latestAcc?.rural?.toFixed(0)}%) electricity access`
            : `Ethiopia’s grid is ${latestMix?.renewables_share_pct?.toFixed(0)}% renewable`,
      subtitle: "Electricity generation & household access · Our World in Data & World Bank",
      kickerText: `${latestMix?.renewables_share_pct?.toFixed(0)}% renewable`,
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-energy-${view}-${format}.png`,
    });
  };

  const handleExportCsv = () => {
    downloadCsv({
      filename: "ethiopia-energy.csv",
      headers: ["year", "total_twh", "hydro_twh", "wind_twh", "solar_twh", "fossil_twh", "renewables_share_pct"],
      rows: data.power_mix.map((r) => [
        r.year,
        r.total_twh,
        r.hydro_twh,
        r.wind_twh,
        r.solar_twh,
        r.fossil_twh,
        r.renewables_share_pct,
      ]),
    });
  };

  return (
    <AppPageShell
      category="Infrastructure"
      title={`Ethiopia’s power grid is ${latestMix?.renewables_share_pct?.toFixed(1)}% renewable (${latestMix?.year})`}
      subtitle="Electricity generation by source (TWh), urban vs. rural household access, and East Africa renewable share."
      kpis={[
        {
          label: `Generation · ${latestMix?.year}`,
          value: `${latestMix?.total_twh?.toFixed(1) ?? "—"} TWh`,
          sub: `${latestMix?.hydro_twh?.toFixed(1) ?? "—"} TWh hydro`,
          accent: true,
        },
        {
          label: `Urban access · ${latestAcc?.year}`,
          value: `${latestAcc?.urban?.toFixed(0) ?? "—"}%`,
          sub: `Rural: ${latestAcc?.rural?.toFixed(0) ?? "—"}%`,
        },
        {
          label: "Per capita",
          value: `${Math.round(latestMix?.per_capita_kwh || 0)} kWh`,
          sub: "annual supply",
        },
      ]}
      controls={
        <div role="group" aria-label="Energy view" className="inline-flex rounded-full bg-surface-tint p-1">
          {(
            [
              { id: "mix", label: "Power mix" },
              { id: "access", label: "Urban vs rural" },
              { id: "peers", label: "East Africa renewables" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setView(t.id);
                setHoverIdx(null);
              }}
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
      <div
        ref={stageRef}
        className="relative h-[320px] w-full sm:h-[420px] touch-pan-y"
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Ethiopia energy and electricity chart"
          onPointerMove={(e) => {
            if (view !== "mix" || !canvasRef.current) return;
            const rect = canvasRef.current.getBoundingClientRect();
            const isMobile = rect.width < 520;
            const padL = isMobile ? 42 : 56;
            const padR = isMobile ? 16 : 24;
            const t = Math.max(0, Math.min(1, (e.clientX - rect.left - padL) / (rect.width - padL - padR)));
            setHoverIdx(Math.round(t * (data.power_mix.length - 1)));
          }}
          onPointerLeave={() => setHoverIdx(null)}
          className="block h-full w-full"
        />
      </div>
    </AppPageShell>
  );
}
