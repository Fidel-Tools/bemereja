import React from "react";
import type { Metadata } from "next";
import { getCleanJson, getCountries } from "@/lib/server-data";
import {
  AgricultureApp,
  type AgricultureDataset,
} from "@/components/apps/AgricultureApp";

export const metadata: Metadata = {
  title: "Ethiopia Agriculture & Crops",
  description:
    "25 years of maize, wheat, barley, coffee, and sesame production in Ethiopia alongside East African cereal yield comparisons.",
};

export default async function AgriculturePage() {
  const [data, countriesMeta] = await Promise.all([
    getCleanJson<AgricultureDataset>(
      "agriculture",
      "ethiopia_agriculture.json"
    ),
    getCountries(),
  ]);
  return <AgricultureApp data={data} countriesMeta={countriesMeta} />;
}
