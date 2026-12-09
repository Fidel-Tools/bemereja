import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import {
  InstitutionsApp,
  type InstitutionsDataset,
} from "@/components/apps/InstitutionsApp";

export const metadata: Metadata = {
  title: "Banks & Federal Budget",
  description:
    "How Ethiopia's institutions are progressing: audited net profits and assets for 28 banks plus federal budget and public debt in ETB and USD by Ethiopian fiscal year.",
};

export default async function InstitutionsPage() {
  const data = await getCleanJson<InstitutionsDataset>(
    "institutions",
    "ethiopia_institutions.json"
  );
  return <InstitutionsApp data={data} />;
}
