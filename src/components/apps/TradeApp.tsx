"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { FONT_SANS, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface TradeDataset {
  country: string;
  comtrade_year: number;
  source: string;
  source_url: string;
  updated_at: string;
  annual: {
    year: number;
    merch_exports_m: number | null;
    merch_imports_m: number | null;
    gs_exports_m: number | null;
    gs_imports_m: number | null;
    merch_balance_m: number | null;
  }[];
  top_exports: { code: string; name: string; value_m: number; share_pct: number }[];
  export_partners: { partner_code: number; name: string; value_m: number; share_pct: number }[];
  import_partners: { partner_code: number; name: string; value_m: number; share_pct: number }[];
}

type TradeView = "exports" | "partners" | "balance";

export function TradeApp({ data }: { data: TradeDataset }) {
  const [view, setView] = useState<TradeView>("exports");
  const [partnerFlow, setPartnerFlow] = useState<"export" | "import">("export");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const latestAnnual = [...data.annual]
    .reverse()
    .find((a) => a.merch_exports_m !== null && a.merch_imports_m !== null);

  const topCommodity = data.top_exports[0];

  const renderChart = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const isMobile = w < 520;

      if (view === "exports" || view === "partners") {
        const items =
          view === "exports"
            ? data.top_exports.slice(0, 10).map((x) => ({
                label: x.name,
                val: x.value_m,
                share: x.share_pct,
              }))
            : (partnerFlow === "export" ? data.export_partners : data.import_partners)
                .slice(0, 10)
                .map((x) => ({
                  label: x.name,
                  val: x.value_m,
                  share: x.share_pct,
                }));

        const maxVal = Math.max(100, ...items.map((i) => i.val));
        const padL = isMobile ? 140 : 250;
        const padR = isMobile ? 64 : 110;
        const padT = 18;
        const padB = 18;
        const plotW = Math.max(60, w - padL - padR);
        const rowStep = (h - padT - padB) / Math.max(1, items.length);

        items.forEach((item, idx) => {
          const y = padT + rowStep * idx + rowStep * 0.5;
          const bw = Math.max(4, (item.val / maxVal) * plotW);

          ctx.font = `${idx < 3 ? "700" : "500"} ${isMobile ? 11.5 : 12.5}px ${FONT_SANS}`;
          ctx.fillStyle = idx === 0 ? "#144b6e" : "#0c2638";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          const truncated =
            item.label.length > (isMobile ? 19 : 34)
              ? `${item.label.slice(0, isMobile ? 18 : 33)}…`
              : item.label;
          ctx.fillText(truncated, 6, y);

          ctx.fillStyle = "#e5eff6";
          ctx.beginPath();
          ctx.roundRect(padL, y - 9, plotW, 18, 5);
          ctx.fill();

          ctx.fillStyle =
            view === "partners" && partnerFlow === "import"
              ? idx === 0
                ? "#d97724"
                : "#e69a53"
              : idx === 0
                ? "#144b6e"
                : "#2d7fb8";
          ctx.beginPath();
          ctx.roundRect(padL, y - 9, bw, 18, 5);
          ctx.fill();

          ctx.font = `600 ${isMobile ? 11 : 12}px ${FONT_SANS}`;
          ctx.fillStyle = "#0c2638";
          const valLbl =
            item.val >= 1000
              ? `$${(item.val / 1000).toFixed(2)}B (${item.share}%)`
              : `$${Math.round(item.val)}M (${item.share}%)`;
          ctx.fillText(isMobile ? `${item.share}%` : valLbl, padL + bw + 8, y);
        });
        return;
      }

      // Annual balance chart (2000-2024)
      const rows = data.annual.filter(
        (r) => r.merch_exports_m !== null && r.merch_imports_m !== null
      );
      const maxVal = Math.max(
        1000,
        ...rows.flatMap((r) => [r.merch_exports_m!, r.merch_imports_m!])
      );
      const scale = niceScale(0, maxVal, 5);

      const padL = isMobile ? 46 : 62;
      const padR = isMobile ? 16 : 96;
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
        ctx.fillText(`$${(t / 1000).toFixed(0)}B`, padL - 8, y);
      }

      // Shaded trade deficit gap between imports & exports
      ctx.save();
      ctx.fillStyle = "rgba(217, 119, 36, 0.12)";
      ctx.beginPath();
      rows.forEach((r, i) => {
        const x = xFor(i);
        const y = yFor(r.merch_imports_m!);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      for (let i = rows.length - 1; i >= 0; i -= 1) {
        ctx.lineTo(xFor(i), yFor(rows[i].merch_exports_m!));
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const drawLine = (key: "merch_imports_m" | "merch_exports_m", color: string, label: string) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        rows.forEach((r, i) => {
          const x = xFor(i);
          const y = yFor(r[key]!);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        const last = rows[rows.length - 1];
        const lx = xFor(rows.length - 1);
        const ly = yFor(last[key]!);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
        ctx.fill();

        if (!isMobile) {
          ctx.font = `700 12px ${FONT_SANS}`;
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(`${label} $${(last[key]! / 1000).toFixed(1)}B`, lx + 8, ly);
        }
      };

      drawLine("merch_imports_m", "#d97724", "Imports");
      drawLine("merch_exports_m", "#144b6e", "Exports");

      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "#4e6a7e";
      const step = Math.max(1, Math.ceil((rows.length - 1) / (isMobile ? 4 : 7)));
      for (let i = 0; i < rows.length; i += step) {
        ctx.fillText(String(rows[i].year), xFor(i), padT + plotH + 10);
      }
    },
    [view, partnerFlow, data]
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
        view === "exports"
          ? `Ethiopia’s top export categories (${data.comtrade_year})`
          : view === "partners"
            ? `Who Ethiopia ${partnerFlow === "export" ? "sells to" : "buys from"} (${data.comtrade_year})`
            : "Ethiopia merchandise exports vs. imports (2000–2024)",
      subtitle: "UN Comtrade commodity/partner flows & World Bank merchandise trade",
      kickerText: topCommodity ? `#1 Export: ${topCommodity.name} (${topCommodity.share_pct}%)` : "",
      sourceText: `Source: ${data.source}`,
      filename: `ethiopia-trade-${view}-${format}.png`,
    });
  };

  const handleExportCsv = () => {
    if (view === "exports") {
      downloadCsv({
        filename: `ethiopia-top-exports-${data.comtrade_year}.csv`,
        headers: ["hs2_code", "commodity", "value_usd_millions", "share_pct"],
        rows: data.top_exports.map((r) => [r.code, r.name, r.value_m, r.share_pct]),
      });
    } else if (view === "partners") {
      const list = partnerFlow === "export" ? data.export_partners : data.import_partners;
      downloadCsv({
        filename: `ethiopia-${partnerFlow}-partners-${data.comtrade_year}.csv`,
        headers: ["partner_code", "country", "value_usd_millions", "share_pct"],
        rows: list.map((r) => [r.partner_code, r.name, r.value_m, r.share_pct]),
      });
    } else {
      downloadCsv({
        filename: "ethiopia-trade-balance.csv",
        headers: ["year", "merch_exports_usd_m", "merch_imports_usd_m", "merch_balance_usd_m"],
        rows: data.annual.map((r) => [r.year, r.merch_exports_m, r.merch_imports_m, r.merch_balance_m]),
      });
    }
  };

  return (
    <AppPageShell
      category="Economy"
      title={`Ethiopia’s #1 merchandise export is ${topCommodity?.name} (${topCommodity?.share_pct}%)`}
      subtitle={`UN Comtrade (${data.comtrade_year}) commodity and partner breakdown alongside World Bank annual merchandise trade.`}
      kpis={[
        {
          label: `Merch. exports · ${latestAnnual?.year}`,
          value: latestAnnual?.merch_exports_m
            ? `$${(latestAnnual.merch_exports_m / 1000).toFixed(2)}B`
            : "—",
          sub: "annual goods",
          accent: true,
        },
        {
          label: `Merch. imports · ${latestAnnual?.year}`,
          value: latestAnnual?.merch_imports_m
            ? `$${(latestAnnual.merch_imports_m / 1000).toFixed(2)}B`
            : "—",
          sub: "annual goods",
        },
        {
          label: "Top export share",
          value: topCommodity ? `${topCommodity.share_pct}%` : "—",
          sub: topCommodity?.name || "",
        },
      ]}
      controls={
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Trade view" className="inline-flex rounded-full bg-surface-tint p-1">
            {(
              [
                { id: "exports", label: "Top exports" },
                { id: "partners", label: "Trade partners" },
                { id: "balance", label: "Exports vs imports" },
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

          {view === "partners" && (
            <div role="group" aria-label="Partner flow" className="inline-flex rounded-full border border-rule bg-surface p-0.5">
              {(["export", "import"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setPartnerFlow(f)}
                  aria-pressed={partnerFlow === f}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    partnerFlow === f ? "bg-accent text-white" : "text-muted hover:text-ink"
                  }`}
                >
                  {f === "export" ? "Sell to" : "Buy from"}
                </button>
              ))}
            </div>
          )}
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
      <div ref={stageRef} className="relative h-[380px] w-full sm:h-[440px]">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Ethiopia trade and exports visualization"
          className="block h-full w-full"
        />
      </div>
    </AppPageShell>
  );
}
