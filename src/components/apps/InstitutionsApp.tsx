"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Search } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { ExportPopover } from "@/components/explorer/ExportPopover";
import { FONT_SANS, niceScale, setupHiDpiCanvas } from "@/lib/charts/utils";
import { downloadBrandedPng, downloadCsv } from "@/lib/export";
import type { ExportFormat } from "@/lib/types";
import { AppPageShell } from "./AppPageShell";

export interface BankSeriesPoint {
  net_profit_etb_b: number | null;
  assets_etb_b: number | null;
  revenue_etb_b: number | null;
}

export interface BankRecord {
  slug: string;
  name: string;
  type: string;
  founded: number | null;
  esx_ticker: string | null;
  latest_ec: string | null;
  latest_gregorian: string | null;
  latest_net_profit_etb_b: number | null;
  latest_assets_etb_b: number | null;
  latest_revenue_etb_b: number | null;
  yoy_profit_pct: number | null;
  years_reported: number;
  series: Record<string, BankSeriesPoint>;
}

export interface BudgetRecord {
  ec: string;
  gregorian: string;
  in_progress: boolean;
  expenditure_etb_b: number | null;
  revised_expenditure_etb_b: number | null;
  revenue_etb_b: number | null;
  deficit_etb_b: number | null;
  fx_etb_per_usd: number;
  debt_pct_gdp: number | null;
  domestic_debt_etb_b: number | null;
  external_debt_usd_b: number | null;
  debt_as_of: string | null;
}

export interface InstitutionsDataset {
  country: string;
  source: string;
  source_url: string;
  updated_at: string;
  fx_rates: Record<string, { gregorian: string; etb_per_usd: number; note: string }>;
  fiscal_years: string[];
  banks: BankRecord[];
  budgets: BudgetRecord[];
}

type InstTab = "banks-series" | "banks-latest" | "budget";
type BankMetric = "net_profit_etb_b" | "assets_etb_b";
type CurrencyMode = "etb" | "usd";
type SortMode = "profit" | "assets" | "yoy";

interface BanksHoverState {
  idx: number;
  nearestSlug: string | null;
  x: number;
  y: number;
  stageW: number;
  stageH: number;
}

interface BudgetHoverState {
  idx: number;
  x: number;
  y: number;
  stageW: number;
  stageH: number;
}

const BANK_PALETTE = [
  "#144b6e",
  "#2d7fb8",
  "#0f766e",
  "#b45309",
  "#4338ca",
  "#9d174d",
  "#4e6a7e",
];

const MAX_SELECTED_BANKS = 7;

function formatEcLabel(ec: string): string {
  return ec.replace("EC", " EC");
}

function shortBankName(name: string): string {
  return name
    .replace("Commercial Bank of Ethiopia", "CBE")
    .replace(" Cooperative Bank of Oromia", "Coop Bank Oromia")
    .replace("Development Bank of Ethiopia", "DBE")
    .replace("Addis International Bank", "Addis Int'l");
}

function formatMoneyFromEtbB(
  etbBillions: number | null,
  ec: string | null | undefined,
  currency: CurrencyMode,
  fxRates: InstitutionsDataset["fx_rates"],
  decimals = 1
): string {
  if (etbBillions === null || !Number.isFinite(etbBillions)) return "—";
  if (currency === "etb") {
    if (Math.abs(etbBillions) >= 1000) {
      return `${(etbBillions / 1000).toFixed(2)}T ETB`;
    }
    return `${etbBillions.toFixed(decimals)}B ETB`;
  }
  const fx = (ec && fxRates[ec]?.etb_per_usd) || 154.0;
  const usdBillions = etbBillions / fx;
  if (Math.abs(usdBillions) < 1) {
    return `$${Math.round(usdBillions * 1000)}M`;
  }
  return `$${usdBillions.toFixed(usdBillions >= 10 ? 1 : 2)}B`;
}

function convertEtbB(
  etbBillions: number | null,
  ec: string,
  currency: CurrencyMode,
  fxRates: InstitutionsDataset["fx_rates"]
): number | null {
  if (etbBillions === null || !Number.isFinite(etbBillions)) return null;
  if (currency === "etb") return etbBillions;
  const fx = fxRates[ec]?.etb_per_usd || 154.0;
  return etbBillions / fx;
}

function getBanksPlotGeometry(
  w: number,
  h: number,
  years: string[],
  selectedBanks: BankRecord[],
  bankMetric: BankMetric,
  currency: CurrencyMode,
  fxRates: InstitutionsDataset["fx_rates"]
) {
  const isMobile = w < 520;
  const padL = isMobile ? 48 : 64;
  const padR = isMobile ? 16 : 128;
  const padT = 26;
  const padB = 34;
  const plotW = Math.max(80, w - padL - padR);
  const plotH = Math.max(80, h - padT - padB);

  const vals: number[] = [];
  for (const b of selectedBanks) {
    for (const ec of years) {
      const v = convertEtbB(b.series[ec]?.[bankMetric] ?? null, ec, currency, fxRates);
      if (v !== null) vals.push(v);
    }
  }
  const minV = Math.min(0, ...(vals.length ? vals : [0]));
  const maxV = Math.max(0.5, ...(vals.length ? vals : [1])) * 1.08;
  const scale = niceScale(minV, maxV, 5);

  const xFor = (idx: number) =>
    padL + (idx / Math.max(1, years.length - 1)) * plotW;
  const yFor = (v: number) =>
    padT + plotH - ((v - scale.min) / (scale.max - scale.min || 1)) * plotH;

  return { isMobile, padL, padR, padT, padB, plotW, plotH, scale, xFor, yFor };
}

function getBudgetPlotGeometry(
  w: number,
  h: number,
  budgets: BudgetRecord[],
  currency: CurrencyMode,
  fxRates: InstitutionsDataset["fx_rates"]
) {
  const isMobile = w < 520;
  const padL = isMobile ? 48 : 64;
  const padR = isMobile ? 16 : 28;
  const padT = 36;
  const padB = 38;
  const plotW = Math.max(80, w - padL - padR);
  const plotH = Math.max(80, h - padT - padB);

  const vals: number[] = [];
  for (const r of budgets) {
    const exp = convertEtbB(r.expenditure_etb_b, r.ec, currency, fxRates);
    const rev = convertEtbB(r.revenue_etb_b, r.ec, currency, fxRates);
    if (exp !== null) vals.push(exp);
    if (rev !== null) vals.push(rev);
  }
  const scale = niceScale(0, Math.max(...vals, 1) * 1.1, 5);
  const slotW = plotW / Math.max(1, budgets.length);
  const yFor = (v: number) =>
    padT + plotH - ((v - scale.min) / (scale.max - scale.min || 1)) * plotH;

  return { isMobile, padL, padR, padT, padB, plotW, plotH, slotW, scale, yFor };
}

