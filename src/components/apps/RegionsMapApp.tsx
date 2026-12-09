"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { SimpleSelect } from "@/components/ui/SelectMenu";
import { downloadCsv } from "@/lib/export";
import type { Polarity } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface RegionRecord {
  id: string;
  name: string;
  amharic: string;
  pop_millions: number;
  pop_share_pct: number;
  stunting_pct: number;
  literacy_pct: number;
  electricity_pct: number;
  urban_pct: number;
}

export interface RegionsStatsDataset {
  country: string;
  boundary_note: string;
  source: string;
  source_url: string;
  updated_at: string;
  indicators: {
    id: keyof Pick<
      RegionRecord,
      "pop_millions" | "electricity_pct" | "literacy_pct" | "stunting_pct" | "urban_pct"
    >;
    label: string;
    unit: string;
    decimals: number;
    polarity: Polarity;
  }[];
  regions: RegionRecord[];
}

export interface RegionsGeoJson {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    properties: { id: string; name: string; amharic: string };
    geometry: {
      type: "Polygon" | "MultiPolygon";
      coordinates: number[][][] | number[][][][];
    };
  }[];
}

const SCALE_COLORS = ["#dff2fe", "#b5dcf6", "#7cb6e0", "#3a7fb0", "#144b6e"];

const CITY_REGION_IDS = new Set(["AddisAbeba", "DireDawa", "HarariPeople"]);

// Pole-of-inaccessibility interior coordinates (lon, lat) from GADM 4.1 regions
const REGION_LABEL_COORDS: Record<
  string,
  { lon: number; lat: number; en: string; am: string; dx?: number; dy?: number; anchor?: "start" | "middle" | "end" }
> = {
  Tigray: { lon: 39.283, lat: 13.809, en: "Tigray", am: "ትግራይ" },
  Afar: { lon: 41.002, lat: 12.518, en: "Afar", am: "አፋር" },
  Amhara: { lon: 37.983, lat: 11.747, en: "Amhara", am: "አማራ" },
  "Benshangul-Gumaz": { lon: 35.656, lat: 11.078, en: "Benishangul", am: "ቤኒሻንጉል" },
  GambelaPeoples: { lon: 34.316, lat: 7.859, en: "Gambela", am: "ጋምቤላ" },
  Oromia: { lon: 40.328, lat: 7.637, en: "Oromia", am: "ኦሮሚያ" },
  "SouthernNations,Nationalities": { lon: 36.371, lat: 6.247, en: "SNNPR", am: "ደቡብ" },
  Somali: { lon: 44.412, lat: 6.854, en: "Somali", am: "ሶማሌ" },
  AddisAbeba: { lon: 38.773, lat: 8.992, en: "Addis Ababa", am: "አዲስ አበባ", dx: 8, dy: -8, anchor: "start" },
  DireDawa: { lon: 41.881, lat: 9.581, en: "Dire Dawa", am: "ድሬዳዋ", dx: 0, dy: -9, anchor: "middle" },
  HarariPeople: { lon: 42.166, lat: 9.287, en: "Harari", am: "ሐረሪ", dx: 9, dy: 4, anchor: "start" },
};

