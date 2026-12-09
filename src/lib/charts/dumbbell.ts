import { formatDelta, formatValue } from "../format";
import {
  countryLabel,
  easeOutCubic,
  FONT_SANS,
  niceScale,
  setupHiDpiCanvas,
  type ChartHitModel,
  type ChartRenderOptions,
} from "./utils";

/**
 * View 3: Paper & Ink Dumbbell ("Then vs Now")
 * Scrubbable target year via activeYearIdx / progress, polarity-aware sort, and row hover hit model.
 */
export function renderDumbbellChart({
  canvas,
  stageEl,
  data,
  sliced,
  countries,
  countriesMeta,
  lang = "en",
  activeYearIdx = null,
  progress = 1,
  sizeOverride = null,
}: ChartRenderOptions): ChartHitModel | null {
  const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
  const isMobile = w < 540;
  const years = sliced.years;
  if (years.length === 0) return null;

  const targetMaxIdx =
    activeYearIdx !== null
      ? Math.max(0, Math.min(years.length - 1, activeYearIdx))
      : years.length - 1;

  const rows = countries
    .map((iso3) => {
      const vals = sliced.series[iso3] || [];
      let earliest: { year: number; value: number } | null = null;
      let latest: { year: number; value: number } | null = null;
      for (let i = 0; i <= targetMaxIdx; i += 1) {
        const v = vals[i];
        if (v !== null && v !== undefined) {
          if (!earliest) earliest = { year: years[i], value: v };
          latest = { year: years[i], value: v };
        }
      }
      return { iso3, meta: countriesMeta[iso3], earliest, latest };
    })
    .filter(
      (
        r
      ): r is {
        iso3: string;
        meta: (typeof countriesMeta)[string];
        earliest: { year: number; value: number };
        latest: { year: number; value: number };
      } => Boolean(r.meta && r.earliest && r.latest)
    )
    .sort((a, b) =>
      data.polarity === "low"
        ? a.latest.value - b.latest.value
        : b.latest.value - a.latest.value
    );

  if (rows.length === 0) return null;

  const padL = isMobile ? 14 : 124;
  const padR = isMobile ? 14 : 138;
  const padT = 36;
  const padB = 28;
  const plotW = Math.max(80, w - padL - padR);
  const rowStep = (h - padT - padB) / rows.length;

  const allVals = rows.flatMap((r) => [r.earliest.value, r.latest.value]);
  let minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  if (minV > 0 && data.format === "percent") minV = 0;
  const scale = niceScale(minV, maxV, isMobile ? 4 : 5);
  const xFor = (v: number) =>
    padL + ((v - scale.min) / (scale.max - scale.min || 1)) * plotW;

  ctx.font = `500 11.5px ${FONT_SANS}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.strokeStyle = "#4e6a7e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(padL + 6, 13, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#4e6a7e";
  ctx.fillText(`Earliest (${years[0]})`, padL + 16, 13);

  ctx.fillStyle = "#144b6e";
  ctx.beginPath();
  ctx.arc(padL + 126, 13, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0c2638";
  ctx.fillText(`Selected (${years[targetMaxIdx]})`, padL + 136, 13);

  ctx.font = `500 10.5px ${FONT_SANS}`;
  ctx.textAlign = "center";
  for (const t of scale.ticks) {
    const x = xFor(t);
    ctx.strokeStyle = "#d4e4f0";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(x, padT - 4);
    ctx.lineTo(x, h - padB);
    ctx.stroke();
    ctx.fillStyle = "#4e6a7e";
    ctx.fillText(formatValue(t, data.format, data.decimals), x, h - 10);
  }

  const rowHitZones: {
    top: number;
    bottom: number;
    iso3: string;
    name: string;
    firstStr: string;
    latestStr: string;
    deltaStr: string;
    firstYear: number;
    latestYear: number;
  }[] = [];

  ctx.textBaseline = "middle";
  rows.forEach((row, idx) => {
    const slotTop = padT + rowStep * idx;
    const isEth = row.iso3 === "ETH";
    const rowProg =
      activeYearIdx !== null
        ? 1
        : easeOutCubic(Math.min(1, Math.max(0, progress * 1.3 - idx * 0.08)));

    const x1 = xFor(row.earliest.value);
    const x2Target = xFor(row.latest.value);
    const x2 = x1 + (x2Target - x1) * rowProg;
    const latestStr = formatValue(row.latest.value, data.format, data.decimals);
    const firstStr = formatValue(row.earliest.value, data.format, data.decimals);
    const deltaStr = formatDelta(
      row.earliest.value,
      row.latest.value,
      data.format,
      data.decimals
    );
    const displayName = countryLabel(countriesMeta, row.iso3, lang);

    if (isEth) {
      ctx.fillStyle = "rgba(20, 75, 110, 0.07)";
      ctx.beginPath();
      ctx.roundRect(0, slotTop + 2, w, rowStep - 4, 8);
      ctx.fill();
    }

    const trackY = isMobile ? slotTop + rowStep * 0.68 : slotTop + rowStep * 0.5;

    if (isMobile) {
      const textY = slotTop + rowStep * 0.28;
      ctx.textAlign = "left";
      ctx.fillStyle = isEth ? "#144b6e" : "#0c2638";
      ctx.font = `${isEth ? "700" : "600"} 12.5px ${FONT_SANS}`;
      ctx.fillText(displayName, padL, textY);

      ctx.textAlign = "right";
      ctx.fillStyle = isEth ? "#144b6e" : "#4e6a7e";
      ctx.font = `${isEth ? "700" : "500"} 11.5px ${FONT_SANS}`;
      ctx.fillText(`${firstStr} → ${latestStr} (${deltaStr})`, w - padR, textY);
    } else {
      ctx.textAlign = "left";
      ctx.fillStyle = isEth ? "#144b6e" : "#0c2638";
      ctx.font = `${isEth ? "700" : "500"} 13px ${FONT_SANS}`;
      ctx.fillText(displayName, 10, trackY);

      ctx.fillStyle = isEth ? "#144b6e" : "#4e6a7e";
      ctx.font = `${isEth ? "700" : "600"} 12px ${FONT_SANS}`;
      ctx.fillText(`${latestStr} (${deltaStr})`, padL + plotW + 12, trackY);
    }

    ctx.strokeStyle = "#d4e4f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, trackY);
    ctx.lineTo(padL + plotW, trackY);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = row.meta.color;
    ctx.globalAlpha = isEth ? 0.95 : 0.72;
    ctx.lineWidth = isEth ? 4.5 : 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, trackY);
    ctx.lineTo(x2, trackY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = row.meta.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x1, trackY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = row.meta.color;
    ctx.beginPath();
    ctx.arc(x2, trackY, isEth ? 7 : 5.8, 0, Math.PI * 2);
    ctx.fill();

    rowHitZones.push({
      top: slotTop,
      bottom: slotTop + rowStep,
      iso3: row.iso3,
      name: displayName,
      firstStr,
      latestStr,
      deltaStr,
      firstYear: row.earliest.year,
      latestYear: row.latest.year,
    });
  });

  return {
    years,
    findDumbbellRow: (clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const py = clientY - rect.top;
      return rowHitZones.find((r) => py >= r.top && py <= r.bottom) || null;
    },
  };
}
