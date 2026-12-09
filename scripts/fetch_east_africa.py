#!/usr/bin/env python3
"""Download, validate, and clean World Bank indicators for Ethiopia vs East Africa."""

from __future__ import annotations

import argparse
import csv
import json
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw" / "worldbank"
CLEAN_DIR = ROOT / "public" / "data" / "clean" / "east_africa"
COUNTRIES_PATH = ROOT / "public" / "data" / "countries.json"
SOURCES_PATH = ROOT / "public" / "sources.json"

YEAR_START = 2000
YEAR_END = 2025

INDICATORS = [
    {
        "code": "NY.GDP.MKTP.KD.ZG",
        "title": "GDP growth (annual %)",
        "short_title": "GDP Growth",
        "unit": "%",
        "format": "percent_signed",
        "decimals": 1,
        "category": "Economy",
        "polarity": "high",
        "default": True,
    },
    {
        "code": "NY.GDP.MKTP.CD",
        "title": "GDP (current US$)",
        "short_title": "Total GDP",
        "unit": "US$",
        "format": "currency_usd_compact",
        "decimals": 1,
        "category": "Economy",
        "polarity": "high",
    },
    {
        "code": "NY.GDP.PCAP.CD",
        "title": "GDP per capita (current US$)",
        "short_title": "GDP per Capita",
        "unit": "US$",
        "format": "currency_usd",
        "decimals": 0,
        "category": "Economy",
        "polarity": "high",
    },
    {
        "code": "FP.CPI.TOTL.ZG",
        "title": "Inflation, consumer prices (annual %)",
        "short_title": "Inflation (CPI)",
        "unit": "%",
        "format": "percent",
        "decimals": 1,
        "category": "Economy",
        "polarity": "low",
    },
    {
        "code": "PA.NUS.FCRF",
        "title": "Official exchange rate (local currency per US$, annual avg)",
        "short_title": "Exchange Rate",
        "unit": "LCU per US$",
        "format": "number",
        "decimals": 2,
        "category": "Economy",
        "polarity": "neutral",
        "indexable": True,
        "note": "Annual period average; blurs intra-year shifts such as Ethiopia's July 2024 exchange rate float. Toggle Indexed (Base = 100) to compare % depreciation across currencies.",
    },
    {
        "code": "DT.DOD.DECT.GN.ZS",
        "title": "External debt stocks (% of GNI)",
        "short_title": "External Debt",
        "unit": "% of GNI",
        "format": "percent",
        "decimals": 1,
        "category": "Economy",
        "polarity": "low",
    },
    {
        "code": "BX.KLT.DINV.WD.GD.ZS",
        "title": "Foreign direct investment, net inflows (% of GDP)",
        "short_title": "FDI (% of GDP)",
        "unit": "% of GDP",
        "format": "percent",
        "decimals": 2,
        "category": "Economy",
        "polarity": "high",
    },
    {
        "code": "NV.AGR.TOTL.ZS",
        "title": "Agriculture, forestry & fishing, value added (% of GDP)",
        "short_title": "Agriculture (% of GDP)",
        "unit": "% of GDP",
        "format": "percent",
        "decimals": 1,
        "category": "Economy",
        "polarity": "neutral",
    },
    {
        "code": "IT.NET.USER.ZS",
        "title": "Internet users (% of population)",
        "short_title": "Internet Users",
        "unit": "% of population",
        "format": "percent",
        "decimals": 1,
        "category": "Digital",
        "polarity": "high",
    },
    {
        "code": "IT.CEL.SETS.P2",
        "title": "Mobile cellular subscriptions (per 100 people)",
        "short_title": "Mobile Subscriptions",
        "unit": "per 100 people",
        "format": "number",
        "decimals": 1,
        "category": "Digital",
        "polarity": "high",
    },
    {
        "code": "SP.POP.TOTL",
        "title": "Total population",
        "short_title": "Population",
        "unit": "people",
        "format": "compact",
        "decimals": 1,
        "category": "Demographics",
        "polarity": "high",
    },
    {
        "code": "SP.URB.TOTL.IN.ZS",
        "title": "Urban population (% of total)",
        "short_title": "Urbanization",
        "unit": "% of population",
        "format": "percent",
        "decimals": 1,
        "category": "Demographics",
        "polarity": "high",
    },
    {
        "code": "SP.DYN.TFRT.IN",
        "title": "Fertility rate, total (births per woman)",
        "short_title": "Fertility Rate",
        "unit": "births / woman",
        "format": "number",
        "decimals": 2,
        "category": "Demographics",
        "polarity": "neutral",
    },
    {
        "code": "SP.DYN.LE00.IN",
        "title": "Life expectancy at birth (years)",
        "short_title": "Life Expectancy",
        "unit": "years",
        "format": "number",
        "decimals": 1,
        "category": "Health",
        "polarity": "high",
    },
    {
        "code": "SH.DYN.MORT",
        "title": "Under-5 mortality rate (per 1,000 live births)",
        "short_title": "Under-5 Mortality",
        "unit": "per 1,000 live births",
        "format": "number",
        "decimals": 1,
        "category": "Health",
        "polarity": "low",
    },
    {
        "code": "SH.STA.MMRT",
        "title": "Maternal mortality ratio (per 100,000 live births)",
        "short_title": "Maternal Mortality",
        "unit": "per 100k births",
        "format": "number",
        "decimals": 0,
        "category": "Health",
        "polarity": "low",
    },
    {
        "code": "EG.ELC.ACCS.ZS",
        "title": "Access to electricity (% of population)",
        "short_title": "Electricity Access",
        "unit": "% of population",
        "format": "percent",
        "decimals": 1,
        "category": "Infrastructure",
        "polarity": "high",
    },
    {
        "code": "EG.ELC.RNEW.ZS",
        "title": "Renewable electricity output (% of total)",
        "short_title": "Renewable Electricity",
        "unit": "% of total",
        "format": "percent",
        "decimals": 1,
        "category": "Infrastructure",
        "polarity": "high",
    },
    {
        "code": "SH.H2O.BASW.ZS",
        "title": "Basic drinking water services (% of population)",
        "short_title": "Drinking Water",
        "unit": "% of population",
        "format": "percent",
        "decimals": 1,
        "category": "Infrastructure",
        "polarity": "high",
    },
    {
        "code": "IS.AIR.PSGR",
        "title": "Air transport, passengers carried",
        "short_title": "Air Passengers",
        "unit": "passengers",
        "format": "compact",
        "decimals": 1,
        "category": "Infrastructure",
        "polarity": "high",
    },
    {
        "code": "NE.EXP.GNFS.ZS",
        "title": "Exports of goods and services (% of GDP)",
        "short_title": "Exports (% of GDP)",
        "unit": "% of GDP",
        "format": "percent",
        "decimals": 1,
        "category": "Trade",
        "polarity": "high",
    },
    {
        "code": "BX.TRF.PWKR.DT.GD.ZS",
        "title": "Personal remittances received (% of GDP)",
        "short_title": "Remittances (% of GDP)",
        "unit": "% of GDP",
        "format": "percent",
        "decimals": 2,
        "category": "Trade",
        "polarity": "high",
    },
    {
        "code": "SE.PRM.ENRR",
        "title": "School enrollment, primary (% gross)",
        "short_title": "Primary Enrollment",
        "unit": "% gross",
        "format": "percent",
        "decimals": 1,
        "category": "Education",
        "polarity": "high",
    },
    {
        "code": "SE.ADT.LITR.ZS",
        "title": "Adult literacy rate (% of people ages 15+)",
        "short_title": "Adult Literacy",
        "unit": "%",
        "format": "percent",
        "decimals": 1,
        "category": "Education",
        "polarity": "high",
        "note": "Survey-based indicator; most countries only report data in census/survey years.",
    },
]


