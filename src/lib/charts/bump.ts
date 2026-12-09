import { formatValue } from "../format";
import {
  countryLabel,
  drawFloatingPill,
  drawMultiTooltipCard,
  FONT_SANS,
  FONT_SERIF,
  PEER_DASHES,
  setupHiDpiCanvas,
  type ChartHitModel,
  type ChartRenderOptions,
} from "./utils";

/**
 * View 4: Ordinal Bump Chart — Polarity-aware regional rank shifts over time.
 * For polarity === "low" (e.g. Mortality, Inflation, External Debt), #1 is lowest.
 */
export function renderBumpChart({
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

  if (countries.length < 2) {
    ctx.fillStyle = "#4e6a7e";
    ctx.font = `500 13px ${FONT_SANS}`;
    ctx.textAlign = "center";
    ctx.fillText("Select at least 2 countries to view regional rank shifts.", w / 2, h / 2);
    return null;
  }

  const ranks: Record<string, (number | null)[]> = Object.fromEntries(
    countries.map((c) => [c, new Array(years.length).fill(null)])
  );

  const sortAsc = data.polarity === "low";
  for (let i = 0; i < years.length; i += 1) {
    const valid = countries
      .map((c) => ({ c, v: sliced.series[c]?.[i] }))
      .filter((x): x is { c: string; v: number } => x.v !== null && x.v !== undefined)
      .sort((a, b) => (sortAsc ? a.v - b.v : b.v - a.v));
    valid.forEach((item, rIdx) => {
      ranks[item.c][i] = rIdx + 1;
    });
  }

  const maxRank = countries.length;
  const padL = isMobile ? 28 : 44;
  const padR = isMobile ? 64 : 154;
  const padT = 32;
  const padB = 34;
  const plotW = Math.max(80, w - padL - padR);
  const plotH = Math.max(80, h - padT - padB);

  const xForIdx = (i: number) =>
    years.length === 1 ? padL + plotW / 2 : padL + (i / (years.length - 1)) * plotW;
  const yForRank = (r: number) =>
    maxRank === 1 ? padT + plotH / 2 : padT + ((r - 1) / (maxRank - 1)) * plotH;

  ctx.font = `600 12px ${FONT_SERIF}`;
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let r = 1; r <= maxRank; r += 1) {
    const y = yForRank(r);
    ctx.strokeStyle = "#d4e4f0";
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(padL + plotW, y);
    ctx.stroke();
    ctx.fillStyle = "#4e6a7e";
    ctx.fillText(`#${r}`, padL - 8, y);
  }

  ctx.font = `500 11px ${FONT_SANS}`;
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

  const ordered = [...countries].sort((a, b) => (a === "ETH" ? 1 : b === "ETH" ? -1 : 0));
  let peerIdx = 0;

  for (const iso3 of ordered) {
    const meta = countriesMeta[iso3];
    if (!meta) continue;
    const isEth = iso3 === "ETH";
    const pts = ranks[iso3].map((r, i) =>
      i <= maxVisibleIdx && r !== null ? { x: xForIdx(i), y: yForRank(r), r } : null
    );

    ctx.save();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = isEth ? 4 : 2.1;
    ctx.globalAlpha = isEth ? 1 : 0.74;
    ctx.lineCap = "round";
    if (!isEth) {
      ctx.setLineDash(PEER_DASHES[peerIdx % PEER_DASHES.length]);
      peerIdx += 1;
    }

    let prev: { x: number; y: number; r: number } | null = null;
    for (const pt of pts) {
      if (pt && prev) {
        const midX = (prev.x + pt.x) / 2;
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.bezierCurveTo(midX, prev.y, midX, pt.y, pt.x, pt.y);
        ctx.stroke();
      }
      prev = pt;
    }
    ctx.setLineDash([]);
    ctx.restore();

    const validPts = pts.filter((p): p is { x: number; y: number; r: number } => p !== null);
    if (validPts.length > 0) {
      const first = validPts[0];
      const last = validPts[validPts.length - 1];
      for (const endPt of [first, last]) {
        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.arc(endPt.x, endPt.y, isEth ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      if (progress >= 0.98) {
        const lastIdx = pts.lastIndexOf(last);
        const lastVal = sliced.series[iso3]?.[lastIdx];
        const displayName = countryLabel(countriesMeta, iso3, lang);
        const lbl = isMobile
          ? `${iso3} #${last.r}`
          : `#${last.r} ${displayName} (${formatValue(lastVal, data.format, data.decimals)})`;
        ctx.font = `${isEth ? "700" : "500"} ${isMobile ? 11 : 12}px ${FONT_SANS}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillStyle = meta.color;
        ctx.fillText(lbl, padL + plotW + 8, last.y);
      }
    }
  }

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
      const r = ranks[iso3][inspectIdx];
      if (!r) continue;
      ctx.fillStyle = countriesMeta[iso3].color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, yForRank(r), iso3 === "ETH" ? 7 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    if (!isMobile && activeYearIdx !== null) {
      const cardRows = countries
        .map((iso3) => ({
          iso3,
          r: ranks[iso3]?.[inspectIdx],
          v: sliced.series[iso3]?.[inspectIdx],
        }))
        .filter(
          (x): x is { iso3: string; r: number; v: number } =>
            x.r !== null && x.r !== undefined && x.v !== null && x.v !== undefined
        )
        .sort((a, b) => a.r - b.r)
        .map((x) => ({
          color: countriesMeta[x.iso3]?.color || "#4e6a7e",
          label: `#${x.r} ${countryLabel(countriesMeta, x.iso3, lang)}`,
          value: formatValue(x.v, data.format, data.decimals),
          bold: x.iso3 === "ETH",
        }));
      drawMultiTooltipCard(ctx, cx, padL, padT, plotW, years[inspectIdx], cardRows);
    } else {
      const focusIso = countries.includes("ETH") ? "ETH" : countries[0];
      const focusR = ranks[focusIso]?.[inspectIdx];
      const focusVal = sliced.series[focusIso]?.[inspectIdx];
      const valStr =
        focusVal !== null && focusVal !== undefined
          ? formatValue(focusVal, data.format, data.decimals)
          : "—";
      drawFloatingPill(
        ctx,
        cx,
        2,
        padL,
        padL + plotW,
        `${years[inspectIdx]} · ${focusIso} ${focusR ? `#${focusR}` : "—"} (${valStr})`
      );
    }
  }

  return {
    years,
    ranks,
    getIndexForX: (clientX: number) => {
      const rect = canvas.getBoundingClientRect();
      const relX = clientX - rect.left;
      if (years.length <= 1) return 0;
      const t = Math.max(0, Math.min(1, (relX - padL) / plotW));
      return Math.round(t * (years.length - 1));
    },
  };
}
