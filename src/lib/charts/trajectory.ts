import { computeIndexedSeries, formatValue } from "../format";
import {
  countryLabel,
  drawFloatingPill,
  drawMultiTooltipCard,
  drawSmoothSegments,
  FONT_SANS,
  FONT_SERIF,
  MILESTONES,
  niceScale,
  PEER_DASHES,
  resolveLabelCollisions,
  setupHiDpiCanvas,
  type ChartHitModel,
  type ChartRenderOptions,
} from "./utils";

/**
 * View 1: Paper & Ink Trajectory with sand peer band, zero baseline emphasis,
 * indexed (Base = 100) mode, color-blind dash patterns, and multi-country hover card.
 */
export function renderTrajectoryChart({
  canvas,
  stageEl,
  data,
  sliced,
  countries,
  countriesMeta,
  lang = "en",
  indexed = false,
  activeYearIdx = null,
  progress = 1,
  sizeOverride = null,
}: ChartRenderOptions): ChartHitModel | null {
  const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
  const isMobile = w < 540;
  const years = sliced.years;

  if (years.length === 0) return null;

  const plotSeries = indexed
    ? computeIndexedSeries(sliced, countries)
    : Object.fromEntries(countries.map((iso3) => [iso3, sliced.series[iso3] || []]));

  const allVals = Object.values(plotSeries)
    .flat()
    .filter((v): v is number => v !== null && v !== undefined);

  if (allVals.length === 0) {
    ctx.fillStyle = "#4e6a7e";
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("No observations available for this selection.", w / 2, h / 2);
    return null;
  }

  let rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  if (!indexed && data.format === "percent" && rawMin > 0 && rawMin < 20) rawMin = 0;
  const scale = niceScale(rawMin, rawMax, isMobile ? 4 : 5);

  const padL = isMobile ? 48 : 66;
  const padR = isMobile ? 16 : indexed ? 196 : 154;
  const padT = 32;
  const padB = 34;
  const plotW = Math.max(80, w - padL - padR);
  const plotH = Math.max(80, h - padT - padB);

  const xForIdx = (i: number) =>
    years.length === 1 ? padL + plotW / 2 : padL + (i / (years.length - 1)) * plotW;
  const yForVal = (v: number) =>
    padT + plotH - ((v - scale.min) / (scale.max - scale.min || 1)) * plotH;

  const formatAxisMetric = (val: number) => {
    if (!indexed) return formatValue(val, data.format, data.decimals);
    const rounded = Math.round(val);
    return `${rounded > 0 ? "+" : ""}${rounded}%`;
  };

  const formatMetricWithRaw = (val: number, rawVal: number | null | undefined) => {
    if (!indexed) return formatValue(val, data.format, data.decimals);
    const pct = `${val > 0 ? "+" : ""}${Math.round(val)}%`;
    if (rawVal === null || rawVal === undefined) return pct;
    return `${pct} (${formatValue(rawVal, data.format, data.decimals)})`;
  };

  // Grid & Y ticks
  ctx.font = `500 11px ${FONT_SANS}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  for (const t of scale.ticks) {
    const y = yForVal(t);
    const isZero = Math.abs(t) < 1e-6 && ((scale.min < 0 && scale.max > 0) || indexed);
    ctx.strokeStyle = isZero ? "#7a95a8" : "#d4e4f0";
    ctx.lineWidth = isZero ? 1.25 : 0.85;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();

    ctx.fillStyle = isZero ? "#0c2638" : "#4e6a7e";
    ctx.fillText(formatAxisMetric(t), padL - 8, y);
  }

  // X ticks
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = "#4e6a7e";
  const step = Math.max(1, Math.ceil((years.length - 1) / (isMobile ? 3 : 7)));
  for (let i = 0; i < years.length; i += step) {
    ctx.fillText(String(years[i]), xForIdx(i), padT + plotH + 10);
  }
  if ((years.length - 1) % step !== 0) {
    ctx.fillText(String(years[years.length - 1]), xForIdx(years.length - 1), padT + plotH + 10);
  }

  const maxVisibleIdx = Math.max(
    0,
    Math.min(years.length - 1, Math.floor(progress * (years.length - 1)))
  );

  // Ice peer envelope
  if (countries.length >= 2 && maxVisibleIdx >= 1) {
    const upper: { x: number; y: number }[] = [];
    const lower: { x: number; y: number }[] = [];
    for (let i = 0; i <= maxVisibleIdx; i += 1) {
      const vals = countries
        .map((c) => plotSeries[c][i])
        .filter((v): v is number => v !== null && v !== undefined);
      if (vals.length >= 2) {
        const x = xForIdx(i);
        upper.push({ x, y: yForVal(Math.max(...vals)) });
        lower.unshift({ x, y: yForVal(Math.min(...vals)) });
      }
    }
    if (upper.length >= 2) {
      ctx.save();
      ctx.fillStyle = "rgba(220, 235, 246, 0.55)";
      ctx.beginPath();
      ctx.moveTo(upper[0].x, upper[0].y);
      upper.forEach((p) => ctx.lineTo(p.x, p.y));
      lower.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  // Milestone callouts
  if (MILESTONES[data.code]) {
    ctx.save();
    for (const m of MILESTONES[data.code]) {
      const idx = years.indexOf(m.year);
      if (idx < 0 || idx > maxVisibleIdx) continue;
      const mx = xForIdx(idx);
      ctx.strokeStyle = "rgba(20, 75, 110, 0.35)";
      ctx.lineWidth = 1.15;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(mx, padT + 4);
      ctx.lineTo(mx, padT + plotH);
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.font = `italic 500 12px ${FONT_SERIF}`;
      const toLeft = idx > years.length * 0.65;
      ctx.textAlign = toLeft ? "right" : "left";
      ctx.textBaseline = "bottom";
      ctx.fillStyle = "#144b6e";
      ctx.fillText(m.label, mx + (toLeft ? -6 : 6), padT + 16);
    }
    ctx.restore();
  }

  // Curves (peers first with subtle dashes for color-blind clarity; Ethiopia solid terracotta on top)
  const ordered = [...countries].sort((a, b) => (a === "ETH" ? 1 : b === "ETH" ? -1 : 0));
  const endLabels: { y: number; color: string; bold: boolean; text: string }[] = [];

  const zeroAnchorY =
    scale.min < 0 && scale.max > 0
      ? yForVal(0)
      : scale.max <= 0
        ? padT
        : padT + plotH;

  let peerIdx = 0;
  for (const iso3 of ordered) {
    const meta = countriesMeta[iso3];
    if (!meta) continue;
    const isEth = iso3 === "ETH";
    const vals = plotSeries[iso3] || [];
    const pts = vals.map((v, i) =>
      i <= maxVisibleIdx && v !== null && v !== undefined
        ? { x: xForIdx(i), y: yForVal(v), v }
        : null
    );
    const validPts = pts.filter((p): p is { x: number; y: number; v: number } => p !== null);

    if (isEth && validPts.length >= 2) {
      ctx.save();
      const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, "rgba(20, 75, 110, 0.16)");
      grad.addColorStop(1, "rgba(20, 75, 110, 0.0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(validPts[0].x, zeroAnchorY);
      validPts.forEach((p) => ctx.lineTo(p.x, p.y));
      ctx.lineTo(validPts[validPts.length - 1].x, zeroAnchorY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = meta.color;
    ctx.fillStyle = meta.color;
    ctx.lineWidth = isEth ? 3.1 : 1.9;
    ctx.globalAlpha = isEth ? 1 : 0.85;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    if (!isEth) {
      ctx.setLineDash(PEER_DASHES[peerIdx % PEER_DASHES.length]);
      peerIdx += 1;
    }
    drawSmoothSegments(ctx, pts);
    ctx.setLineDash([]);

    if (data.sparse) {
      for (const p of validPts) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, isEth ? 4.5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    if (validPts.length > 0) {
      const last = validPts[validPts.length - 1];
      const lastIdx = pts.lastIndexOf(last);
      const rawLast = sliced.series[iso3]?.[lastIdx];
      ctx.fillStyle = meta.color;
      ctx.beginPath();
      ctx.arc(last.x, last.y, isEth ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();

      endLabels.push({
        y: last.y,
        color: meta.color,
        bold: isEth,
        text: `${countryLabel(countriesMeta, iso3, lang)} ${formatMetricWithRaw(last.v, rawLast)}`,
      });
    }
  }

  if (!isMobile && progress >= 0.98) {
    resolveLabelCollisions(endLabels, 16, padT + 8, padT + plotH - 6);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    for (const lbl of endLabels) {
      ctx.font = `${lbl.bold ? "700" : "500"} 12px ${FONT_SANS}`;
      ctx.fillStyle = lbl.color;
      ctx.fillText(lbl.text, padL + plotW + 10, lbl.y);
    }
  }

  // Crosshair + multi-country card (desktop) or compact pill (mobile / playback)
  const inspectIdx = activeYearIdx !== null ? activeYearIdx : progress < 0.99 ? maxVisibleIdx : null;
  if (inspectIdx !== null && inspectIdx >= 0 && inspectIdx < years.length) {
    const cx = xForIdx(inspectIdx);
    ctx.save();
    ctx.strokeStyle = "rgba(12, 38, 56, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + plotH);
    ctx.stroke();

    for (const iso3 of ordered) {
      const v = plotSeries[iso3]?.[inspectIdx];
      if (v === null || v === undefined) continue;
      ctx.fillStyle = countriesMeta[iso3].color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, yForVal(v), iso3 === "ETH" ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (!isMobile && activeYearIdx !== null) {
      const cardRows = countries
        .map((iso3) => ({
          iso3,
          val: plotSeries[iso3]?.[inspectIdx] ?? null,
          rawVal: sliced.series[iso3]?.[inspectIdx] ?? null,
        }))
        .filter((x): x is { iso3: string; val: number; rawVal: number | null } => x.val !== null)
        .sort((a, b) => b.val - a.val)
        .map((x) => ({
          color: countriesMeta[x.iso3]?.color || "#4e6a7e",
          label: countryLabel(countriesMeta, x.iso3, lang),
          value: formatMetricWithRaw(x.val, x.rawVal),
          bold: x.iso3 === "ETH",
        }));
      drawMultiTooltipCard(ctx, cx, padL, padT, plotW, years[inspectIdx], cardRows);
    } else {
      const focusIso = countries.includes("ETH") ? "ETH" : countries[0];
      const focusVal = plotSeries[focusIso]?.[inspectIdx];
      const focusRaw = sliced.series[focusIso]?.[inspectIdx];
      const focusFormatted =
        focusVal !== null && focusVal !== undefined
          ? formatMetricWithRaw(focusVal, focusRaw)
          : "—";
      drawFloatingPill(
        ctx,
        cx,
        2,
        padL,
        padL + plotW,
        `${years[inspectIdx]} · ${focusIso} ${focusFormatted}`
      );
    }
  }

  return {
    years,
    getIndexForX: (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const relX = clientX - rect.left;
      if (years.length <= 1) return 0;
      const t = Math.max(0, Math.min(1, (relX - padL) / plotW));
      return Math.round(t * (years.length - 1));
    },
  };
}
