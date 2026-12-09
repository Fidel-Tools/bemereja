"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatValue } from "@/lib/format";
import type { CountriesMap, IndicatorPayload, Manifest } from "@/lib/types";

interface RegionalContrastsProps {
  manifest: Manifest;
  internetData: IndicatorPayload;
  airData: IndicatorPayload;
  countriesMeta: CountriesMap;
}

export function RegionalContrasts({
  manifest,
  internetData,
  airData,
  countriesMeta,
}: RegionalContrastsProps) {
  const elecInd = manifest.indicators.find((i) => i.code === "EG.ELC.ACCS.ZS");
  const baseYear = elecInd?.earliest_eth?.year ?? 2000;
  const latestElecYear = elecInd?.latest_eth?.year ?? 2024;
  const basePct = elecInd?.earliest_eth ? Math.round(elecInd.earliest_eth.value) : 13;
  const latestPctRaw = elecInd?.latest_eth?.value ?? 56.6;
  const latestPct = Math.round(latestPctRaw);

  const startYr = internetData.years.includes(2005)
    ? 2005
    : internetData.years[0];
  const endYr = internetData.years[internetData.years.length - 1];
  const idxStart = internetData.years.indexOf(startYr);
  const idxEnd = internetData.years.indexOf(endYr);

  const slopeIsos = ["KEN", "RWA", "TZA", "ETH"];
  const maxInternet = Math.max(
    50,
    ...slopeIsos.map((iso) => internetData.series[iso]?.[idxEnd] ?? 0)
  );

  let airIdx = airData.years.length - 1;
  while (
    airIdx > 0 &&
    (airData.series.ETH?.[airIdx] === null || airData.series.ETH?.[airIdx] === undefined)
  ) {
    airIdx -= 1;
  }
  const airYear = airData.years[airIdx];
  const airRows = ["ETH", "KEN", "TZA", "UGA", "RWA"]
    .map((iso) => ({
      iso,
      name: countriesMeta[iso]?.name || iso,
      color: countriesMeta[iso]?.color || "#4e6a7e",
      val: airData.series[iso]?.[airIdx] ?? 0,
    }))
    .sort((a, b) => b.val - a.val);
  const maxAir = Math.max(1, ...airRows.map((r) => r.val));

  return (
    <section
      className="border-b border-rule bg-[#f4f9fd] py-16 md:py-24"
      aria-labelledby="stories-heading"
    >
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-10">
        <h2
          id="stories-heading"
          className="mb-10 font-serif text-[clamp(1.45rem,4vw,1.95rem)] font-medium tracking-tight text-ink"
        >
          Regional contrasts worth a closer look
        </h2>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-0 md:divide-x md:divide-rule">
          {/* Column 1: Connectivity climb */}
          <Link
            href={`/apps/east-africa/?ind=IT.NET.USER.ZS&countries=ETH,KEN,RWA,TZA,UGA&from=${startYr}&view=dumbbell`}
            className="group flex flex-col justify-between gap-5 md:pr-8"
          >
            <div>
              <h3 className="font-serif text-[1.24rem] font-medium leading-snug tracking-tight text-ink group-hover:text-accent">
                The connectivity climb: {startYr} vs {endYr}
              </h3>
              <p className="mt-1.5 text-sm text-muted">
                Ethiopia rose from offline in {startYr} to{" "}
                {(internetData.series.ETH?.[idxEnd] ?? 0).toFixed(1)}% online in{" "}
                {endYr}—yet Kenya and Rwanda still lead.
              </p>
            </div>

            <svg
              viewBox="0 0 320 128"
              className="block h-auto w-full"
              aria-hidden="true"
            >
              {slopeIsos.map((iso, idx) => {
                const meta = countriesMeta[iso];
                const v1 = internetData.series[iso]?.[idxStart] ?? 0;
                const v2 = internetData.series[iso]?.[idxEnd] ?? 0;
                const y = 16 + idx * 31;
                const x1 = 72 + (v1 / maxInternet) * 180;
                const x2 = 72 + (v2 / maxInternet) * 180;
                const bold = iso === "ETH";
                return (
                  <g key={iso}>
                    <text
                      x="0"
                      y={y + 4}
                      fontSize="12.5"
                      fontWeight={bold ? "700" : "500"}
                      fill={bold ? "#144b6e" : "#4e6a7e"}
                    >
                      {meta?.name || iso}
                    </text>
                    <line
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y}
                      stroke={meta?.color || "#4e6a7e"}
                      strokeWidth={bold ? 4 : 2.6}
                      strokeOpacity={bold ? 1 : 0.72}
                      strokeLinecap="round"
                    />
                    <circle
                      cx={x1}
                      cy={y}
                      r="4"
                      fill="#ffffff"
                      stroke={meta?.color || "#4e6a7e"}
                      strokeWidth="2"
                    />
                    <circle
                      cx={x2}
                      cy={y}
                      r="5"
                      fill={meta?.color || "#4e6a7e"}
                    />
                    <text
                      x={x2 + 9}
                      y={y + 4}
                      fontSize="12"
                      fontWeight={bold ? "700" : "600"}
                      fill={bold ? "#144b6e" : "#0c2638"}
                    >
                      {v2.toFixed(1)}%
                    </text>
                  </g>
                );
              })}
            </svg>

            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent group-hover:underline">
              <span>Inspect dumbbell</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          {/* Column 2: Electricity 10x10 Waffle */}
          <Link
            href="/apps/east-africa/?ind=EG.ELC.ACCS.ZS&countries=ETH,KEN,RWA,TZA&from=2000&view=radial"
            className="group flex flex-col justify-between gap-5 border-t border-rule pt-8 md:border-t-0 md:px-8 md:pt-0"
          >
            <div>
              <h3 className="font-serif text-[1.24rem] font-medium leading-snug tracking-tight text-ink group-hover:text-accent">
                Power access: {latestPct} of 100 connected
              </h3>
              <p className="mt-1.5 text-sm text-muted">
                Each square equals 1% of Ethiopia’s population—up from {basePct}% in{" "}
                {baseYear} to {latestPctRaw.toFixed(1)}% in {latestElecYear}.
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <div
                className="grid max-w-[230px] grid-cols-10 gap-[4px]"
                aria-hidden="true"
              >
                {Array.from({ length: 100 }, (_, i) => {
                  const bg =
                    i < basePct
                      ? "bg-ochre"
                      : i < latestPct
                        ? "bg-accent"
                        : "bg-sand";
                  return (
                    <span
                      key={i}
                      className={`aspect-square rounded-[3px] ${bg}`}
                    />
                  );
                })}
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-ochre" />
                  {baseYear} ({basePct}%)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-accent" />
                  Added (+{latestPct - basePct})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-[2px] bg-sand" />
                  Remaining
                </span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent group-hover:underline">
              <span>Explore Radial view</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>

          {/* Column 3: Aviation Hub */}
          <Link
            href="/apps/east-africa/?ind=IS.AIR.PSGR&countries=ETH,KEN,RWA,TZA,UGA&from=2005&view=trend"
            className="group flex flex-col justify-between gap-5 border-t border-rule pt-8 md:border-t-0 md:pl-8 md:pt-0"
          >
            <div>
              <h3 className="font-serif text-[1.24rem] font-medium leading-snug tracking-tight text-ink group-hover:text-accent">
                East Africa’s aviation hub ({airYear})
              </h3>
              <p className="mt-1.5 text-sm text-muted">
                Ethiopia carried{" "}
                {formatValue(airData.series.ETH?.[airIdx], "compact", 1)} air
                passengers—exceeding its four closest peers combined.
              </p>
            </div>

            <div className="grid gap-2.5">
              {airRows.map((row) => {
                const pct = Math.max(3, (row.val / maxAir) * 100);
                const isEth = row.iso === "ETH";
                return (
                  <div key={row.iso} className="grid gap-1">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span
                        className={
                          isEth ? "font-bold text-accent" : "font-medium text-muted"
                        }
                      >
                        {row.name}
                      </span>
                      <span
                        className={
                          isEth ? "font-bold text-accent" : "font-semibold text-ink"
                        }
                      >
                        {formatValue(row.val, "compact", 1)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: row.color,
                          opacity: isEth ? 1 : 0.72,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-accent group-hover:underline">
              <span>View air passenger trend</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
