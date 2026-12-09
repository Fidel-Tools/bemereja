import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import { TradeApp, type TradeDataset } from "@/components/apps/TradeApp";

export const metadata: Metadata = {
  title: "Ethiopia Trade Explorer",
  description:
    "Top HS2 export commodities, leading export destinations and import sources, and Ethiopia's goods trade balance over time.",
};

export default async function TradePage() {
  const data = await getCleanJson<TradeDataset>("trade", "ethiopia_trade.json");
  return <TradeApp data={data} />;
}
