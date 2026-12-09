"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { downloadCsv } from "@/lib/export";
import { formatDelta, formatValue } from "@/lib/format";
import type { Polarity, ValueFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface HealthEdIndicator {
  code: string;
  title: string;
  unit: string;
  format: ValueFormat;
  decimals: number;
  group: "Health" | "Education";
  polarity: Polarity;
  years: number[];
  eth: (number | null)[];
  peer_avg: (number | null)[];
  earliest_eth: { year: number; value: number } | null;
  latest_eth: { year: number; value: number } | null;
  sparse: boolean;
}

export interface HealthEdDataset {
  source: string;
  source_url: string;
  updated_at: string;
  peers_included: string[];
  indicators: HealthEdIndicator[];
}

function SmallMultipleChart({ ind }: { ind: HealthEdIndicator }) {
  const w = 320;
  const h = 115;
  const padL = 8;
  const padR = 8;
  const padT = 10;
  const padB = 22;

  const allVals = [...ind.eth, ...ind.peer_avg].filter(
    (v): v is number => v !== null && v !== undefined
  );
  if (allVals.length === 0) return null;

  let minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  if (ind.format === "percent" && minV > 0 && minV < 25) minV = 0;
  const span = maxV - minV || 1;

  const xFor = (i: number) =>
    padL + (i / Math.max(1, ind.years.length - 1)) * (w - padL - padR);
  const yFor = (v: number) =>
    h - padB - ((v - minV) / span) * (h - padT - padB);

  const buildPath = (arr: (number | null)[]) => {
    const segs: string[] = [];
    let open = false;
    arr.forEach((v, i) => {
      if (v === null) {
        open = false;
        return;
      }
      const cmd = open ? "L" : "M";
      segs.push(`${cmd}${xFor(i).toFixed(1)},${yFor(v).toFixed(1)}`);
      open = true;
    });
    return segs.join(" ");
  };

  const ethPts = ind.eth
    .map((v, i) => (v !== null ? { x: xFor(i), y: yFor(v), yr: ind.years[i], v } : null))
    .filter((x): x is { x: number; y: number; yr: number; v: number } => x !== null);
  const lastEth = ethPts[ethPts.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="block h-auto w-full" aria-hidden="true">
      <line
        x1={padL}
        y1={h - padB}
        x2={w - padR}
        y2={h - padB}
        stroke="#e5eff6"
        strokeWidth="1"
      />
      <path
        d={buildPath(ind.peer_avg)}
        fill="none"
        stroke="#94b3c8"
        strokeWidth="1.6"
        strokeDasharray="4 3"
      />
      <path
        d={buildPath(ind.eth)}
        fill="none"
        stroke="#144b6e"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {ind.sparse &&
        ethPts.map((p) => (
          <circle key={p.yr} cx={p.x} cy={p.y} r="3" fill="#144b6e" />
        ))}
      {lastEth && (
        <circle
          cx={lastEth.x}
          cy={lastEth.y}
          r="4"
          fill="#144b6e"
          stroke="#ffffff"
          strokeWidth="1.5"
        />
      )}
      <text x={padL} y={h - 5} fontSize="10" fill="#7a95a8">
        {ind.years[0]}
      </text>
      <text x={w - padR} y={h - 5} textAnchor="end" fontSize="10" fill="#7a95a8">
        {ind.years[ind.years.length - 1]}
      </text>
    </svg>
  );
}

export function HealthEducationApp({ data }: { data: HealthEdDataset }) {
  const [group, setGroup] = useState<"All" | "Health" | "Education">("All");

  const filtered = useMemo(
    () =>
      group === "All"
        ? data.indicators
        : data.indicators.filter((i) => i.group === group),
    [data.indicators, group]
  );

  const u5 = data.indicators.find((i) => i.code === "SH.DYN.MORT");
  const life = data.indicators.find((i) => i.code === "SP.DYN.LE00.IN");
  const prim = data.indicators.find((i) => i.code === "SE.PRM.ENRR");

  const handleCsv = () => {
    const headers = ["indicator_code", "indicator_title", "year", "ethiopia", "east_africa_avg"];
    const rows: (string | number | null)[][] = [];
    for (const ind of filtered) {
      ind.years.forEach((yr, idx) => {
        if (ind.eth[idx] !== null || ind.peer_avg[idx] !== null) {
          rows.push([ind.code, ind.title, yr, ind.eth[idx], ind.peer_avg[idx]]);
        }
      });
    }
    downloadCsv({
      filename: `ethiopia-health-education-${group.toLowerCase()}.csv`,
      headers,
      rows,
    });
  };

  return (
    <AppPageShell
      category="Human Capital"
      title="Health & education gains across a quarter-century"
      subtitle="Nine small-multiple indicators comparing Ethiopia (solid navy) with the 4-country East Africa peer average (dashed slate: Kenya, Rwanda, Tanzania, Uganda)."
      kpis={[
        {
          label: `Life expectancy · ${life?.latest_eth?.year}`,
          value: `${life?.latest_eth?.value ?? "—"} yrs`,
          sub: life?.earliest_eth && life?.latest_eth
            ? `${formatDelta(life.earliest_eth.value, life.latest_eth.value, "number", 1)} since ${life.earliest_eth.year}`
            : "",
          accent: true,
        },
        {
          label: `Under-5 mortality · ${u5?.latest_eth?.year}`,
          value: `${u5?.latest_eth?.value ?? "—"}`,
          sub: "per 1,000 live births",
        },
        {
          label: `Primary enrollment · ${prim?.latest_eth?.year}`,
          value: `${prim?.latest_eth?.value ?? "—"}%`,
          sub: "gross enrollment",
        },
      ]}
      controls={
        <div role="group" aria-label="Filter domain" className="inline-flex rounded-full bg-surface-tint p-1">
          {(["All", "Health", "Education"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGroup(g)}
              aria-pressed={group === g}
              className={`min-h-[36px] rounded-full px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                group === g ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      }
      actions={
        <button
          type="button"
          onClick={handleCsv}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-ink px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-accent cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download CSV ({group})</span>
        </button>
      }
      sourceText={data.source}
      sourceUrl={data.source_url}
      updatedAt={data.updated_at}
    >
      {/* Legend */}
      <div className="mb-4 flex flex-wrap items-center gap-5 text-xs text-muted">
        <span className="inline-flex items-center gap-2 font-semibold text-ink">
          <span className="h-0.5 w-5 bg-accent" />
          Ethiopia
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-0.5 w-5 border-t-2 border-dashed border-[#94b3c8]" />
          East Africa average (KEN, RWA, TZA, UGA)
        </span>
      </div>

      {/* 3-Column Hairline Grid */}
      <div className="grid grid-cols-1 border-t border-rule md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((ind, idx) => {
          const latestStr = ind.latest_eth
            ? formatValue(ind.latest_eth.value, ind.format, ind.decimals)
            : "—";
          const deltaStr =
            ind.earliest_eth && ind.latest_eth
              ? formatDelta(ind.earliest_eth.value, ind.latest_eth.value, ind.format, ind.decimals)
              : "";
          return (
            <div
              key={ind.code}
              className={`flex flex-col justify-between gap-3 border-b border-rule py-5 md:px-6 ${
                idx % 2 === 1 ? "md:max-xl:border-l md:max-xl:border-rule" : "md:max-xl:pl-0"
              } ${
                idx % 3 !== 0 ? "xl:border-l xl:border-rule" : "xl:pl-0"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold tracking-wide text-muted uppercase">
                    {ind.group}
                  </div>
                  <h2 className="mt-0.5 text-sm font-semibold text-ink">{ind.title}</h2>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-serif text-xl font-semibold text-accent">
                    {latestStr}
                  </div>
                  {deltaStr && (
                    <div className="text-[11px] font-medium text-muted">
                      {deltaStr} ({ind.latest_eth?.year})
                    </div>
                  )}
                </div>
              </div>

              <SmallMultipleChart ind={ind} />
            </div>
          );
        })}
      </div>
    </AppPageShell>
  );
}
