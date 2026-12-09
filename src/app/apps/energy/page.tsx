import React from "react";
import type { Metadata } from "next";
import { getCleanJson, getCountries } from "@/lib/server-data";
import { EnergyApp, type EnergyDataset } from "@/components/apps/EnergyApp";

export const metadata: Metadata = {
  title: "Energy & Electricity Mix",
  description:
    "Explore Ethiopia's power generation mix (hydro, wind, solar), urban vs. rural electricity access, and East African renewables share.",
};

export default async function EnergyPage() {
  const [data, countriesMeta] = await Promise.all([
    getCleanJson<EnergyDataset>("energy", "ethiopia_energy.json"),
    getCountries(),
  ]);
  return <EnergyApp data={data} countriesMeta={countriesMeta} />;
}