def fetch_indicator(code: str, countries: list[str], refresh: bool) -> tuple[str, list[dict]]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    raw_file = RAW_DIR / f"{code}.json"
    if raw_file.exists() and not refresh:
        data = json.loads(raw_file.read_text(encoding="utf-8"))
        return code, data[1] if isinstance(data, list) and len(data) > 1 and data[1] else []

    country_str = ";".join(countries)
    url = (
        f"https://api.worldbank.org/v2/country/{country_str}/indicator/{code}"
        f"?date={YEAR_START}:{YEAR_END}&format=json&per_page=1000"
    )
    last_err: Exception | None = None
    for attempt in range(1, 4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "BeMereja/1.0"})
            with urllib.request.urlopen(req, timeout=45) as resp:
                raw_bytes = resp.read()
            payload = json.loads(raw_bytes.decode("utf-8"))
            if not isinstance(payload, list) or len(payload) < 2:
                raise ValueError(f"Unexpected payload shape for {code}")
            raw_file.write_bytes(raw_bytes)
            return code, payload[1] or []
        except Exception as err:
            last_err = err
            if attempt < 3:
                time.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed to fetch {code} after 3 attempts: {last_err}")


def clean_indicator(meta: dict, rows: list[dict], countries: list[str]) -> tuple[dict, dict]:
    code = meta["code"]
    decimals = meta["decimals"]
    polarity = meta.get("polarity", "high")
    indexable = bool(meta.get("indexable", False))

    # Validate & deduplicate by (iso3, year)
    series: dict[str, dict[int, float]] = {c: {} for c in countries}
    duplicates = 0
    wb_indicator_name = None

    for row in rows:
        iso3 = row.get("countryiso3code")
        val = row.get("value")
        yr_str = row.get("date")
        if not wb_indicator_name and isinstance(row.get("indicator"), dict):
            wb_indicator_name = row["indicator"].get("value")
        if iso3 not in series or val is None or not yr_str:
            continue
        yr = int(yr_str)
        if yr in series[iso3]:
            duplicates += 1
        rounded = round(float(val), decimals if decimals > 0 else 2)
        if decimals == 0:
            rounded = round(float(val))
        series[iso3][yr] = rounded

    if duplicates:
        print(f"  [WARN] {code}: ignored {duplicates} duplicate rows", file=sys.stderr)

    all_years = sorted({yr for pts in series.values() for yr in pts})
    if not all_years:
        raise ValueError(f"No valid observations found for {code}")

    years = list(range(all_years[0], all_years[-1] + 1))
    aligned = {
        c: [series[c].get(y, None) for y in years]
        for c in countries
    }

    eth_pts = sorted(series["ETH"].items())
    coverage = {c: len(series[c]) for c in countries}
    sparse = len(eth_pts) < 10

    latest_eth = {"year": eth_pts[-1][0], "value": eth_pts[-1][1]} if eth_pts else None
    earliest_eth = {"year": eth_pts[0][0], "value": eth_pts[0][1]} if eth_pts else None

    clean_payload = {
        "code": code,
        "title": meta["title"],
        "wb_name": wb_indicator_name or meta["title"],
        "unit": meta["unit"],
        "format": meta["format"],
        "decimals": decimals,
        "category": meta["category"],
        "polarity": polarity,
        "indexable": indexable,
        "sparse": sparse,
        "note": meta.get("note", ""),
        "source": "World Bank Open Data (WDI)",
        "source_url": f"https://data.worldbank.org/indicator/{code}?locations=ET",
        "years": years,
        "series": aligned,
    }

    manifest_entry = {
        "code": code,
        "title": meta["title"],
        "short_title": meta["short_title"],
        "unit": meta["unit"],
        "format": meta["format"],
        "decimals": decimals,
        "category": meta["category"],
        "polarity": polarity,
        "indexable": indexable,
        "default": bool(meta.get("default", False)),
        "sparse": sparse,
        "eth_points": len(eth_pts),
        "year_min": years[0],
        "year_max": years[-1],
        "latest_eth": latest_eth,
        "earliest_eth": earliest_eth,
        "eth_sparkline": [[yr, val] for yr, val in eth_pts],
        "coverage": coverage,
    }
    return clean_payload, manifest_entry


