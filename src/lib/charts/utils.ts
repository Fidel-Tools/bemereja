import type { CountriesMap, IndicatorPayload, Language, SlicedSeriesData } from "../types";

export interface ChartRenderOptions {
  canvas: HTMLCanvasElement;
  stageEl: HTMLElement | null;
  data: IndicatorPayload;
  sliced: SlicedSeriesData;
  countries: string[];
  countriesMeta: CountriesMap;
  lang?: Language;
  indexed?: boolean;
  activeYearIdx?: number | null;
  progress?: number;
  sizeOverride?: { w: number; h: number; dpr?: number } | null;
}

export interface HitNode {
  iso3: string;
  name: string;
  x: number;
  y: number;
  val: string;
  year: number | string;
}

export interface ChartHitModel {
  years: number[];
  ranks?: Record<string, (number | null)[]>;
  getIndexForX?: (clientX: number) => number;
  findNearestNode?: (clientX: number, clientY: number) => HitNode | null;
  findDumbbellRow?: (clientY: number) => {
    iso3: string;
    name: string;
    firstStr: string;
    latestStr: string;
    deltaStr: string;
    firstYear: number;
    latestYear: number;
  } | null;
}

export const MILESTONES: Record<string, { year: number; label: string }[]> = {
  "PA.NUS.FCRF": [{ year: 2024, label: "July 2024 float" }],
  "NY.GDP.MKTP.KD.ZG": [
    { year: 2003, label: "2003 drought" },
    { year: 2020, label: "COVID shock" },
  ],
  "NY.GDP.MKTP.CD": [{ year: 2024, label: "Birr float (USD)" }],
  "FP.CPI.TOTL.ZG": [
    { year: 2008, label: "Global food spike" },
    { year: 2022, label: "Post-2020 inflation" },
  ],
  "IT.NET.USER.ZS": [
    { year: 2018, label: "Telecom opening" },
    { year: 2022, label: "Safaricom launch" },
  ],
  "IT.CEL.SETS.P2": [{ year: 2022, label: "Safaricom launch" }],
  "EG.ELC.ACCS.ZS": [{ year: 2022, label: "GERD first power" }],
  "IS.AIR.PSGR": [{ year: 2020, label: "COVID shock" }],
  "NV.AGR.TOTL.ZS": [{ year: 2015, label: "El Niño drought" }],
};

export const FONT_SANS = '"Plus Jakarta Sans", "Noto Sans Ethiopic", system-ui, -apple-system, sans-serif';
export const FONT_SERIF = '"Newsreader", Georgia, serif';

/** Subtle color-blind safe dash patterns for peer lines (Ethiopia stays solid) */
export const PEER_DASHES: number[][] = [
  [],
  [7, 3],
  [2, 3],
  [10, 3, 2, 3],
  [5, 4],
  [12, 3],
  [3, 2, 3, 2],
  [8, 4, 2, 4],
];

export const easeOutCubic = (x: number): number => 1 - (1 - x) ** 3;

export function countryLabel(
  countriesMeta: CountriesMap,
  iso3: string,
  lang: Language = "en"
): string {
  const meta = countriesMeta[iso3];
  if (!meta) return iso3;
  return lang === "am" && meta.amharic ? meta.amharic : meta.name;
}

export function setupHiDpiCanvas(
  canvas: HTMLCanvasElement,
  stageEl: HTMLElement | null,
  sizeOverride: { w: number; h: number; dpr?: number } | null = null
) {
  const dpr = sizeOverride?.dpr ?? Math.min(window.devicePixelRatio || 1, 2);
  const rect = stageEl ? stageEl.getBoundingClientRect() : null;
  const w = sizeOverride?.w ?? Math.max(280, rect?.width || stageEl?.clientWidth || 640);
  const h = sizeOverride?.h ?? Math.max(220, rect?.height || stageEl?.clientHeight || 360);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  if (!sizeOverride) {
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  return { ctx, w, h };
}

export function niceScale(rawMin: number, rawMax: number, targetCount = 5) {
  let min = rawMin;
  let max = rawMax;
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const rawStep = span / Math.max(1, targetCount - 1);
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const niceMin = Math.floor(min / step) * step;
  const niceMax = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = niceMin; v <= niceMax + step * 0.001; v += step) {
    ticks.push(Number(v.toFixed(6)));
  }
  return { min: niceMin, max: niceMax, ticks };
}

