import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getCountries, getIndicator, getManifest } from "@/lib/server-data";
import { EastAfricaExplorer } from "@/components/explorer/EastAfricaExplorer";

export const metadata: Metadata = {
  title: "East Africa Explorer",
  description:
    "Compare Ethiopia with East African neighbors across 24 World Bank indicators with Trajectory curves, Radial pulse, Then vs Now dumbbells, Bump ranks, and 4:5 LinkedIn exports.",
};

export default async function EastAfricaPage() {
  const [manifest, countriesMeta] = await Promise.all([
    getManifest(),
    getCountries(),
  ]);
  const defaultCode =
    manifest.indicators.find((i) => i.default)?.code ||
    manifest.indicators[0].code;
  const initialIndicatorData = await getIndicator(defaultCode);

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1140px] px-4 py-8 sm:px-8">
          <div className="rounded-[10px] bg-surface-tint p-6 text-sm text-muted">
            Loading East Africa Explorer…
          </div>
        </div>
      }
    >
      <EastAfricaExplorer
        manifest={manifest}
        countriesMeta={countriesMeta}
        initialIndicatorData={initialIndicatorData}
      />
    </Suspense>
  );
}
