import React from "react";
import type { Metadata } from "next";
import { getSources } from "@/lib/server-data";
import { MethodologyClient } from "@/components/methodology/MethodologyClient";

export const metadata: Metadata = {
  title: "Sources & Methodology",
  description:
    "Dataset licenses, update dates, calendar conventions, and bulk CSV download for በመረጃ · Ethiopia in Data.",
};

export default async function MethodologyPage() {
  const sources = await getSources();
  return <MethodologyClient sources={sources} />;
}
