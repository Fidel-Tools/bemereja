import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import { ClimateApp, type ClimateDataset } from "@/components/apps/ClimateApp";

export const metadata: Metadata = {
  title: "Rainfall & Temperature Explorer",
  description:
    "25 years of daily climate records summarized across 6 Ethiopian cities: Addis Ababa, Bahir Dar, Mekelle, Hawassa, Dire Dawa, and Jimma.",
};

export default async function ClimatePage() {
  const data = await getCleanJson<ClimateDataset>(
    "climate",
    "ethiopia_climate.json"
  );
  return <ClimateApp data={data} />;
}