def update_sources(downloaded_at: str) -> None:
    if SOURCES_PATH.exists():
        sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    else:
        sources = {"datasets": []}

    entry = {
        "id": "worldbank-east-africa",
        "title": "World Bank World Development Indicators (Ethiopia & East Africa)",
        "provider": "The World Bank",
        "api_url": "https://api.worldbank.org/v2/country/{iso3}/indicator/{code}",
        "license": "CC BY 4.0",
        "license_url": "https://datacatalog.worldbank.org/public-licenses#cc-by",
        "downloaded_at": downloaded_at,
        "year_range": f"{YEAR_START}-{YEAR_END}",
        "indicator_count": len(INDICATORS),
        "notes": "Official development indicators for Ethiopia and East African neighbors. Years without published survey data are left blank.",
    }

    others = [d for d in sources.get("datasets", []) if d.get("id") != entry["id"]]
    sources["datasets"] = [entry, *others]
    sources["updated_at"] = downloaded_at
    SOURCES_PATH.parent.mkdir(parents=True, exist_ok=True)
    SOURCES_PATH.write_text(json.dumps(sources, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true", help="Re-download from World Bank API even if cached in data/raw")
    args = parser.parse_args()

    countries_meta = json.loads(COUNTRIES_PATH.read_text(encoding="utf-8"))
    countries = list(countries_meta.keys())

    CLEAN_DIR.mkdir(parents=True, exist_ok=True)
    fetched: dict[str, list[dict]] = {}

    print(f"Fetching {len(INDICATORS)} World Bank indicators for {len(countries)} countries...")
    with ThreadPoolExecutor(max_workers=4) as pool:
        futures = {
            pool.submit(fetch_indicator, ind["code"], countries, args.refresh): ind["code"]
            for ind in INDICATORS
        }
        for fut in as_completed(futures):
            code = futures[fut]
            try:
                _, rows = fut.result()
                fetched[code] = rows
                print(f"  OK {code} ({len(rows)} rows)")
            except Exception as exc:
                print(f"  FAIL {code}: {exc}", file=sys.stderr)
                return 1

    manifest_entries: list[dict] = []
    csv_rows: list[list[object]] = []

    for meta in INDICATORS:
        code = meta["code"]
        clean_payload, manifest_entry = clean_indicator(meta, fetched[code], countries)
        out_file = CLEAN_DIR / f"{code}.json"
        out_file.write_text(json.dumps(clean_payload, separators=(",", ":")), encoding="utf-8")
        manifest_entries.append(manifest_entry)

        years = clean_payload["years"]
        for iso3 in countries:
            for idx, yr in enumerate(years):
                val = clean_payload["series"][iso3][idx]
                if val is not None:
                    csv_rows.append([code, meta["title"], iso3, yr, val, meta["unit"]])

    downloaded_at = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    manifest = {
        "updated_at": downloaded_at,
        "source": "World Bank Open Data (WDI)",
        "license": "CC BY 4.0",
        "indicators": manifest_entries,
    }
    (CLEAN_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    csv_path = CLEAN_DIR / "east_africa_indicators.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["indicator_code", "indicator_title", "country_iso3", "year", "value", "unit"])
        writer.writerows(csv_rows)

    update_sources(downloaded_at)

    print("\nCoverage summary (ETH points | latest ETH | core neighbors):")
    for entry in manifest_entries:
        latest = entry["latest_eth"]
        latest_str = f"{latest['year']}:{latest['value']}" if latest else "none"
        cov = entry["coverage"]
        core_str = " ".join(f"{c}:{cov[c]}" for c in ["ETH", "KEN", "RWA", "TZA", "UGA"])
        flag = " [SPARSE]" if entry["sparse"] else ""
        print(f"  {entry['code']:22s} | {core_str} | latest ETH {latest_str}{flag}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