export function drawSmoothSegments(
  ctx: CanvasRenderingContext2D,
  pts: ({ x: number; y: number; v: number } | null)[]
) {
  let segment: { x: number; y: number; v: number }[] = [];
  const flush = () => {
    if (segment.length === 1) {
      ctx.beginPath();
      ctx.arc(segment[0].x, segment[0].y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (segment.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(segment[0].x, segment[0].y);
      for (let i = 0; i < segment.length - 1; i += 1) {
        const p0 = segment[Math.max(0, i - 1)];
        const p1 = segment[i];
        const p2 = segment[i + 1];
        const p3 = segment[Math.min(segment.length - 1, i + 2)];
        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
      ctx.stroke();
    }
    segment = [];
  };

  for (const pt of pts) {
    if (pt === null) flush();
    else segment.push(pt);
  }
  flush();
}

export function resolveLabelCollisions(
  labels: { y: number; color: string; bold: boolean; text: string }[],
  minGap: number,
  topBound: number,
  bottomBound: number
) {
  labels.sort((a, b) => a.y - b.y);
  for (let i = 1; i < labels.length; i += 1) {
    if (labels[i].y - labels[i - 1].y < minGap) {
      labels[i].y = labels[i - 1].y + minGap;
    }
  }
  if (labels.length > 0 && labels[labels.length - 1].y > bottomBound) {
    labels[labels.length - 1].y = bottomBound;
    for (let i = labels.length - 2; i >= 0; i -= 1) {
      if (labels[i + 1].y - labels[i].y < minGap) {
        labels[i].y = labels[i + 1].y - minGap;
      }
    }
  }
  for (const lbl of labels) {
    lbl.y = Math.max(topBound, Math.min(bottomBound, lbl.y));
  }
}

export function drawFloatingPill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  minX: number,
  maxX: number,
  text: string
) {
  ctx.save();
  ctx.font = `600 11.5px ${FONT_SANS}`;
  const tw = ctx.measureText(text).width;
  const pillW = tw + 18;
  const pillH = 24;
  const x = Math.max(minX, Math.min(maxX - pillW, cx - pillW / 2));

  ctx.fillStyle = "#0c2638";
  ctx.beginPath();
  ctx.roundRect(x, topY, pillW, pillH, 12);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + pillW / 2, topY + pillH / 2 + 0.5);
  ctx.restore();
}

export function drawMultiTooltipCard(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  padL: number,
  padT: number,
  plotW: number,
  year: number,
  rows: { color: string; label: string; value: string; bold?: boolean }[]
) {
  if (rows.length === 0) return;
  ctx.save();
  const lineH = 18;
  const headerH = 22;
  const padX = 11;
  const padY = 8;

  ctx.font = `600 11.5px ${FONT_SANS}`;
  let maxTextW = ctx.measureText(String(year)).width;
  for (const r of rows) {
    const w = ctx.measureText(`${r.label}  ${r.value}`).width + 16;
    if (w > maxTextW) maxTextW = w;
  }

  const cardW = Math.min(220, Math.max(138, maxTextW + padX * 2));
  const cardH = padY * 2 + headerH + rows.length * lineH;

  // Place left or right of crosshair depending on available room
  const gap = 12;
  const x =
    anchorX + gap + cardW <= padL + plotW
      ? anchorX + gap
      : Math.max(padL, anchorX - gap - cardW);
  const y = padT + 6;

  ctx.fillStyle = "rgba(12, 38, 56, 0.94)";
  ctx.beginPath();
  ctx.roundRect(x, y, cardW, cardH, 10);
  ctx.fill();

  ctx.fillStyle = "#dff2fe";
  ctx.font = `700 11px ${FONT_SANS}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(String(year), x + padX, y + padY + 8);

  rows.forEach((r, idx) => {
    const ry = y + padY + headerH + idx * lineH + 7;
    ctx.fillStyle = r.color;
    ctx.beginPath();
    ctx.arc(x + padX + 4, ry, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `${r.bold ? "700" : "500"} 11.5px ${FONT_SANS}`;
    ctx.fillStyle = r.bold ? "#ffffff" : "#d4e4f0";
    ctx.textAlign = "left";
    ctx.fillText(r.label, x + padX + 13, ry);

    ctx.font = `700 11.5px ${FONT_SANS}`;
    ctx.textAlign = "right";
    ctx.fillText(r.value, x + cardW - padX, ry);
  });

  ctx.restore();
}
