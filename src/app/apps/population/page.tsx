import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import {
  PopulationPyramidApp,
  type PopulationDataset,
} from "@/components/apps/PopulationPyramidApp";

export const metadata: Metadata = {
  title: "Population Pyramid (1960–2050)",
  description:
    "Interactive demographic pyramid for Ethiopia from 1960 to 2050 with median age, dependency ratio, and birth-year cohort comparisons.",
};

export default async function PopulationPage() {
  const data = await getCleanJson<PopulationDataset>(
    "population",
    "ethiopia_pyramid.json"
  );
  return <PopulationPyramidApp data={data} />;
}
