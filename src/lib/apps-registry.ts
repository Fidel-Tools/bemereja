export interface VisualizerAppMeta {
  slug: string;
  href: string;
  title: string;
  shortTitle: string;
  amTitle: string;
  category: string;
  tagline: string;
  sourceHint: string;
}

export const VISUALIZER_APPS: VisualizerAppMeta[] = [
  {
    slug: "east-africa",
    href: "/apps/east-africa/",
    title: "Ethiopia vs East Africa",
    shortTitle: "East Africa",
    amTitle: "ኢትዮጵያ እና ምስራቅ አፍሪካ",
    category: "Regional",
    tagline: "24 World Bank indicators across 9 neighbors with trajectory, radial, dumbbell, and bump views.",
    sourceHint: "World Bank WDI",
  },
  {
    slug: "population",
    href: "/apps/population/",
    title: "Population Pyramid",
    shortTitle: "Population",
    amTitle: "የሕዝብ ብዛት እና ዕድሜ",
    category: "Demographics",
    tagline: "1960–2050 age cohorts, median age shift, and a “born in your year” comparator.",
    sourceHint: "World Bank / UN WPP",
  },
  {
    slug: "energy",
    href: "/apps/energy/",
    title: "Energy & Electricity",
    shortTitle: "Energy",
    amTitle: "ኃይል እና ኤሌክትሪክ",
    category: "Infrastructure",
    tagline: "Hydro, wind, and solar generation mix plus urban vs. rural electricity access.",
    sourceHint: "OWID / Ember / World Bank",
  },
  {
    slug: "climate",
    href: "/apps/climate/",
    title: "Rainfall & Temperature",
    shortTitle: "Climate",
    amTitle: "ዝናብ እና ሙቀት",
    category: "Climate",
    tagline: "25 years of monthly rainfall vs. normal, Kiremt seasons, and warming across 6 cities.",
    sourceHint: "Open-Meteo ERA5",
  },
  {
    slug: "birr",
    href: "/apps/birr/",
    title: "Birr & Inflation Tracker",
    shortTitle: "Birr & CPI",
    amTitle: "የብር ምንዛሪ እና ግሽበት",
    category: "Macro",
    tagline: "ETB/USD exchange rate since 1990, the July 2024 float, CPI inflation, and a historical calculator.",
    sourceHint: "World Bank / NBE",
  },
  {
    slug: "trade",
    href: "/apps/trade/",
    title: "Trade & Exports",
    shortTitle: "Trade",
    amTitle: "ንግድ እና ኤክስፖርት",
    category: "Economy",
    tagline: "Top HS2 export commodities, top export/import partners, and annual trade balance.",
    sourceHint: "UN Comtrade / World Bank",
  },
  {
    slug: "agriculture",
    href: "/apps/agriculture/",
    title: "Agriculture & Crops",
    shortTitle: "Agriculture",
    amTitle: "ግብርና እና ምርት",
    category: "Agriculture",
    tagline: "Maize, wheat, barley, coffee, and sesame production trends plus East African cereal yields.",
    sourceHint: "FAOSTAT / OWID",
  },
  {
    slug: "health-education",
    href: "/apps/health-education/",
    title: "Health & Education",
    shortTitle: "Health & Ed",
    amTitle: "ጤና እና ትምህርት",
    category: "Human Capital",
    tagline: "9 small-multiple trajectories tracking survival, immunization, schooling, and literacy.",
    sourceHint: "World Bank / WHO / UNESCO",
  },
  {
    slug: "regions",
    href: "/apps/regions/",
    title: "Regional Map",
    shortTitle: "Regions Map",
    amTitle: "የክልሎች ካርታ",
    category: "Geography",
    tagline: "Interactive Ethiopia choropleth comparing population, literacy, electricity, stunting, and urbanization.",
    sourceHint: "GADM / ESS / DHS",
  },
  {
    slug: "institutions",
    href: "/apps/institutions/",
    title: "Banks & Federal Budget",
    shortTitle: "Institutions",
    amTitle: "ባንኮች እና በጀት",
    category: "Institutions",
    tagline: "Audited bank profits and assets across 28 lenders plus Ethiopia’s federal budget and debt in ETB and USD.",
    sourceHint: "360 Data / MoF / NBE",
  },
];
