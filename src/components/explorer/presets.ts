import type { ChartView } from "@/lib/types";

export interface StoryPreset {
  id: string;
  label: string;
  ind: string;
  countries: string[];
  from: number;
  view: ChartView;
}

export const STORY_PRESETS: StoryPreset[] = [
  {
    id: "internet-leap",
    label: "Internet leap",
    ind: "IT.NET.USER.ZS",
    countries: ["ETH", "KEN", "RWA", "TZA", "UGA"],
    from: 2005,
    view: "dumbbell",
  },
  {
    id: "electricity-radial",
    label: "Power pulse",
    ind: "EG.ELC.ACCS.ZS",
    countries: ["ETH", "KEN", "RWA", "TZA", "UGA"],
    from: 2000,
    view: "radial",
  },
  {
    id: "largest-economy",
    label: "Largest economy",
    ind: "NY.GDP.MKTP.CD",
    countries: ["ETH", "KEN", "TZA", "UGA", "SDN"],
    from: 2000,
    view: "trend",
  },
  {
    id: "aviation-hub",
    label: "Aviation hub",
    ind: "IS.AIR.PSGR",
    countries: ["ETH", "KEN", "RWA", "TZA", "UGA"],
    from: 2005,
    view: "trend",
  },
  {
    id: "gdp-race",
    label: "GDP growth race",
    ind: "NY.GDP.MKTP.KD.ZG",
    countries: ["ETH", "KEN", "RWA", "TZA", "UGA"],
    from: 2010,
    view: "bump",
  },
  {
    id: "population-scale",
    label: "135M+ scale",
    ind: "SP.POP.TOTL",
    countries: ["ETH", "KEN", "TZA", "UGA", "SDN"],
    from: 2000,
    view: "trend",
  },
  {
    id: "birr-float",
    label: "2024 Birr float",
    ind: "PA.NUS.FCRF",
    countries: ["ETH", "KEN", "TZA", "UGA"],
    from: 2015,
    view: "trend",
  },
  {
    id: "child-survival",
    label: "Child survival",
    ind: "SH.DYN.MORT",
    countries: ["ETH", "KEN", "RWA", "TZA", "UGA"],
    from: 2000,
    view: "trend",
  },
];
