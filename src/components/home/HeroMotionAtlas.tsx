"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FONT_SANS, FONT_SERIF, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { formatValue } from "@/lib/format";
import type { CountriesMap, IndicatorPayload, Language } from "@/lib/types";

export type AtlasLens = "wealth-health" | "power-digital";

interface HeroMotionAtlasProps {
  lens: AtlasLens;
  years: number[];
  activeYearIdx: number;
  countriesMeta: CountriesMap;
  lang: Language;
  gdpPcap: IndicatorPayload;
  lifeExp: IndicatorPayload;
  pop: IndicatorPayload;
  elec: IndicatorPayload;
  internet: IndicatorPayload;
}

interface BubbleNode {
  iso3: string;
  name: string;
  x: number;
  y: number;
  r: number;
  xVal: number;
  yVal: number;
  popVal: number | null;
  color: string;
}

const CORE_ISOS = ["ETH", "KEN", "RWA", "TZA", "UGA"] as const;

interface LabelBox {
  iso3: string;
  text: string;
  color: string;
  bold: boolean;
  anchorX: number;
  anchorY: number;
  r: number;
  lx: number;
  ly: number;
  w: number;
  h: number;
}

function resolveBubbleLabels(
  boxes: LabelBox[],
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): LabelBox[] {
  // Initial placement: prefer right of orb unless near right edge
  const placed = boxes.map((b) => {
    const placeLeft = b.anchorX + b.r + 8 + b.w > maxX;
    const lx = placeLeft ? b.anchorX - b.r - 8 - b.w : b.anchorX + b.r + 8;
    const ly = Math.max(minY, Math.min(maxY - b.h, b.anchorY - b.h / 2));
    return { ...b, lx, ly };
  });

  // Iterative vertical/horizontal repulsion to guarantee zero overlap between labels & orbs
  for (let iter = 0; iter < 40; iter += 1) {
    let moved = false;
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i];
        const b = placed[j];
        const padX = 6;
        const padY = 4;
        const overlapX = a.lx < b.lx + b.w + padX && a.lx + a.w + padX > b.lx;
        const overlapY = a.ly < b.ly + b.h + padY && a.ly + a.h + padY > b.ly;
        if (overlapX && overlapY) {
          const push = (a.ly + a.h / 2 <= b.ly + b.h / 2 ? -1 : 1) * 3.5;
          a.ly += push;
          b.ly -= push;
          moved = true;
        }
      }

      // Also nudge away from other orbs
      const self = placed[i];
      for (const other of placed) {
        if (other.iso3 === self.iso3) continue;
        const cx = Math.max(self.lx, Math.min(other.anchorX, self.lx + self.w));
        const cy = Math.max(self.ly, Math.min(other.anchorY, self.ly + self.h));
        const dist = Math.hypot(other.anchorX - cx, other.anchorY - cy);
        if (dist < other.r + 4) {
          self.ly += self.ly + self.h / 2 <= other.anchorY ? -4 : 4;
          moved = true;
        }
      }

      self.lx = Math.max(minX, Math.min(maxX - self.w, self.lx));
      self.ly = Math.max(minY, Math.min(maxY - self.h, self.ly));
    }
    if (!moved) break;
  }

  return placed;
}

