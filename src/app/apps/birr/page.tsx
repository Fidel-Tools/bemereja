import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import { BirrApp, type BirrDataset } from "@/components/apps/BirrApp";

export const metadata: Metadata = {
  title: "Ethiopian Birr & Inflation",
  description:
    "Official ETB per USD exchange rate from 1990 to 2025, July 2024 market float zoom, annual CPI inflation, and historical purchasing-power converter.",
};

export default async function BirrPage() {
  const data = await getCleanJson<BirrDataset>("birr", "ethiopia_birr.json");
  return <BirrApp data={data} />;
}
