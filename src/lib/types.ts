export type Polarity = "high" | "low" | "neutral";

export type ValueFormat =
  | "percent"
  | "percent_signed"
  | "currency_usd"
  | "currency_usd_compact"
  | "compact"
  | "number";

export type ChartView = "trend" | "radial" | "dumbbell" | "bump";

export type ExportFormat = "portrait-4-5" | "landscape-16-9";

export type Language = "en" | "am";

export interface CountryMeta {
  name: string;
  amharic: string;
  color: string;
  default: boolean;
  group: "core" | "horn" | "eac" | string;
}

export type CountriesMap = Record<string, CountryMeta>;

export interface YearValuePoint {
  year: number;
  value: number;
}

export interface ManifestIndicator {
  code: string;
  title: string;
  short_title: string;
  unit: string;
  format: ValueFormat;
  decimals: number;
  category: string;
  polarity: Polarity;
  indexable: boolean;
  default: boolean;
  sparse: boolean;
  eth_points: number;
  year_min: number;
  year_max: number;
  latest_eth: YearValuePoint | null;
  earliest_eth: YearValuePoint | null;
  eth_sparkline: [number, number][];
  coverage: Record<string, number>;
}

export interface Manifest {
  updated_at: string;
  source: string;
  license: string;
  indicators: ManifestIndicator[];
}

export interface IndicatorPayload {
  code: string;
  title: string;
  wb_name: string;
  unit: string;
  format: ValueFormat;
  decimals: number;
  category: string;
  polarity: Polarity;
  indexable: boolean;
  sparse: boolean;
  note: string;
  source: string;
  source_url: string;
  years: number[];
  series: Record<string, (number | null)[]>;
}

export interface SlicedSeriesData {
  years: number[];
  series: Record<string, (number | null)[]>;
}

export interface SourceDataset {
  id: string;
  title: string;
  provider: string;
  api_url: string;
  license: string;
  license_url: string;
  downloaded_at: string;
  year_range: string;
  indicator_count: number;
  notes: string;
}

export interface SourcesRegistry {
  datasets: SourceDataset[];
  updated_at: string;
}