export function HeroMotionAtlas({
  lens,
  years,
  activeYearIdx,
  countriesMeta,
  lang,
  gdpPcap,
  lifeExp,
  pop,
  elec,
  internet,
}: HeroMotionAtlasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const nodesRef = useRef<BubbleNode[]>([]);
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const [resizeTick, setResizeTick] = useState(0);

  const xPayload = lens === "wealth-health" ? gdpPcap : elec;
  const yPayload = lens === "wealth-health" ? lifeExp : internet;
  const isLogX = lens === "wealth-health";

  const getVal = useCallback(
    (payload: IndicatorPayload, iso3: string, year: number): number | null => {
      const idx = payload.years.indexOf(year);
      if (idx < 0) return null;
      const v = payload.series[iso3]?.[idx];
      return v === null || v === undefined ? null : v;
    },
    []
  );

  // Tight bounds around the 5 core East African nations so bubbles spread across the full canvas
  const bounds = useMemo(() => {
    const xVals: number[] = [];
    const yVals: number[] = [];
    const popVals: number[] = [];

    for (const yr of years) {
      for (const iso3 of CORE_ISOS) {
        const xv = getVal(xPayload, iso3, yr);
        const yv = getVal(yPayload, iso3, yr);
        const pv = getVal(pop, iso3, yr);
        if (xv !== null && yv !== null) {
          if (!isLogX || xv > 0) xVals.push(xv);
          yVals.push(yv);
        }
        if (pv !== null && pv > 0) popVals.push(pv);
      }
    }

    const minPop = popVals.length ? Math.min(...popVals) : 8e6;
    const maxPop = popVals.length ? Math.max(...popVals) : 1.4e8;

    if (isLogX) {
      const minLog = Math.log10(Math.max(110, Math.min(...xVals) * 0.88));
      const maxLog = Math.log10(Math.max(2400, Math.max(...xVals) * 1.15));
      const yScale = niceScale(Math.min(...yVals) - 2, Math.max(...yVals) + 2, 4);
      const xTicks = [150, 300, 600, 1200, 2400].filter(
        (t) => Math.log10(t) >= minLog - 0.04 && Math.log10(t) <= maxLog + 0.04
      );
      return { minLog, maxLog, xTicks, yScale, minPop, maxPop };
    }

    const xScale = niceScale(0, Math.min(100, Math.max(85, ...xVals)), 5);
    const yScale = niceScale(0, Math.max(40, ...yVals) + 3, 4);
    return { xScale, yScale, minPop, maxPop };
  }, [years, getVal, xPayload, yPayload, pop, isLogX]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => setResizeTick((t) => t + 1), 100);
    };
    window.addEventListener("resize", onResize);
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const stageEl = stageRef.current;
    if (!canvas || !stageEl || years.length === 0) return;

    const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl);
    const isMobile = w < 520;
    const padL = isMobile ? 34 : 54;
    const padR = isMobile ? 12 : 24;
    const padT = isMobile ? 28 : 20;
    const padB = 42;
    const plotW = Math.max(100, w - padL - padR);
    const plotH = Math.max(100, h - padT - padB);

    const xFor = (v: number): number => {
      if (
        isLogX &&
        "minLog" in bounds &&
        bounds.minLog !== undefined &&
        bounds.maxLog !== undefined
      ) {
        const lv = Math.log10(Math.max(1, v));
        return padL + ((lv - bounds.minLog) / (bounds.maxLog - bounds.minLog || 1)) * plotW;
      }
      if ("xScale" in bounds && bounds.xScale) {
        return (
          padL +
          ((v - bounds.xScale.min) / (bounds.xScale.max - bounds.xScale.min || 1)) *
            plotW
        );
      }
      return padL;
    };

    const yFor = (v: number): number => {
      const ys = bounds.yScale;
      return padT + plotH - ((v - ys.min) / (ys.max - ys.min || 1)) * plotH;
    };

    const rForPop = (p: number | null): number => {
      if (!p || p <= 0) return 9;
      const minR = isMobile ? 7 : 8;
      const maxR = isMobile ? 16 : 20;
      const t = Math.sqrt(p / bounds.maxPop);
      return minR + t * (maxR - minR);
    };

    // Subtle horizontal rules only (no vertical grid clutter)
    ctx.font = `500 11px ${FONT_SANS}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    for (const t of bounds.yScale.ticks) {
      const y = yFor(t);
      ctx.strokeStyle = "#e5eff6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();

      ctx.fillStyle = "#4e6a7e";
      ctx.fillText(
        lens === "wealth-health" ? `${Math.round(t)}` : `${Math.round(t)}%`,
        padL - 10,
        y
      );
    }

    // X-axis tick labels
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    const xTicks =
      isLogX && "xTicks" in bounds && bounds.xTicks
        ? bounds.xTicks
        : "xScale" in bounds && bounds.xScale
          ? bounds.xScale.ticks
          : [];
    for (const t of xTicks) {
      const x = xFor(t);
      ctx.fillStyle = "#4e6a7e";
      ctx.fillText(
        lens === "wealth-health" ? `$${t.toLocaleString("en-US")}` : `${t}%`,
        x,
        padT + plotH + 10
      );
    }

    // Axis captions
    ctx.fillStyle = "#7a95a8";
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(
      lens === "wealth-health"
        ? "GDP per capita (US$, log scale) →"
        : "Access to electricity (% of pop.) →",
      padL + plotW,
      h - 2
    );

    const yCaption =
      lens === "wealth-health" ? "Life expectancy (yrs)" : "Internet users (%)";
    if (isMobile) {
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      ctx.fillText(`↑ ${yCaption}`, padL, 6);
    } else {
      ctx.save();
      ctx.translate(12, padT + 4);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillText(`${yCaption} →`, 0, 0);
      ctx.restore();
    }

    const activeYear = years[activeYearIdx];

    // Restrained year watermark in bottom-right
    ctx.save();
    ctx.fillStyle = "#edf5fb";
    ctx.font = `600 ${isMobile ? 56 : 96}px ${FONT_SERIF}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(String(activeYear), padL + plotW - 6, padT + plotH - 4);
    ctx.restore();

    // Collect trails & current positions for the 5 core countries
    const entries = CORE_ISOS.map((iso3) => {
      const meta = countriesMeta[iso3];
      if (!meta) return null;
      const trailPts: { x: number; y: number; yr: number; xv: number; yv: number }[] = [];
      for (let i = 0; i <= activeYearIdx; i += 1) {
        const yr = years[i];
        const xv = getVal(xPayload, iso3, yr);
        const yv = getVal(yPayload, iso3, yr);
        if (xv !== null && yv !== null && (!isLogX || xv > 0)) {
          trailPts.push({ x: xFor(xv), y: yFor(yv), yr, xv, yv });
        }
      }
      if (trailPts.length === 0) return null;
      const head = trailPts[trailPts.length - 1];
      const popVal = getVal(pop, iso3, head.yr);
      const r = rForPop(popVal);
      const name = lang === "am" && meta.amharic ? meta.amharic : meta.name;
      return { iso3, meta, name, trailPts, head, popVal, r };
    }).filter((x): x is NonNullable<typeof x> => x !== null);

    // Draw trail ONLY for Ethiopia by default, plus whichever country is hovered
    for (const item of entries) {
      const showTrail = item.iso3 === "ETH" || item.iso3 === hoveredIso;
      if (!showTrail || item.trailPts.length < 2) continue;

      ctx.save();
      for (let i = 1; i < item.trailPts.length; i += 1) {
        const p0 = item.trailPts[i - 1];
        const p1 = item.trailPts[i];
        const t = i / (item.trailPts.length - 1);
        ctx.strokeStyle = item.meta.color;
        ctx.globalAlpha = 0.18 + t * 0.72;
        ctx.lineWidth = 1.4 + t * 2.1;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }

      // Hollow start-year ring
      const startPt = item.trailPts[0];
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = item.meta.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(startPt.x, startPt.y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Draw larger bubbles FIRST so smaller neighbors sit cleanly on top (never swallowed!)
    const drawOrder = [...entries].sort((a, b) => {
      if (a.iso3 === hoveredIso) return 1;
      if (b.iso3 === hoveredIso) return -1;
      return b.r - a.r;
    });

    const drawnNodes: BubbleNode[] = [];
    for (const item of drawOrder) {
      const isEth = item.iso3 === "ETH";
      const isHovered = item.iso3 === hoveredIso;
      const dimmed = Boolean(hoveredIso && !isHovered && !isEth);

      ctx.save();
      if (isEth || isHovered) {
        ctx.fillStyle = "rgba(223, 242, 254, 0.85)";
        ctx.beginPath();
        ctx.arc(item.head.x, item.head.y, item.r + 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.globalAlpha = dimmed ? 0.35 : isEth || isHovered ? 0.96 : 0.88;
      ctx.fillStyle = item.meta.color;
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = isEth || isHovered ? 2.5 : 2;
      ctx.beginPath();
      ctx.arc(item.head.x, item.head.y, item.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      drawnNodes.push({
        iso3: item.iso3,
        name: item.name,
        x: item.head.x,
        y: item.head.y,
        r: item.r,
        xVal: item.head.xv,
        yVal: item.head.yv,
        popVal: item.popVal,
        color: item.meta.color,
      });
    }

    nodesRef.current = drawnNodes;

    // Collision-free labels for all 5 countries
    const labelBoxes: LabelBox[] = drawnNodes.map((n) => {
      const isEth = n.iso3 === "ETH";
      ctx.font = `${isEth ? "700" : "600"} 12px ${FONT_SANS}`;
      const tw = ctx.measureText(n.name).width;
      return {
        iso3: n.iso3,
        text: n.name,
        color: isEth ? "#144b6e" : "#0c2638",
        bold: isEth,
        anchorX: n.x,
        anchorY: n.y,
        r: n.r,
        lx: 0,
        ly: 0,
        w: tw + 4,
        h: 16,
      };
    });

    const resolved = resolveBubbleLabels(
      labelBoxes,
      padL + 4,
      padL + plotW - 4,
      padT + 2,
      padT + plotH - 6
    );

    for (const lbl of resolved) {
      const dimmed = Boolean(hoveredIso && lbl.iso3 !== hoveredIso && lbl.iso3 !== "ETH");
      const labelCenterX = lbl.lx + lbl.w / 2;
      const labelCenterY = lbl.ly + lbl.h / 2;
      const dist = Math.hypot(labelCenterX - lbl.anchorX, labelCenterY - lbl.anchorY);

      ctx.save();
      ctx.globalAlpha = dimmed ? 0.45 : 1;
      if (dist > lbl.r + lbl.w / 2 + 10) {
        ctx.strokeStyle = "#b2cde0";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lbl.anchorX, lbl.anchorY);
        ctx.lineTo(
          lbl.lx > lbl.anchorX ? lbl.lx - 2 : lbl.lx + lbl.w + 2,
          labelCenterY
        );
        ctx.stroke();
      }

      ctx.font = `${lbl.bold ? "700" : "600"} 12px ${FONT_SANS}`;
      ctx.fillStyle = lbl.color;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl.text, lbl.lx + 2, labelCenterY);
      ctx.restore();
    }

    // Hover tooltip card inside canvas
    if (hoveredIso) {
      const node = drawnNodes.find((n) => n.iso3 === hoveredIso);
      if (node) {
        const xStr =
          lens === "wealth-health"
            ? formatValue(node.xVal, "currency_usd", 0)
            : formatValue(node.xVal, "percent", 1);
        const yStr =
          lens === "wealth-health"
            ? `${node.yVal.toFixed(1)} yrs`
            : formatValue(node.yVal, "percent", 1);
        const pStr = node.popVal ? formatValue(node.popVal, "compact", 1) : "—";

        const line1 = `${node.name} (${activeYear})`;
        const line2 =
          lens === "wealth-health"
            ? `GDP/cap: ${xStr} · Life exp: ${yStr}`
            : `Power: ${xStr} · Internet: ${yStr}`;
        const line3 = `Population: ${pStr}`;

        ctx.save();
        ctx.font = `600 11.5px ${FONT_SANS}`;
        const cardW =
          Math.max(
            ctx.measureText(line1).width,
            ctx.measureText(line2).width,
            ctx.measureText(line3).width
          ) + 24;
        const cardH = 66;
        const tx = Math.min(padL + plotW - cardW, Math.max(padL, node.x - cardW / 2));
        const ty =
          node.y - node.r - cardH - 12 >= padT
            ? node.y - node.r - cardH - 12
            : Math.min(padT + plotH - cardH, node.y + node.r + 12);

        ctx.fillStyle = "rgba(12, 38, 56, 0.95)";
        ctx.beginPath();
        ctx.roundRect(tx, ty, cardW, cardH, 10);
        ctx.fill();

        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillStyle = "#dff2fe";
        ctx.font = `700 12px ${FONT_SANS}`;
        ctx.fillText(line1, tx + 12, ty + 10);

        ctx.fillStyle = "#ffffff";
        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.fillText(line2, tx + 12, ty + 29);
        ctx.fillStyle = "#b2cde0";
        ctx.fillText(line3, tx + 12, ty + 45);
        ctx.restore();
      }
    }
  }, [
    lens,
    years,
    activeYearIdx,
    countriesMeta,
    lang,
    getVal,
    xPayload,
    yPayload,
    pop,
    isLogX,
    bounds,
    hoveredIso,
    resizeTick,
  ]);

  const handlePointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;

    let best: string | null = null;
    let bestD = Infinity;
    for (const node of nodesRef.current) {
      const d = Math.hypot(node.x - px, node.y - py);
      if (d <= Math.max(22, node.r + 10) && d < bestD) {
        bestD = d;
        best = node.iso3;
      }
    }
    if (best !== hoveredIso) setHoveredIso(best);
  };

  return (
    <div
      ref={stageRef}
      className="relative h-[290px] w-full sm:h-[420px] lg:h-[480px] touch-pan-y"
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Interactive East Africa motion bubble-trail atlas"
        onPointerDown={(e) => handlePointer(e.clientX, e.clientY)}
        onPointerMove={(e) => handlePointer(e.clientX, e.clientY)}
        onPointerLeave={() => setHoveredIso(null)}
        className="block h-full w-full cursor-crosshair"
      />
    </div>
  );
}
