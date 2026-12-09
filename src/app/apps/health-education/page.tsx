import React from "react";
import type { Metadata } from "next";
import { getCleanJson } from "@/lib/server-data";
import {
  HealthEducationApp,
  type HealthEdDataset,
} from "@/components/apps/HealthEducationApp";

export const metadata: Metadata = {
  title: "Health & Education Progress",
  description:
    "9 small-multiple development trajectories comparing Ethiopia against East African peers across life expectancy, schooling, child survival, and literacy.",
};

export default async function HealthEducationPage() {
  const data = await getCleanJson<HealthEdDataset>(
    "health_education",
    "ethiopia_health_ed.json"
  );
  return <HealthEducationApp data={data} />;
}
