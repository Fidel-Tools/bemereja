import { formatValue } from "../format";
import {
  countryLabel,
  FONT_SANS,
  FONT_SERIF,
  niceScale,
  setupHiDpiCanvas,
  type ChartHitModel,
  type ChartRenderOptions,
  type HitNode,
} from "./utils";

/**
 * View 2: Radial Pulse — Polar comparison around a central Sun-Disc year ring.
 */
export function renderRadialChart({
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

  const yearIdx =
    activeYearIdx !== null
      ? activeYearIdx
      : Math.max(0, Math.min(years.length - 1, Math.round(progress * (years.length - 1))));
  const activeYear = years[yearIdx];

  const allVals = countries
    .flatMap((c) => sliced.series[c] || [])
    .filter((v): v is number => v !== null && v !== undefined);
  if (allVals.length === 0) return null;

  let minV = Math.min(...allVals);
  const maxV = Math.max(...allVals);
  if (minV > 0) minV = 0;
  const scale = niceScale(minV, maxV, 4);

  const cx = w / 2;
  const cy = h / 2 + 6;
  const outerR = Math.min(w, h) * (isMobile ? 0.34 : 0.37);
  const innerR = outerR * 0.35;
  const rFor = (v: number) =>
    innerR +
    ((Math.max(scale.min, v) - scale.min) / (scale.max - scale.min || 1)) * (outerR - innerR);

  const nRays = Math.max(1, countries.length);
  const tickAngle = nRays === 1 ? -Math.PI / 2 + Math.PI / 3 : -Math.PI / 2 - Math.PI / nRays;
  const tickCos = Math.cos(tickAngle);
  const tickSin = Math.sin(tickAngle);

  // Concentric reference rings
  ctx.save();
  ctx.font = `500 10.5px ${FONT_SANS}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  scale.ticks.forEach((t, idx) => {
    const r = rFor(t);
    ctx.strokeStyle = idx === 0 ? "#b2cde0" : "#d4e4f0";
    ctx.lineWidth = idx === 0 ? 1.2 : 0.85;
    ctx.setLineDash(idx === 0 ? [] : [3, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    if (idx > 0 && idx < scale.ticks.length) {
      ctx.setLineDash([]);
      const lbl = formatValue(t, data.format, data.decimals);
      const tx = cx + tickCos * r;
      const ty = cy + tickSin * r;
      const lw = ctx.measureText(lbl).width + 8;
      ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
      ctx.fillRect(tx - lw / 2, ty - 7, lw, 14);
      ctx.fillStyle = "#4e6a7e";
      ctx.fillText(lbl, tx, ty);
    }
  });
  ctx.restore();

  // Ice-mist center readout
  ctx.save();
  ctx.fillStyle = "#f4f9fd";
  ctx.beginPath();
  ctx.arc(cx, cy, innerR - 4, 0, Math.PI * 2);
  ctx.fill();

  const ethVal = sliced.series.ETH?.[yearIdx];
  ctx.fillStyle = "#0c2638";
  ctx.font = `600 ${isMobile ? 22 : 28}px ${FONT_SERIF}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(activeYear), cx, cy - (ethVal !== null && ethVal !== undefined ? 10 : 0));

  if (ethVal !== null && ethVal !== undefined) {
    ctx.fillStyle = "#144b6e";
    ctx.font = `700 ${isMobile ? 12 : 13.5}px ${FONT_SANS}`;
    ctx.fillText(`ETH ${formatValue(ethVal, data.format, data.decimals)}`, cx, cy + 14);
  }
  ctx.restore();

  const hitNodes: HitNode[] = [];
  const n = countries.length;
  countries.forEach((iso3, i) => {
    const meta = countriesMeta[iso3];
    if (!meta) return;
    const isEth = iso3 === "ETH";
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const firstVal = (sliced.series[iso3] || []).find((v) => v !== null && v !== undefined);
    const curVal = sliced.series[iso3]?.[yearIdx];

    if (curVal === null || curVal === undefined) {
      ctx.strokeStyle = "#d4e4f0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx + cos * innerR, cy + sin * innerR);
      ctx.lineTo(cx + cos * outerR, cy + sin * outerR);
      ctx.stroke();
      return;
    }

    const rTip = rFor(curVal);
    const x0 = cx + cos * innerR;
    const y0 = cy + sin * innerR;
    const xTip = cx + cos * rTip;
    const yTip = cy + sin * rTip;

    if (isEth) {
      const halfAngle = Math.min(0.24, Math.PI / Math.max(4, n * 1.4));
      ctx.save();
      ctx.fillStyle = "rgba(20, 75, 110, 0.12)";
      ctx.beginPath();
      ctx.arc(cx, cy, rTip, angle - halfAngle, angle + halfAngle);
      ctx.arc(cx, cy, innerR, angle + halfAngle, angle - halfAngle, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = isEth ? 4.5 : 3;
    ctx.lineCap = "round";
    ctx.globalAlpha = isEth ? 1 : 0.85;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(xTip, yTip);
    ctx.stroke();
    ctx.restore();

    if (firstVal !== undefined && firstVal !== null) {
      const rStart = rFor(firstVal);
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx + cos * rStart, cy + sin * rStart, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = meta.color;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(xTip, yTip, isEth ? 8 : 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const lblR = Math.max(rTip, outerR * 0.72) + (isMobile ? 16 : 22);
    const lx = cx + cos * lblR;
    const ly = cy + sin * lblR;
    ctx.save();
    ctx.font = `${isEth ? "700" : "600"} ${isMobile ? 11 : 12.5}px ${FONT_SANS}`;
    ctx.fillStyle = isEth ? "#144b6e" : "#0c2638";
    ctx.textAlign = Math.abs(cos) < 0.25 ? "center" : cos > 0 ? "left" : "right";
    ctx.textBaseline = "middle";
    const valStr = formatValue(curVal, data.format, data.decimals);
    const displayName = isMobile ? iso3 : countryLabel(countriesMeta, iso3, lang);
    ctx.fillText(`${displayName} ${valStr}`, lx, ly);
    ctx.restore();

    hitNodes.push({
      iso3,
      name: countryLabel(countriesMeta, iso3, lang),
      x: xTip,
      y: yTip,
      val: valStr,
      year: activeYear,
    });
  });

  return {
    years,
    findNearestNode: (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      let best: HitNode | null = null;
      let bestD = 36;
      for (const node of hitNodes) {
        const d = Math.hypot(node.x - px, node.y - py);
        if (d < bestD) {
          bestD = d;
          best = node;
        }
      }
      return best;
    },
  };
}