export function RegionsMapApp({
  stats,
  geojson,
}: {
  stats: RegionsStatsDataset;
  geojson: RegionsGeoJson;
}) {
  const { lang } = useLanguage();
  const [indicatorId, setIndicatorId] = useState(stats.indicators[1].id);
  const [selectedId, setSelectedId] = useState<string>("Oromia");

  const activeMeta =
    stats.indicators.find((i) => i.id === indicatorId) || stats.indicators[0];

  const byId = useMemo(
    () => new Map(stats.regions.map((r) => [r.id, r])),
    [stats.regions]
  );

  // Project Lon/Lat bounds to cosine-corrected SVG viewBox (0..720 x 0..540)
  const projectedPaths = useMemo(() => {
    const allPts: [number, number][] = [];
    for (const f of geojson.features) {
      if (f.geometry.type === "Polygon") {
        for (const ring of f.geometry.coordinates as number[][][]) {
          for (const pt of ring) allPts.push([pt[0], pt[1]]);
        }
      } else {
        for (const poly of f.geometry.coordinates as number[][][][]) {
          for (const ring of poly) {
            for (const pt of ring) allPts.push([pt[0], pt[1]]);
          }
        }
      }
    }
    const minLon = Math.min(...allPts.map((p) => p[0]));
    const maxLon = Math.max(...allPts.map((p) => p[0]));
    const minLat = Math.min(...allPts.map((p) => p[1]));
    const maxLat = Math.max(...allPts.map((p) => p[1]));

    const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
    const cosLat = Math.cos(midLatRad);

    const w = 720;
    const h = 540;
    const pad = 24;
    const dataW = (maxLon - minLon) * cosLat || 1;
    const dataH = maxLat - minLat || 1;
    const scale = Math.min((w - pad * 2) / dataW, (h - pad * 2) / dataH);
    const offsetX = (w - dataW * scale) / 2;
    const offsetY = (h - dataH * scale) / 2;

    const proj = (lon: number, lat: number): [number, number] => [
      offsetX + (lon - minLon) * cosLat * scale,
      h - (offsetY + (lat - minLat) * scale),
    ];

    const ringToD = (ring: number[][]) =>
      ring
        .map((pt, idx) => {
          const [x, y] = proj(pt[0], pt[1]);
          return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(" ") + " Z";

    return geojson.features.map((f) => {
      let d = "";
      const rings: number[][][] =
        f.geometry.type === "Polygon"
          ? (f.geometry.coordinates as number[][][])
          : (f.geometry.coordinates as number[][][][]).flat();

      for (const r of rings) {
        d += ringToD(r) + " ";
      }

      const labelMeta = REGION_LABEL_COORDS[f.properties.id];
      let cx = 360;
      let cy = 270;
      if (labelMeta) {
        [cx, cy] = proj(labelMeta.lon, labelMeta.lat);
      }

      return {
        id: f.properties.id,
        d: d.trim(),
        cx,
        cy,
        isCity: CITY_REGION_IDS.has(f.properties.id),
        labelMeta,
      };
    });
  }, [geojson]);

  const sortedRegions = useMemo(() => {
    return [...stats.regions].sort((a, b) => b[indicatorId] - a[indicatorId]);
  }, [stats.regions, indicatorId]);

  const minVal = Math.min(...stats.regions.map((r) => r[indicatorId]));
  const maxVal = Math.max(...stats.regions.map((r) => r[indicatorId]));

  const bucketForValue = (val: number) => {
    const t = Math.max(0, Math.min(0.999, (val - minVal) / (maxVal - minVal || 1)));
    return Math.floor(t * SCALE_COLORS.length);
  };

  const colorForValue = (val: number) => SCALE_COLORS[bucketForValue(val)];

  const selectedPath = projectedPaths.find((p) => p.id === selectedId);

  const selectedRegion = byId.get(selectedId) || sortedRegions[0];
  const highest = sortedRegions[0];
  const lowest = sortedRegions[sortedRegions.length - 1];

  const handleCsv = () => {
    downloadCsv({
      filename: "ethiopia-regional-indicators.csv",
      headers: [
        "region",
        "pop_millions",
        "pop_share_pct",
        "electricity_pct",
        "literacy_pct",
        "stunting_pct",
        "urban_pct",
      ],
      rows: stats.regions.map((r) => [
        r.name,
        r.pop_millions,
        r.pop_share_pct,
        r.electricity_pct,
        r.literacy_pct,
        r.stunting_pct,
        r.urban_pct,
      ]),
    });
  };

  return (
    <AppPageShell
      category="Geography"
      title={`${activeMeta.label} across Ethiopia’s regions`}
      subtitle="Tap or hover any region on the map or ranking bars to inspect regional figures."
      note={stats.boundary_note}
      kpis={[
        {
          label: selectedRegion
            ? lang === "am"
              ? selectedRegion.amharic
              : selectedRegion.name
            : "Selected",
          value: selectedRegion
            ? `${selectedRegion[indicatorId].toFixed(activeMeta.decimals)}${activeMeta.unit}`
            : "—",
          sub: `${selectedRegion?.pop_millions.toFixed(1)}M residents`,
          accent: true,
        },
        {
          label: `Highest · ${highest.name.split(" ")[0]}`,
          value: `${highest[indicatorId].toFixed(activeMeta.decimals)}${activeMeta.unit}`,
          sub: "regional peak",
        },
        {
          label: `Lowest · ${lowest.name.split(" ")[0]}`,
          value: `${lowest[indicatorId].toFixed(activeMeta.decimals)}${activeMeta.unit}`,
          sub: "regional low",
        },
      ]}
      controls={
        <div className="w-64">
          <SimpleSelect
            value={indicatorId}
            options={stats.indicators.map((i) => ({ value: i.id, label: i.label }))}
            onChange={(v) => setIndicatorId(v)}
          />
        </div>
      }
      actions={
        <button
          type="button"
          onClick={handleCsv}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-ink px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-accent cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Download Regional CSV</span>
        </button>
      }
      sourceText={stats.source}
      sourceUrl={stats.source_url}
      updatedAt={stats.updated_at}
    >
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Left: SVG Choropleth Map */}
        <div className="lg:col-span-7">
          <svg
            viewBox="0 0 720 540"
            className="block h-auto w-full"
            role="img"
            aria-label={`Choropleth map of Ethiopia showing ${activeMeta.label}`}
          >
            {/* Base polygon fills with crisp white internal borders */}
            {projectedPaths.map((p) => {
              const rec = byId.get(p.id);
              const val = rec ? rec[indicatorId] : 0;
              return (
                <path
                  key={p.id}
                  d={p.d}
                  fill={colorForValue(val)}
                  stroke="#ffffff"
                  strokeWidth={1.1}
                  strokeLinejoin="round"
                  className="cursor-pointer transition-opacity hover:opacity-85"
                  onClick={() => setSelectedId(p.id)}
                  onMouseEnter={() => setSelectedId(p.id)}
                >
                  <title>
                    {`${rec?.name ?? p.id}: ${val.toFixed(activeMeta.decimals)}${activeMeta.unit}`}
                  </title>
                </path>
              );
            })}

            {/* Selected region outline rendered above all adjacent polygons */}
            {selectedPath && (
              <path
                d={selectedPath.d}
                fill="none"
                stroke="#0c2638"
                strokeWidth={2.5}
                strokeLinejoin="round"
                pointerEvents="none"
              />
            )}

            {/* Region labels (non-city regions) */}
            {projectedPaths
              .filter((p) => !p.isCity && p.labelMeta)
              .map((p) => {
                const rec = byId.get(p.id);
                const val = rec ? rec[indicatorId] : 0;
                const darkBg = bucketForValue(val) >= 3;
                const meta = p.labelMeta!;
                return (
                  <text
                    key={`lbl-${p.id}`}
                    x={p.cx + (meta.dx ?? 0)}
                    y={p.cy + (meta.dy ?? 0)}
                    textAnchor={meta.anchor ?? "middle"}
                    dominantBaseline="central"
                    pointerEvents="none"
                    fill={darkBg ? "#ffffff" : "#0c2638"}
                    fontSize={11.5}
                    fontWeight={p.id === selectedId ? 700 : 600}
                    style={{ opacity: p.id === selectedId ? 1 : 0.85 }}
                  >
                    {lang === "am" ? meta.am : meta.en}
                  </text>
                );
              })}

            {/* Interactive markers + labels for tiny chartered cities / Harari */}
            {projectedPaths
              .filter((p) => p.isCity && p.labelMeta)
              .map((p) => {
                const rec = byId.get(p.id);
                const val = rec ? rec[indicatorId] : 0;
                const isSel = p.id === selectedId;
                const meta = p.labelMeta!;
                return (
                  <g
                    key={`city-${p.id}`}
                    className="cursor-pointer"
                    onClick={() => setSelectedId(p.id)}
                    onMouseEnter={() => setSelectedId(p.id)}
                  >
                    <circle
                      cx={p.cx}
                      cy={p.cy}
                      r={isSel ? 6 : 4.5}
                      fill={isSel ? "#0c2638" : colorForValue(val)}
                      stroke="#ffffff"
                      strokeWidth={1.6}
                    />
                    <text
                      x={p.cx + (meta.dx ?? 0)}
                      y={p.cy + (meta.dy ?? 0)}
                      textAnchor={meta.anchor ?? "middle"}
                      dominantBaseline="central"
                      fill="#0c2638"
                      stroke="#ffffff"
                      strokeWidth={3}
                      paintOrder="stroke"
                      fontSize={10.5}
                      fontWeight={isSel ? 700 : 600}
                    >
                      {lang === "am" ? meta.am : meta.en}
                    </text>
                  </g>
                );
              })}
          </svg>

          {/* Sequential scale legend */}
          <div className="mt-3 flex items-center justify-center gap-3 text-xs text-muted tabular-nums">
            <span>
              Low ({minVal.toFixed(activeMeta.decimals)}
              {activeMeta.unit})
            </span>
            <div className="flex h-2.5 w-44 overflow-hidden rounded-full sm:w-52">
              {SCALE_COLORS.map((c) => (
                <span key={c} className="flex-1" style={{ backgroundColor: c }} />
              ))}
            </div>
            <span>
              High ({maxVal.toFixed(activeMeta.decimals)}
              {activeMeta.unit})
            </span>
          </div>
        </div>

        {/* Right: Synchronized Ranked Regional Bars */}
        <div className="grid gap-2.5 lg:col-span-5 lg:border-l lg:border-rule lg:pl-8">
          <div className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">
            Regional comparison
          </div>
          {sortedRegions.map((r) => {
            const val = r[indicatorId];
            const pct = Math.max(3, (val / (maxVal || 1)) * 100);
            const isSel = r.id === selectedId;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setSelectedId(r.id)}
                className={`grid gap-1 rounded-[8px] px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                  isSel ? "bg-accent-soft" : "hover:bg-surface-tint"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                  <span className={isSel ? "font-bold text-accent" : "font-medium text-ink"}>
                    {lang === "am" ? r.amharic : r.name}
                  </span>
                  <span className={isSel ? "font-bold text-accent" : "font-semibold text-ink"}>
                    {val.toFixed(activeMeta.decimals)}
                    {activeMeta.unit}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-sand">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: isSel ? "#144b6e" : "#2d7fb8",
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </AppPageShell>
  );
}
