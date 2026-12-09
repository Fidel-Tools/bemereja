import fs from "node:fs/promises";
import path from "node:path";
import type {
  CountriesMap,
  IndicatorPayload,
  Manifest,
  SourcesRegistry,
} from "./types";

const PUBLIC_DIR = path.join(process.cwd(), "public");

export async function getManifest(): Promise<Manifest> {
  const raw = await fs.readFile(
    path.join(PUBLIC_DIR, "data", "clean", "east_africa", "manifest.json"),
    "utf-8"
  );
  return JSON.parse(raw) as Manifest;
}

export async function getIndicator(code: string): Promise<IndicatorPayload> {
  const raw = await fs.readFile(
    path.join(PUBLIC_DIR, "data", "clean", "east_africa", `${code}.json`),
    "utf-8"
  );
  return JSON.parse(raw) as IndicatorPayload;
}

export async function getCountries(): Promise<CountriesMap> {
  const raw = await fs.readFile(
    path.join(PUBLIC_DIR, "data", "countries.json"),
    "utf-8"
  );
  return JSON.parse(raw) as CountriesMap;
}

export async function getSources(): Promise<SourcesRegistry> {
  const raw = await fs.readFile(path.join(PUBLIC_DIR, "sources.json"), "utf-8");
  return JSON.parse(raw) as SourcesRegistry;
}

export async function getCleanJson<T>(...segments: string[]): Promise<T> {
  const raw = await fs.readFile(
    path.join(PUBLIC_DIR, "data", "clean", ...segments),
    "utf-8"
  );
  return JSON.parse(raw) as T;
}
