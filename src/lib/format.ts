import type {
  IndicatorPayload,
  Polarity,
  SlicedSeriesData,
  ValueFormat,
  YearValuePoint,
} from "./types";

export function formatValue(
  value: number | null | undefined,
  format: ValueFormat | string,
  decimals = 1
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const num = Number(value);
  switch (format) {
    case "percent":
      return `${num.toFixed(decimals)}%`;
    case "percent_signed":
      return `${num > 0 ? "+" : ""}${num.toFixed(decimals)}%`;
    case "currency_usd":
      return `$${Math.round(num).toLocaleString("en-US")}`;
    case "currency_usd_compact": {
      const abs = Math.abs(num);
      const sign = num < 0 ? "-" : "";
      if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(decimals)}T`;
      if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(decimals)}B`;
      if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(decimals)}M`;
      if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(decimals)}K`;
      return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
    }
    case "compact":
      return new Intl.NumberFormat("en-US", {
        notation: "compact",
        maximumFractionDigits: decimals,
      }).format(num);
    default:
      return num.toLocaleString("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: decimals,
      });
  }
}

export function formatDelta(
  firstVal: number | null | undefined,
  latestVal: number | null | undefined,
  format: ValueFormat | string,
  decimals = 1
): string {
  if (
    firstVal === null ||
    latestVal === null ||
    firstVal === undefined ||
    latestVal === undefined
  ) {
    return "—";
  }
  const diff = Number(latestVal) - Number(firstVal);
  const sign = diff > 0 ? "+" : "";
  if (format === "percent" || format === "percent_signed") {
    return `${sign}${diff.toFixed(decimals)} pts`;
  }
  if (format === "currency_usd") {
    const absSign = diff < 0 ? "-" : sign;
    return `${absSign}$${Math.round(Math.abs(diff)).toLocaleString("en-US")}`;
  }
  if (format === "currency_usd_compact") {
    const prefix = diff > 0 ? "+" : "";
    return `${prefix}${formatValue(diff, "currency_usd_compact", decimals)}`;
  }
  if (format === "compact") {
    return `${sign}${new Intl.NumberFormat("en-US", {
      notation: "compact",
      maximumFractionDigits: 1,
    }).format(diff)}`;
  }
  return `${sign}${diff.toFixed(decimals)}`;
}

export function getCountrySummary(
  data: IndicatorPayload,
  sliced: SlicedSeriesData,
  iso3: string
): { earliest: YearValuePoint | null; latest: YearValuePoint | null } {
  const rawSeries =
    sliced.series[iso3] ||
    sliced.years.map((yr) => {
      const idx = data.years.indexOf(yr);
      return idx >= 0 ? (data.series[iso3]?.[idx] ?? null) : null;
    });

  let earliest: YearValuePoint | null = null;
  let latest: YearValuePoint | null = null;
  for (let i = 0; i < sliced.years.length; i += 1) {
    const v = rawSeries[i];
    if (v !== null && v !== undefined) {
      if (!earliest) earliest = { year: sliced.years[i], value: v };
      latest = { year: sliced.years[i], value: v };
    }
  }
  return { earliest, latest };
}

export function rankCountries<T extends { iso3: string; value: number | null | undefined }>(
  items: T[],
  polarity: Polarity
): { sorted: T[]; ranks: Record<string, number | null> } {
  const valid = items.filter(
    (item): item is T & { value: number } =>
      item.value !== null && item.value !== undefined && !Number.isNaN(item.value)
  );

  if (polarity === "neutral") {
    const sorted = [...valid].sort((a, b) => b.value - a.value);
    const ranks: Record<string, number | null> = {};
    for (const item of items) ranks[item.iso3] = null;
    return { sorted, ranks };
  }

  const sorted = [...valid].sort((a, b) =>
    polarity === "low" ? a.value - b.value : b.value - a.value
  );
  const ranks: Record<string, number | null> = {};
  for (const item of items) ranks[item.iso3] = null;
  sorted.forEach((item, idx) => {
    ranks[item.iso3] = idx + 1;
  });
  return { sorted, ranks };
}

export function computeIndexedSeries(
  sliced: SlicedSeriesData,
  countries: string[]
): Record<string, (number | null)[]> {
  const result: Record<string, (number | null)[]> = {};
  for (const iso3 of countries) {
    const raw = sliced.series[iso3] || [];
    const base = raw.find((v) => v !== null && v !== undefined && v !== 0);
    if (base === undefined || base === null) {
      result[iso3] = raw.map(() => null);
      continue;
    }
    result[iso3] = raw.map((v) =>
      v === null || v === undefined
        ? null
        : Number((((v - base) / Math.abs(base)) * 100).toFixed(1))
    );
  }
  return result;
}
