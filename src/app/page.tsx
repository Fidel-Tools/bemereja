import React from "react";
import { getCountries, getIndicator, getManifest } from "@/lib/server-data";
import { HeroSection } from "@/components/home/HeroSection";
import { AppsGrid } from "@/components/home/AppsGrid";
import { RegionalContrasts } from "@/components/home/RegionalContrasts";
import { IndicatorDirectory } from "@/components/home/IndicatorDirectory";

export default async function HomePage() {
  const [
    manifest,
    countriesMeta,
    internetData,
    airData,
    popData,
    gdpData,
    gdpPcapData,
    elecData,
    lifeData,
  ] = await Promise.all([
    getManifest(),
    getCountries(),
    getIndicator("IT.NET.USER.ZS"),
    getIndicator("IS.AIR.PSGR"),
    getIndicator("SP.POP.TOTL"),
    getIndicator("NY.GDP.MKTP.CD"),
    getIndicator("NY.GDP.PCAP.CD"),
    getIndicator("EG.ELC.ACCS.ZS"),
    getIndicator("SP.DYN.LE00.IN"),
  ]);

  const heroPayloads = {
    "SP.POP.TOTL": popData,
    "NY.GDP.MKTP.CD": gdpData,
    "NY.GDP.PCAP.CD": gdpPcapData,
    "EG.ELC.ACCS.ZS": elecData,
    "IT.NET.USER.ZS": internetData,
    "SP.DYN.LE00.IN": lifeData,
  };

  return (
    <>
      <HeroSection
        manifest={manifest}
        heroPayloads={heroPayloads}
        countriesMeta={countriesMeta}
      />
      <AppsGrid />
      <RegionalContrasts
        manifest={manifest}
        internetData={internetData}
        airData={airData}
        countriesMeta={countriesMeta}
      />
      <IndicatorDirectory indicators={manifest.indicators} />
    </>
  );
}
