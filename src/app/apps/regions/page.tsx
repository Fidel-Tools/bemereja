import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import {
  RegionsMapApp,
  type RegionsGeoJson,
  type RegionsStatsDataset,
} from "@/components/apps/RegionsMapApp";

export const metadata: Metadata = {
  title: "Ethiopia Regional Choropleth",
  description:
    "Explore Ethiopia across 11 ADM1 regions comparing population share, electrification, literacy, safe water access, and urbanization.",
};

export default async function RegionsPage() {
  const [stats, geojson] = await Promise.all([
    getCleanJson<RegionsStatsDataset>("regions", "regional_stats.json"),
    getCleanJson<RegionsGeoJson>("regions", "ethiopia_adm1.geojson"),
  ]);
  return <RegionsMapApp stats={stats} geojson={geojson} />;
}