export function InstitutionsApp({ data }: { data: InstitutionsDataset }) {
  const { lang } = useLanguage();
  const [tab, setTab] = useState<InstTab>("banks-series");
  const [currency, setCurrency] = useState<CurrencyMode>("etb");
  const [bankMetric, setBankMetric] = useState<BankMetric>("net_profit_etb_b");
  const [sortMode, setSortMode] = useState<SortMode>("profit");
  const [bankQuery, setBankQuery] = useState<string>("");
  const [tableQuery, setTableQuery] = useState<string>("");
  const [chipHoverSlug, setChipHoverSlug] = useState<string | null>(null);

  const multiYearBanks = useMemo(
    () => data.banks.filter((b) => b.years_reported >= 2),
    [data.banks]
  );

  const top5PrivateSlugs = useMemo(
    () =>
      data.banks
        .filter((b) => b.years_reported >= 3 && b.slug !== "cbe")
        .slice(0, 5)
        .map((b) => b.slug),
    [data.banks]
  );

  const [selectedSlugs, setSelectedSlugs] = useState<string[]>(() => top5PrivateSlugs);
  const [banksHover, setBanksHover] = useState<BanksHoverState | null>(null);
  const [budgetHover, setBudgetHover] = useState<BudgetHoverState | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const toggleBankSlug = (slug: string) => {
    setSelectedSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.length > 1 ? prev.filter((s) => s !== slug) : prev;
      }
      if (prev.length >= MAX_SELECTED_BANKS) return prev;
      return [...prev, slug];
    });
  };

  const cbeIncluded = selectedSlugs.includes("cbe");
  const atSelectionLimit = selectedSlugs.length >= MAX_SELECTED_BANKS;

  const selectedBanks = useMemo(
    () =>
      selectedSlugs
        .map((s) => data.banks.find((b) => b.slug === s))
        .filter((b): b is BankRecord => Boolean(b)),
    [selectedSlugs, data.banks]
  );

  const colorForSlug = useMemo(() => {
    const map = new Map<string, string>();
    selectedSlugs.forEach((s, i) => {
      map.set(s, BANK_PALETTE[i % BANK_PALETTE.length]);
    });
    return map;
  }, [selectedSlugs]);

  const filteredSelectorBanks = useMemo(() => {
    const q = bankQuery.trim().toLowerCase();
    if (!q) return multiYearBanks;
    return multiYearBanks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        (b.esx_ticker && b.esx_ticker.toLowerCase().includes(q))
    );
  }, [multiYearBanks, bankQuery]);

  // Visible fiscal years for selected banks
  const activeFiscalYears = useMemo(() => {
    const yrs = data.fiscal_years.filter((ec) =>
      selectedBanks.some(
        (b) =>
          b.series[ec]?.[bankMetric] !== null &&
          b.series[ec]?.[bankMetric] !== undefined
      )
    );
    return yrs.length ? yrs : data.fiscal_years;
  }, [data.fiscal_years, selectedBanks, bankMetric]);

  // Bank KPI summaries
  const bankKpis = useMemo(() => {
    const top = data.banks[0];
    const totalProfitEtb = data.banks.reduce(
      (acc, b) => acc + (b.latest_net_profit_etb_b ?? 0),
      0
    );
    const totalProfitUsd = data.banks.reduce((acc, b) => {
      const fx = (b.latest_ec && data.fx_rates[b.latest_ec]?.etb_per_usd) || 154.0;
      return acc + (b.latest_net_profit_etb_b ?? 0) / fx;
    }, 0);
    return {
      top,
      totalProfitText:
        currency === "etb"
          ? `${totalProfitEtb.toFixed(1)}B ETB`
          : `$${totalProfitUsd.toFixed(2)}B`,
      count: data.banks.length,
      multiCount: multiYearBanks.length,
    };
  }, [data.banks, data.fx_rates, currency, multiYearBanks.length]);

  // Budget KPI summaries
  const budgetKpis = useMemo(() => {
    const b2019 = data.budgets[data.budgets.length - 1];
    const latestDebtPct = [...data.budgets]
      .reverse()
      .find((b) => b.debt_pct_gdp !== null);
    const latestDebtStock = [...data.budgets]
      .reverse()
      .find((b) => b.domestic_debt_etb_b !== null || b.external_debt_usd_b !== null);
    return { b2019, latestDebtPct, latestDebtStock };
  }, [data.budgets]);

  // Sorted 28-bank ranking for Latest Profit tab
  const sortedBanks = useMemo(() => {
    const list = [...data.banks];
    list.sort((a, b) => {
      const getVal = (r: BankRecord) => {
        if (sortMode === "assets") {
          return convertEtbB(r.latest_assets_etb_b, r.latest_ec || "2018EC", currency, data.fx_rates);
        }
        if (sortMode === "yoy") {
          return r.yoy_profit_pct;
        }
        return convertEtbB(r.latest_net_profit_etb_b, r.latest_ec || "2018EC", currency, data.fx_rates);
      };
      const av = getVal(a);
      const bv = getVal(b);
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      return bv - av;
    });
    return list;
  }, [data.banks, data.fx_rates, sortMode, currency]);

  const filteredTableBanks = useMemo(() => {
    const q = tableQuery.trim().toLowerCase();
    if (!q) return sortedBanks;
    return sortedBanks.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        (b.esx_ticker && b.esx_ticker.toLowerCase().includes(q))
    );
  }, [sortedBanks, tableQuery]);

  const renderBanksCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const years = activeFiscalYears;
      const { isMobile, padL, padT, plotW, plotH, scale, xFor, yFor } =
        getBanksPlotGeometry(
          w,
          h,
          years,
          selectedBanks,
          bankMetric,
          currency,
          data.fx_rates
        );

      // Grid lines & Y axis
      ctx.font = `500 11px ${FONT_SANS}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const t of scale.ticks) {
        const y = yFor(t);
        ctx.strokeStyle = t === 0 ? "#c3d8e8" : "#e5eff6";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#4e6a7e";
        const label =
          currency === "etb"
            ? t >= 1000
              ? `${(t / 1000).toFixed(1)}T`
              : `${Number(t.toFixed(1))}B`
            : `$${t >= 1 ? `${Number(t.toFixed(1))}B` : `${Math.round(t * 1000)}M`}`;
        ctx.fillText(label, padL - 8, y);
      }

      // X axis EC labels
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      const step = isMobile
        ? Math.max(2, Math.ceil(years.length / 4))
        : Math.max(1, Math.ceil(years.length / 7));
      years.forEach((ec, idx) => {
        if (idx === 0 || idx === years.length - 1 || idx % step === 0) {
          ctx.fillStyle = banksHover?.idx === idx ? "#0c2638" : "#4e6a7e";
          ctx.font = `${banksHover?.idx === idx ? "700" : "500"} 11px ${FONT_SANS}`;
          ctx.fillText(formatEcLabel(ec), xFor(idx), padT + plotH + 10);
        }
      });

      const activeFocusSlug = sizeOverride
        ? null
        : chipHoverSlug ?? banksHover?.nearestSlug ?? null;

      // Draw each selected bank, breaking lines cleanly at null gaps
      const endLabels: { x: number; y: number; text: string; color: string; bold: boolean }[] = [];
      selectedBanks.forEach((bank, sIdx) => {
        const color = BANK_PALETTE[sIdx % BANK_PALETTE.length];
        const isFocused = activeFocusSlug === bank.slug;
        const dimmed = activeFocusSlug !== null && !isFocused;

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.3 : 1;
        ctx.strokeStyle = color;
        ctx.lineWidth = isFocused ? 3.2 : 2.1;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        let inSegment = false;
        let lastX = 0;
        let lastY = 0;
        let lastVal: number | null = null;
        ctx.beginPath();
        years.forEach((ec, i) => {
          const v = convertEtbB(bank.series[ec]?.[bankMetric] ?? null, ec, currency, data.fx_rates);
          if (v === null) {
            inSegment = false;
            return;
          }
          const x = xFor(i);
          const y = yFor(v);
          if (!inSegment) {
            ctx.moveTo(x, y);
            inSegment = true;
          } else {
            ctx.lineTo(x, y);
          }
          lastX = x;
          lastY = y;
          lastVal = v;
        });
        ctx.stroke();

        // Data points
        years.forEach((ec, i) => {
          const v = convertEtbB(bank.series[ec]?.[bankMetric] ?? null, ec, currency, data.fx_rates);
          if (v === null) return;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(xFor(i), yFor(v), isFocused ? 3.5 : 2.6, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        if (lastVal !== null && !isMobile) {
          endLabels.push({
            x: lastX + 8,
            y: lastY,
            text: shortBankName(bank.name).replace(/ Bank$/, ""),
            color,
            bold: isFocused,
          });
        }
      });

      // Resolve vertical collisions for end labels
      endLabels.sort((a, b) => a.y - b.y);
      for (let i = 1; i < endLabels.length; i += 1) {
        if (endLabels[i].y - endLabels[i - 1].y < 15) {
          endLabels[i].y = endLabels[i - 1].y + 15;
        }
      }
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      for (const lbl of endLabels) {
        ctx.save();
        ctx.globalAlpha =
          activeFocusSlug !== null && !lbl.bold ? 0.45 : 1;
        ctx.font = `${lbl.bold ? "700" : "600"} 11px ${FONT_SANS}`;
        ctx.fillStyle = lbl.color;
        ctx.fillText(lbl.text, lbl.x, lbl.y);
        ctx.restore();
      }

      // Vertical hover crosshair + point markers (no cramped canvas pill!)
      if (!sizeOverride && banksHover !== null && banksHover.idx < years.length) {
        const ec = years[banksHover.idx];
        const hx = xFor(banksHover.idx);
        ctx.strokeStyle = "#144b6e";
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, padT);
        ctx.lineTo(hx, padT + plotH);
        ctx.stroke();
        ctx.setLineDash([]);

        selectedBanks.forEach((bank, sIdx) => {
          const v = convertEtbB(bank.series[ec]?.[bankMetric] ?? null, ec, currency, data.fx_rates);
          if (v === null) return;
          const color = BANK_PALETTE[sIdx % BANK_PALETTE.length];
          const isNearest = banksHover.nearestSlug === bank.slug;
          if (isNearest) {
            ctx.fillStyle = "rgba(20, 75, 110, 0.16)";
            ctx.beginPath();
            ctx.arc(hx, yFor(v), 9, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = color;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(hx, yFor(v), isNearest ? 5.5 : 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        });
      }
    },
    [activeFiscalYears, selectedBanks, bankMetric, currency, data.fx_rates, banksHover, chipHoverSlug]
  );

  const renderBudgetCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      stageEl: HTMLElement | null,
      sizeOverride: { w: number; h: number; dpr?: number } | null = null
    ) => {
      const { ctx, w, h } = setupHiDpiCanvas(canvas, stageEl, sizeOverride);
      const rows = data.budgets;
      const { isMobile, padL, padR, padT, plotW, plotH, slotW, scale, yFor } =
        getBudgetPlotGeometry(w, h, rows, currency, data.fx_rates);

      // Grid lines
      ctx.font = `500 11px ${FONT_SANS}`;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      for (const t of scale.ticks) {
        const y = yFor(t);
        ctx.strokeStyle = t === 0 ? "#c3d8e8" : "#e5eff6";
        ctx.beginPath();
        ctx.moveTo(padL, y);
        ctx.lineTo(padL + plotW, y);
        ctx.stroke();

        ctx.fillStyle = "#4e6a7e";
        const label =
          currency === "etb"
            ? t >= 1000
              ? `${(t / 1000).toFixed(1)}T`
              : `${Math.round(t)}B`
            : `$${t.toFixed(t >= 10 ? 0 : 1)}B`;
        ctx.fillText(label, padL - 8, y);
      }

      // Legend at top right
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const legX = w - padR - 195;
      ctx.fillStyle = "#144b6e";
      ctx.fillRect(legX, 11, 10, 10);
      ctx.fillStyle = "#0c2638";
      ctx.fillText("Expenditure", legX + 15, 16);

      ctx.fillStyle = "#2d7fb8";
      ctx.fillRect(legX + 102, 11, 10, 10);
      ctx.fillStyle = "#0c2638";
      ctx.fillText("Revenue", legX + 117, 16);

      // Grouped bars per EC fiscal year
      rows.forEach((r, idx) => {
        const cx = padL + slotW * (idx + 0.5);
        const bw = Math.min(20, Math.max(7, slotW * 0.32));
        const expV = convertEtbB(r.expenditure_etb_b, r.ec, currency, data.fx_rates);
        const revV = convertEtbB(r.revenue_etb_b, r.ec, currency, data.fx_rates);
        const isHover = !sizeOverride && budgetHover?.idx === idx;

        if (isHover) {
          ctx.fillStyle = "rgba(223, 242, 254, 0.7)";
          ctx.fillRect(cx - slotW * 0.44, padT, slotW * 0.88, plotH);
        }

        if (expV !== null) {
          const yExp = yFor(expV);
          ctx.fillStyle = isHover ? "#0c2638" : r.in_progress ? "#0c2638" : "#144b6e";
          ctx.globalAlpha = r.in_progress && !isHover ? 0.86 : 1;
          ctx.beginPath();
          ctx.roundRect(
            revV !== null ? cx - bw - 1.5 : cx - bw / 2,
            yExp,
            bw,
            padT + plotH - yExp,
            [3, 3, 0, 0]
          );
          ctx.fill();
          ctx.globalAlpha = 1;
        }

        if (revV !== null) {
          const yRev = yFor(revV);
          ctx.fillStyle = isHover ? "#1b6ca8" : "#2d7fb8";
          ctx.beginPath();
          ctx.roundRect(cx + 1.5, yRev, bw, padT + plotH - yRev, [3, 3, 0, 0]);
          ctx.fill();
        }

        ctx.font = `${r.in_progress || isHover ? "700" : "500"} 10.5px ${FONT_SANS}`;
        ctx.fillStyle = r.in_progress || isHover ? "#0c2638" : "#4e6a7e";
        ctx.textAlign = "center";
        ctx.textBaseline = "top";
        if (!isMobile || idx % 2 === 0 || idx === rows.length - 1 || isHover) {
          ctx.fillText(r.ec.replace("EC", ""), cx, padT + plotH + 8);
          if (r.in_progress) {
            ctx.font = `600 9px ${FONT_SANS}`;
            ctx.fillStyle = "#144b6e";
            ctx.fillText("prog.", cx, padT + plotH + 22);
          }
        }
      });
    },
    [data.budgets, data.fx_rates, currency, budgetHover]
  );

  useEffect(() => {
    if (!canvasRef.current || !stageRef.current || tab === "banks-latest") return;
    if (tab === "banks-series") {
      renderBanksCanvas(canvasRef.current, stageRef.current);
    } else {
      renderBudgetCanvas(canvasRef.current, stageRef.current);
    }
  }, [tab, renderBanksCanvas, renderBudgetCanvas]);

  useEffect(() => {
    if (tab === "banks-latest") return;
    let t: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (t) clearTimeout(t);
      t = setTimeout(() => {
        if (!canvasRef.current || !stageRef.current) return;
        if (tab === "banks-series") {
          renderBanksCanvas(canvasRef.current, stageRef.current);
        } else {
          renderBudgetCanvas(canvasRef.current, stageRef.current);
        }
      }, 100);
    };
    window.addEventListener("resize", onResize);
    return () => {
      if (t) clearTimeout(t);
      window.removeEventListener("resize", onResize);
    };
  }, [tab, renderBanksCanvas, renderBudgetCanvas]);

  const handlePointer = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    const relX = ev.clientX - rect.left;
    const relY = ev.clientY - rect.top;

    if (tab === "banks-series") {
      const years = activeFiscalYears;
      const { padL, padT, plotW, plotH, xFor, yFor } = getBanksPlotGeometry(
        w,
        h,
        years,
        selectedBanks,
        bankMetric,
        currency,
        data.fx_rates
      );
      if (relX < padL - 12 || relX > padL + plotW + 12 || relY < padT - 8 || relY > padT + plotH + 20) {
        setBanksHover(null);
        return;
      }
      const clampedX = Math.max(padL, Math.min(padL + plotW, relX));
      const idx = Math.round(((clampedX - padL) / plotW) * Math.max(1, years.length - 1));
      const ec = years[idx];

      // Find the bank curve closest to the cursor Y coordinate at this year
      let nearestSlug: string | null = null;
      let bestDist = Infinity;
      for (const b of selectedBanks) {
        const v = convertEtbB(b.series[ec]?.[bankMetric] ?? null, ec, currency, data.fx_rates);
        if (v === null) continue;
        const d = Math.abs(yFor(v) - relY);
        if (d < bestDist) {
          bestDist = d;
          nearestSlug = b.slug;
        }
      }

      setBanksHover({
        idx,
        nearestSlug,
        x: xFor(idx),
        y: relY,
        stageW: w,
        stageH: h,
      });
    } else if (tab === "budget") {
      const rows = data.budgets;
      const { padL, padT, plotW, plotH, slotW } = getBudgetPlotGeometry(
        w,
        h,
        rows,
        currency,
        data.fx_rates
      );
      if (relX < padL - 6 || relX > padL + plotW + 6 || relY < padT - 8 || relY > padT + plotH + 20) {
        setBudgetHover(null);
        return;
      }
      const clampedX = Math.max(padL, Math.min(padL + plotW - 0.1, relX));
      const idx = Math.max(0, Math.min(rows.length - 1, Math.floor((clampedX - padL) / slotW)));
      setBudgetHover({
        idx,
        x: padL + slotW * (idx + 0.5),
        y: relY,
        stageW: w,
        stageH: h,
      });
    }
  };

  // Precomputed rows for the floating Banks tooltip
  const banksTooltipData = useMemo(() => {
    if (!banksHover) return null;
    const ec = activeFiscalYears[banksHover.idx];
    if (!ec) return null;
    const fxInfo = data.fx_rates[ec];
    const items = selectedBanks
      .map((bank) => {
        const rawEtb = bank.series[ec]?.[bankMetric] ?? null;
        return {
          slug: bank.slug,
          name: shortBankName(bank.name),
          color: colorForSlug.get(bank.slug) || "#144b6e",
          rawEtb,
          primaryText: formatMoneyFromEtbB(rawEtb, ec, currency, data.fx_rates, 2),
          secondaryText: formatMoneyFromEtbB(
            rawEtb,
            ec,
            currency === "etb" ? "usd" : "etb",
            data.fx_rates,
            2
          ),
          isNearest: bank.slug === banksHover.nearestSlug,
        };
      })
      .sort((a, b) => (b.rawEtb ?? -1e9) - (a.rawEtb ?? -1e9));
    return {
      ec,
      gregorian: fxInfo?.gregorian || "",
      fxRate: fxInfo?.etb_per_usd,
      items,
      placeLeft: banksHover.x > banksHover.stageW * 0.54,
      topPx: Math.max(8, Math.min(banksHover.stageH - 180, banksHover.y - 24)),
    };
  }, [banksHover, activeFiscalYears, data.fx_rates, selectedBanks, bankMetric, colorForSlug, currency]);

  const budgetTooltipRecord = budgetHover ? data.budgets[budgetHover.idx] : null;

  const handleExportPng = async (format: ExportFormat) => {
    const offscreen = document.createElement("canvas");
    const size = {
      w: format === "portrait-4-5" ? 1080 : 1180,
      h: format === "portrait-4-5" ? 720 : 680,
      dpr: 1.5,
    };
    if (tab === "budget") {
      renderBudgetCanvas(offscreen, null, size);
      await downloadBrandedPng({
        chartCanvas: offscreen,
        format,
        title: `Ethiopia federal budget (2010–2019 EC)`,
        subtitle: `Proclaimed expenditure & revenue in ${currency === "etb" ? "ETB billions" : "USD (at NBE FY-end rates)"}`,
        kickerText: `2019 EC: ${formatMoneyFromEtbB(
          budgetKpis.b2019?.expenditure_etb_b ?? null,
          "2019EC",
          currency,
          data.fx_rates,
          0
        )}`,
        sourceText: `Source: ${data.source}`,
        filename: `ethiopia-federal-budget-${currency}-${format}.png`,
      });
    } else {
      renderBanksCanvas(offscreen, null, size);
      await downloadBrandedPng({
        chartCanvas: offscreen,
        format,
        title:
          bankMetric === "net_profit_etb_b"
            ? "Ethiopian banks: Net profit over time"
            : "Ethiopian banks: Total assets over time",
        subtitle: `Audited fiscal year series (${currency === "etb" ? "ETB billions" : "USD at NBE FY-end rates"})`,
        kickerText: `${bankKpis.top?.name}: ${formatMoneyFromEtbB(
          bankKpis.top?.latest_net_profit_etb_b ?? null,
          bankKpis.top?.latest_ec,
          currency,
          data.fx_rates
        )}`,
        sourceText: `Source: ${data.source}`,
        filename: `ethiopia-banks-${bankMetric}-${currency}-${format}.png`,
      });
    }
  };

  const handleExportCsv = () => {
    if (tab === "budget") {
      downloadCsv({
        filename: "ethiopia-federal-budget.csv",
        headers: [
          "ec",
          "gregorian",
          "in_progress",
          "expenditure_etb_b",
          "revised_expenditure_etb_b",
          "revenue_etb_b",
          "deficit_etb_b",
          "fx_etb_per_usd",
          "debt_pct_gdp",
        ],
        rows: data.budgets.map((b) => [
          b.ec,
          b.gregorian,
          b.in_progress ? "yes" : "no",
          b.expenditure_etb_b,
          b.revised_expenditure_etb_b,
          b.revenue_etb_b,
          b.deficit_etb_b,
          b.fx_etb_per_usd,
          b.debt_pct_gdp,
        ]),
      });
    } else {
      downloadCsv({
        filename: "ethiopia-banks-financials.csv",
        headers: [
          "slug",
          "name",
          "latest_ec",
          "latest_net_profit_etb_b",
          "latest_assets_etb_b",
          "latest_revenue_etb_b",
          "yoy_profit_pct",
        ],
        rows: data.banks.map((b) => [
          b.slug,
          b.name,
          b.latest_ec,
          b.latest_net_profit_etb_b,
          b.latest_assets_etb_b,
          b.latest_revenue_etb_b,
          b.yoy_profit_pct,
        ]),
      });
    }
  };

  const maxBarValue = useMemo(() => {
    if (sortMode === "yoy") {
      return Math.max(
        1,
        ...sortedBanks.map((b) => Math.abs(b.yoy_profit_pct ?? 0))
      );
    }
    return Math.max(
      0.1,
      ...sortedBanks.map((b) => {
        const raw =
          sortMode === "assets" ? b.latest_assets_etb_b : b.latest_net_profit_etb_b;
        return Math.abs(
          convertEtbB(raw, b.latest_ec || "2018EC", currency, data.fx_rates) ?? 0
        );
      })
    );
  }, [sortedBanks, sortMode, currency, data.fx_rates]);

  const inspectBankFromTable = (b: BankRecord) => {
    if (b.years_reported < 2) return;
    setSelectedSlugs((prev) => {
      if (prev.includes(b.slug)) return prev;
      if (prev.length >= MAX_SELECTED_BANKS) return [...prev.slice(0, -1), b.slug];
      return [...prev, b.slug];
    });
    setChipHoverSlug(b.slug);
    setTab("banks-series");
    setBudgetHover(null);
  };

  return (
    <AppPageShell
      category="Institutions"
      title={
        lang === "am"
          ? "የኢትዮጵያ ባንኮች እና የፌዴራል በጀት አፈጻጸም"
          : "How Ethiopia’s institutions are progressing"
      }
      subtitle="Bank profits and assets, and the federal budget, by Ethiopian fiscal year (2018 EC is July 2025 to June 2026). Birr figures run far ahead of dollar figures because of devaluation, so both views are here."
      note={
        tab === "budget"
          ? "Budget figures are proclaimed or approved totals, not final outturn. 2019 EC is in progress and converted at about 160.8 birr per dollar. Earlier years use the National Bank of Ethiopia fiscal-year-end rate. Revenue is missing before 2015 EC in the sources read. Check the original documents and reuse terms before publishing."
          : "Company figures come from 360 Data (data.360ground.com), which re-presents audited statements, annual reports, and prospectuses. Gaps mean no figure was available in the sources read, not zero. Check original documents and reuse terms before publishing."
      }
      kpis={
        tab === "budget"
          ? [
              {
                label: "2019 EC budget",
                value: formatMoneyFromEtbB(
                  budgetKpis.b2019?.expenditure_etb_b ?? null,
                  "2019EC",
                  currency,
                  data.fx_rates,
                  1
                ),
                sub: "proclaimed · in progress",
                accent: true,
              },
              {
                label: "2019 EC revenue",
                value: formatMoneyFromEtbB(
                  budgetKpis.b2019?.revenue_etb_b ?? null,
                  "2019EC",
                  currency,
                  data.fx_rates,
                  1
                ),
                sub: `FX ~${budgetKpis.b2019?.fx_etb_per_usd} ETB/$`,
              },
              {
                label: "Public debt · 2016 EC",
                value: `${budgetKpis.latestDebtPct?.debt_pct_gdp ?? "—"}%`,
                sub: "of GDP (IMF Art. IV)",
              },
            ]
          : [
              {
                label: `${shortBankName(bankKpis.top?.name || "Top bank")} (${bankKpis.top?.latest_ec || ""})`,
                value: formatMoneyFromEtbB(
                  bankKpis.top?.latest_net_profit_etb_b ?? null,
                  bankKpis.top?.latest_ec,
                  currency,
                  data.fx_rates,
                  1
                ),
                sub: "largest reported profit",
                accent: true,
              },
              {
                label: "Combined latest profit",
                value: bankKpis.totalProfitText,
                sub: `across ${bankKpis.count} banks`,
              },
              {
                label: "Multi-year coverage",
                value: `${bankKpis.multiCount} banks`,
                sub: "audited EC series",
              },
            ]
      }
      controls={
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Institutions view" className="inline-flex rounded-full bg-surface-tint p-1">
            {(
              [
                { id: "banks-series", label: "Banks over time" },
                { id: "banks-latest", label: "Latest profit" },
                { id: "budget", label: "Federal budget" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setBanksHover(null);
                  setBudgetHover(null);
                  setChipHoverSlug(null);
                }}
                aria-pressed={tab === t.id}
                className={`min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  tab === t.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div role="group" aria-label="Currency toggle" className="inline-flex rounded-full bg-surface-tint p-1">
            {(
              [
                { id: "etb", label: "ETB" },
                { id: "usd", label: "USD" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCurrency(c.id)}
                aria-pressed={currency === c.id}
                className={`min-h-[36px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                  currency === c.id ? "bg-accent text-white" : "text-muted hover:text-ink"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      }
      actions={
        tab === "banks-latest" ? (
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full bg-ink px-4 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-accent cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Banks CSV</span>
          </button>
        ) : (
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
        )
      }
      sourceText={data.source}
      sourceUrl={data.source_url}
      updatedAt={data.updated_at}
    >
      {tab === "banks-series" && (
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">
                Banks over time ({bankMetric === "net_profit_etb_b" ? "Net profit" : "Total assets"})
              </h2>
              <p className="text-xs text-muted">
                Values in {currency === "etb" ? "billions of birr (ETB B)" : "US dollars at NBE fiscal-year-end rates"}. Hover the chart to inspect every bank by year.
              </p>
            </div>
            <div role="group" aria-label="Bank metric" className="inline-flex rounded-full bg-surface-tint p-1">
              {(
                [
                  { id: "net_profit_etb_b", label: "Net profit" },
                  { id: "assets_etb_b", label: "Total assets" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setBankMetric(m.id)}
                  aria-pressed={bankMetric === m.id}
                  className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                    bankMetric === m.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div ref={stageRef} className="relative h-[320px] w-full sm:h-[420px]">
            <canvas
              ref={canvasRef}
              onPointerMove={handlePointer}
              onPointerDown={handlePointer}
              onPointerLeave={() => setBanksHover(null)}
              role="img"
              aria-label="Multi-year bank performance line chart"
              className="block h-full w-full touch-pan-y cursor-crosshair"
            />

            {banksHover && banksTooltipData && (
              <div
                className="pointer-events-none absolute z-10 w-[235px] rounded-[10px] border border-rule bg-surface/95 p-3 shadow-sm backdrop-blur-xs sm:w-[260px]"
                style={{
                  top: `${banksTooltipData.topPx}px`,
                  left: banksTooltipData.placeLeft
                    ? `${Math.max(8, banksHover.x - 272)}px`
                    : `${Math.min(banksHover.stageW - 268, banksHover.x + 14)}px`,
                }}
              >
                <div className="mb-1.5 flex items-baseline justify-between gap-2 border-b border-rule pb-1.5 text-xs tabular-nums">
                  <span className="font-bold text-ink">
                    {formatEcLabel(banksTooltipData.ec)} ({banksTooltipData.gregorian})
                  </span>
                  <span className="text-[11px] text-muted">
                    {banksTooltipData.fxRate} ETB/$
                  </span>
                </div>
                <div className="grid gap-1 text-xs tabular-nums">
                  {banksTooltipData.items.map((item) => (
                    <div
                      key={item.slug}
                      className={`flex items-center justify-between gap-2 rounded px-1.5 py-0.5 ${
                        item.isNearest ? "bg-accent-soft font-semibold" : ""
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5 truncate text-ink">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate">{item.name}</span>
                      </span>
                      <span className="shrink-0 text-right text-ink">
                        {item.rawEtb === null ? (
                          <span className="text-muted">No data</span>
                        ) : (
                          <>
                            {item.primaryText}
                            {item.isNearest && (
                              <span className="ml-1 text-[10px] font-normal text-muted">
                                ({item.secondaryText})
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Complete Bank Selector Strip */}
          <div className="mt-5 border-t border-rule pt-4">
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold tracking-wide text-muted uppercase tabular-nums">
                  Compare banks ({selectedSlugs.length}/{MAX_SELECTED_BANKS} selected)
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSlugs(top5PrivateSlugs)}
                  className="rounded-full border border-rule bg-surface px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-accent hover:text-accent cursor-pointer"
                >
                  Top 5 private
                </button>
                <button
                  type="button"
                  onClick={() => toggleBankSlug("cbe")}
                  disabled={!cbeIncluded && atSelectionLimit}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    cbeIncluded
                      ? "bg-accent text-white"
                      : "bg-surface-tint text-muted hover:text-ink"
                  }`}
                >
                  {cbeIncluded ? "Hide CBE (scale)" : "+ Include CBE (state giant)"}
                </button>
              </div>

              <div className="relative w-full sm:w-56">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={bankQuery}
                  onChange={(e) => setBankQuery(e.target.value)}
                  placeholder={`Filter all ${multiYearBanks.length} banks…`}
                  aria-label="Filter multi-year banks"
                  className="min-h-[34px] w-full rounded-full border border-rule bg-surface py-1 pr-3 pl-8 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {filteredSelectorBanks.map((b) => {
                const active = selectedSlugs.includes(b.slug);
                const dotColor = colorForSlug.get(b.slug) || "#9fb6c7";
                const disabled = !active && atSelectionLimit;
                return (
                  <button
                    key={b.slug}
                    type="button"
                    onClick={() => toggleBankSlug(b.slug)}
                    onMouseEnter={() => active && setChipHoverSlug(b.slug)}
                    onMouseLeave={() => setChipHoverSlug(null)}
                    disabled={disabled}
                    aria-pressed={active}
                    title={
                      disabled
                        ? `Maximum ${MAX_SELECTED_BANKS} banks reached — deselect one first`
                        : `${b.name} (${b.years_reported} yrs)`
                    }
                    className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? "bg-accent-soft font-semibold text-ink ring-1 ring-accent/25"
                        : "bg-surface-tint text-muted hover:text-ink"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: dotColor }}
                    />
                    <span>{shortBankName(b.name)}</span>
                  </button>
                );
              })}
              {filteredSelectorBanks.length === 0 && (
                <p className="text-xs text-muted">No banks match &ldquo;{bankQuery}&rdquo;.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "banks-latest" && (
        <div>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-serif text-lg font-medium text-ink">
                Latest profit &amp; assets, all {data.banks.length} banks
              </h2>
              <p className="text-xs text-muted">
                Click any bank to inspect its multi-year trajectory. Missing YoY indicates an accounting basis change or single-year filing.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-44">
                <Search
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={tableQuery}
                  onChange={(e) => setTableQuery(e.target.value)}
                  placeholder="Find a bank…"
                  aria-label="Filter banks table"
                  className="min-h-[36px] w-full rounded-full border border-rule bg-surface py-1 pr-3 pl-8 text-xs text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
              <div role="group" aria-label="Sort banks" className="inline-flex rounded-full bg-surface-tint p-1">
                {(
                  [
                    { id: "profit", label: "Net profit" },
                    { id: "assets", label: "Total assets" },
                    { id: "yoy", label: "YoY %" },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSortMode(s.id)}
                    aria-pressed={sortMode === s.id}
                    className={`min-h-[34px] rounded-full px-3 text-xs font-semibold transition-colors cursor-pointer ${
                      sortMode === s.id ? "bg-surface text-ink shadow-xs" : "text-muted hover:text-ink"
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Column headers */}
          <div className="grid grid-cols-12 items-center gap-2 border-t border-b border-rule py-2 text-[11px] font-bold tracking-wide text-muted uppercase">
            <div className="col-span-5 sm:col-span-4">Bank</div>
            <div className="col-span-2 sm:col-span-1">FY</div>
            <div className="hidden sm:col-span-4 sm:block">Relative scale</div>
            <div className="col-span-3 text-right sm:col-span-2">
              {sortMode === "assets"
                ? `Assets (${currency.toUpperCase()})`
                : sortMode === "yoy"
                  ? "YoY Change"
                  : `Profit (${currency.toUpperCase()})`}
            </div>
            <div className="col-span-2 text-right sm:col-span-1">
              {sortMode === "yoy" ? "Profit" : "YoY"}
            </div>
          </div>

          <div className="divide-y divide-rule">
            {filteredTableBanks.map((b, idx) => {
              const rawVal =
                sortMode === "assets" ? b.latest_assets_etb_b : b.latest_net_profit_etb_b;
              const numVal =
                sortMode === "yoy"
                  ? b.yoy_profit_pct
                  : convertEtbB(rawVal, b.latest_ec || "2018EC", currency, data.fx_rates);
              const pctW =
                numVal !== null
                  ? Math.max(2, (Math.abs(numVal) / maxBarValue) * 100)
                  : 0;
              const isLoss = numVal !== null && numVal < 0;
              const clickable = b.years_reported >= 2;

              return (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => inspectBankFromTable(b)}
                  disabled={!clickable}
                  className="grid w-full grid-cols-12 items-center gap-2 py-2.5 text-left text-xs sm:text-sm tabular-nums transition-colors hover:bg-surface-tint/70 cursor-pointer disabled:cursor-default disabled:hover:bg-transparent"
                >
                  <div className="col-span-5 flex items-center gap-2 sm:col-span-4">
                    <span className="w-5 text-xs text-muted">{idx + 1}.</span>
                    <span className="truncate font-semibold text-ink">{b.name}</span>
                  </div>
                  <div className="col-span-2 text-xs text-muted sm:col-span-1">
                    {b.latest_ec ? b.latest_ec.replace("EC", " EC") : "—"}
                  </div>
                  <div className="hidden sm:col-span-4 sm:block">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-sand">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pctW}%`,
                          backgroundColor: isLoss ? "#b91c1c" : b.slug === "cbe" ? "#0c2638" : "#2d7fb8",
                        }}
                      />
                    </div>
                  </div>
                  <div className="col-span-3 text-right font-semibold text-ink sm:col-span-2">
                    {sortMode === "yoy"
                      ? b.yoy_profit_pct !== null
                        ? `${b.yoy_profit_pct > 0 ? "+" : ""}${b.yoy_profit_pct.toFixed(1)}%`
                        : "—"
                      : formatMoneyFromEtbB(
                          rawVal,
                          b.latest_ec,
                          currency,
                          data.fx_rates,
                          2
                        )}
                  </div>
                  <div
                    className={`col-span-2 text-right text-xs font-semibold sm:col-span-1 ${
                      sortMode === "yoy"
                        ? "text-ink"
                        : b.yoy_profit_pct === null
                          ? "text-muted"
                          : b.yoy_profit_pct >= 0
                            ? "text-emerald-700"
                            : "text-red-700"
                    }`}
                  >
                    {sortMode === "yoy"
                      ? formatMoneyFromEtbB(
                          b.latest_net_profit_etb_b,
                          b.latest_ec,
                          currency,
                          data.fx_rates,
                          1
                        )
                      : b.yoy_profit_pct !== null
                        ? `${b.yoy_profit_pct > 0 ? "+" : ""}${b.yoy_profit_pct.toFixed(1)}%`
                        : "—"}
                  </div>
                </button>
              );
            })}
            {filteredTableBanks.length === 0 && (
              <p className="py-6 text-center text-xs text-muted">
                No banks match &ldquo;{tableQuery}&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "budget" && (
        <div>
          <div className="mb-4">
            <h2 className="font-serif text-lg font-medium text-ink">
              Federal budget &amp; public debt (2010–2019 EC)
            </h2>
            <p className="text-xs text-muted">
              Proclaimed expenditure vs. revenue in {currency === "etb" ? "ETB billions" : "USD billions at NBE fiscal-year-end rates (2019 EC ~160.8 ETB/$)"}. Hover any bar for full fiscal breakdown.
            </p>
          </div>

          <div ref={stageRef} className="relative h-[320px] w-full sm:h-[400px]">
            <canvas
              ref={canvasRef}
              onPointerMove={handlePointer}
              onPointerDown={handlePointer}
              onPointerLeave={() => setBudgetHover(null)}
              role="img"
              aria-label="Ethiopia federal budget expenditure and revenue chart"
              className="block h-full w-full touch-pan-y cursor-crosshair"
            />

            {budgetHover && budgetTooltipRecord && (
              <div
                className="pointer-events-none absolute z-10 w-[240px] rounded-[10px] border border-rule bg-surface/95 p-3 shadow-sm backdrop-blur-xs sm:w-[270px]"
                style={{
                  top: `${Math.max(8, Math.min(budgetHover.stageH - 175, budgetHover.y - 24))}px`,
                  left:
                    budgetHover.x > budgetHover.stageW * 0.54
                      ? `${Math.max(8, budgetHover.x - 282)}px`
                      : `${Math.min(budgetHover.stageW - 278, budgetHover.x + 14)}px`,
                }}
              >
                <div className="mb-1.5 flex items-baseline justify-between gap-2 border-b border-rule pb-1.5 text-xs tabular-nums">
                  <span className="font-bold text-ink">
                    {formatEcLabel(budgetTooltipRecord.ec)} ({budgetTooltipRecord.gregorian})
                  </span>
                  <span className="text-[11px] font-medium text-accent">
                    {budgetTooltipRecord.in_progress
                      ? `In progress · ~${budgetTooltipRecord.fx_etb_per_usd} ETB/$`
                      : `${budgetTooltipRecord.fx_etb_per_usd} ETB/$`}
                  </span>
                </div>
                <div className="grid gap-1.5 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-muted">
                      <span className="h-2 w-2 rounded-xs bg-[#144b6e]" />
                      Expenditure
                    </span>
                    <span className="font-semibold text-ink">
                      {formatMoneyFromEtbB(
                        budgetTooltipRecord.expenditure_etb_b,
                        budgetTooltipRecord.ec,
                        "etb",
                        data.fx_rates,
                        1
                      )}{" "}
                      <span className="font-normal text-muted">
                        ({formatMoneyFromEtbB(
                          budgetTooltipRecord.expenditure_etb_b,
                          budgetTooltipRecord.ec,
                          "usd",
                          data.fx_rates,
                          1
                        )})
                      </span>
                    </span>
                  </div>

                  {budgetTooltipRecord.revised_expenditure_etb_b !== null && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Revised exp.</span>
                      <span className="font-semibold text-ink">
                        {formatMoneyFromEtbB(
                          budgetTooltipRecord.revised_expenditure_etb_b,
                          budgetTooltipRecord.ec,
                          "etb",
                          data.fx_rates,
                          1
                        )}{" "}
                        <span className="font-normal text-muted">
                          ({formatMoneyFromEtbB(
                            budgetTooltipRecord.revised_expenditure_etb_b,
                            budgetTooltipRecord.ec,
                            "usd",
                            data.fx_rates,
                            1
                          )})
                        </span>
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-muted">
                      <span className="h-2 w-2 rounded-xs bg-[#2d7fb8]" />
                      Revenue
                    </span>
                    <span className="font-semibold text-ink">
                      {budgetTooltipRecord.revenue_etb_b !== null ? (
                        <>
                          {formatMoneyFromEtbB(
                            budgetTooltipRecord.revenue_etb_b,
                            budgetTooltipRecord.ec,
                            "etb",
                            data.fx_rates,
                            1
                          )}{" "}
                          <span className="font-normal text-muted">
                            ({formatMoneyFromEtbB(
                              budgetTooltipRecord.revenue_etb_b,
                              budgetTooltipRecord.ec,
                              "usd",
                              data.fx_rates,
                              1
                            )})
                          </span>
                        </>
                      ) : (
                        <span className="font-normal text-muted">Not in source</span>
                      )}
                    </span>
                  </div>

                  {budgetTooltipRecord.deficit_etb_b !== null && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-muted">Deficit</span>
                      <span className="font-semibold text-ink">
                        {formatMoneyFromEtbB(
                          budgetTooltipRecord.deficit_etb_b,
                          budgetTooltipRecord.ec,
                          "etb",
                          data.fx_rates,
                          1
                        )}{" "}
                        <span className="font-normal text-muted">
                          ({formatMoneyFromEtbB(
                            budgetTooltipRecord.deficit_etb_b,
                            budgetTooltipRecord.ec,
                            "usd",
                            data.fx_rates,
                            1
                          )})
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Open hairline-divided Public Debt Snapshot */}
          <div className="mt-6 grid grid-cols-1 gap-4 border-t border-rule pt-5 sm:grid-cols-3">
            <div>
              <div className="text-xs font-semibold text-muted">
                Domestic debt stock ({budgetKpis.latestDebtStock?.debt_as_of || "2024-06-30"})
              </div>
              <div className="mt-1 font-serif text-xl font-medium text-ink tabular-nums">
                {budgetKpis.latestDebtStock?.domestic_debt_etb_b
                  ? formatMoneyFromEtbB(
                      budgetKpis.latestDebtStock.domestic_debt_etb_b,
                      budgetKpis.latestDebtStock.ec,
                      currency,
                      data.fx_rates,
                      0
                    )
                  : "—"}
              </div>
              <div className="text-xs text-muted">MoF Quarterly Debt Report</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-muted">
                External public debt ({budgetKpis.latestDebtStock?.debt_as_of || "2024-06-30"})
              </div>
              <div className="mt-1 font-serif text-xl font-medium text-ink tabular-nums">
                {budgetKpis.latestDebtStock?.external_debt_usd_b
                  ? `$${budgetKpis.latestDebtStock.external_debt_usd_b.toFixed(1)}B USD`
                  : "—"}
              </div>
              <div className="text-xs text-muted">USD-denominated obligations</div>
            </div>
            <div>
              <div className="text-xs font-semibold text-muted">
                Debt-to-GDP trajectory (2014–2016 EC)
              </div>
              <div className="mt-1 font-serif text-xl font-medium text-accent tabular-nums">
                48.9% &rarr; {budgetKpis.latestDebtPct?.debt_pct_gdp ?? 34.8}%
              </div>
              <div className="text-xs text-muted">IMF Article IV public &amp; guaranteed debt</div>
            </div>
          </div>
        </div>
      )}
    </AppPageShell>
  );
}
