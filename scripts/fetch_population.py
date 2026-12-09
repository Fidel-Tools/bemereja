#!/usr/bin/env python3
"""Fetch Ethiopia 5-year age cohorts (1960-2050) from World Bank source=40."""

from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

AGE_BANDS = [
    ("0004", "0–4", 2.5),
    ("0509", "5–9", 7.5),
    ("1014", "10–14", 12.5),
    ("1519", "15–19", 17.5),
    ("2024", "20–24", 22.5),
    ("2529", "25–29", 27.5),
    ("3034", "30–34", 32.5),
    ("3539", "35–39", 37.5),
    ("4044", "40–44", 42.5),
    ("4549", "45–49", 47.5),
    ("5054", "50–54", 52.5),
    ("5559", "55–59", 57.5),
    ("6064", "60–64", 62.5),
    ("6569", "65–69", 67.5),
    ("7074", "70–74", 72.5),
    ("7579", "75–79", 77.5),
    ("80UP", "80+", 84.0),
]

YEAR_START = 1960
YEAR_END = 2050


def fetch_wb_series(code: str, refresh: bool) -> dict[int, float]:
    url = (
        f"https://api.worldbank.org/v2/country/ETH/indicator/{code}"
        f"?source=40&date={YEAR_START}:{YEAR_END}&format=json&per_page=200"
    )
    cache = RAW_DIR / "population" / f"{code}.json"
    payload = fetch_json_cached(url, cache, refresh=refresh)
    if not isinstance(payload, list) or len(payload) < 2 or not payload[1]:
        return {}
    out: dict[int, float] = {}
    for row in payload[1]:
        yr_str = row.get("date")
        val = row.get("value")
        if yr_str and val is not None:
            out[int(yr_str)] = float(val)
    return out


def estimate_median_age(male: list[float], female: list[float]) -> float:
    totals = [m + f for m, f in zip(male, female)]
    grand = sum(totals)
    if grand <= 0:
        return 0.0
    half = grand / 2.0
    cum = 0.0
    for idx, cnt in enumerate(totals):
        if cum + cnt >= half and cnt > 0:
            frac = (half - cum) / cnt
            low = idx * 5
            return round(low + frac * 5.0, 1)
        cum += cnt
    return 80.0


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    codes = [
        "SP.POP.TOTL",
        "SP.POP.TOTL.MA.IN",
        "SP.POP.TOTL.FE.IN",
        "SP.POP.GROW",
        "SP.DYN.TFRT.IN",
    ]
    for band, _, _ in AGE_BANDS:
        codes.append(f"SP.POP.{band}.MA.5Y")
        codes.append(f"SP.POP.{band}.FE.5Y")

    print(f"Fetching {len(codes)} demographic series (1960-2050) for Ethiopia...")
    series_map: dict[str, dict[int, float]] = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {pool.submit(fetch_wb_series, c, args.refresh): c for c in codes}
        for fut in as_completed(futs):
            c = futs[fut]
            series_map[c] = fut.result()

    years = sorted(
        yr
        for yr in range(YEAR_START, YEAR_END + 1)
        if yr in series_map["SP.POP.0004.MA.5Y"] and yr in series_map["SP.POP.TOTL"]
    )

    year_records = []
    for yr in years:
        raw_total = series_map["SP.POP.TOTL"].get(yr)
        male_total = series_map["SP.POP.TOTL.MA.IN"].get(yr)
        female_total = series_map["SP.POP.TOTL.FE.IN"].get(yr)
        if male_total is None and raw_total is not None:
            male_total = raw_total / 2.0
        if female_total is None and raw_total is not None:
            female_total = raw_total - (male_total or 0.0)
        male_total = male_total or 0.0
        female_total = female_total or 0.0

        male = [
            round((series_map[f"SP.POP.{b}.MA.5Y"].get(yr, 0.0) / 100.0) * male_total)
            for b, _, _ in AGE_BANDS
        ]
        female = [
            round((series_map[f"SP.POP.{b}.FE.5Y"].get(yr, 0.0) / 100.0) * female_total)
            for b, _, _ in AGE_BANDS
        ]
        tot_cohorts = sum(male) + sum(female)
        total_pop = round(raw_total if raw_total is not None else tot_cohorts)
        youth = sum(male[:3]) + sum(female[:3])  # 0-14
        working = sum(male[3:13]) + sum(female[3:13])  # 15-64
        senior = sum(male[13:]) + sum(female[13:])  # 65+
        denom = max(1, tot_cohorts)
        growth = series_map["SP.POP.GROW"].get(yr)
        fertility = series_map["SP.DYN.TFRT.IN"].get(yr)

        year_records.append(
            {
                "year": yr,
                "projected": yr > 2024,
                "total": total_pop,
                "male": male,
                "female": female,
                "median_age": estimate_median_age(male, female),
                "youth_pct": round((youth / denom) * 100, 1),
                "working_pct": round((working / denom) * 100, 1),
                "senior_pct": round((senior / denom) * 100, 1),
                "growth_pct": round(growth, 2) if growth is not None else None,
                "fertility": round(fertility, 2) if fertility is not None else None,
            }
        )

    out_dir = PUBLIC_DATA_DIR / "population"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_payload = {
        "country": "Ethiopia",
        "iso3": "ETH",
        "age_bands": [label for _, label, _ in AGE_BANDS],
        "source": "World Bank Population Estimates & Projections (source=40)",
        "source_url": "https://databank.worldbank.org/source/population-estimates-and-projections",
        "updated_at": today_iso(),
        "years": year_records,
    }
    (out_dir / "ethiopia_pyramid.json").write_text(
        json.dumps(out_payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "worldbank-population-pyramid",
            "title": "World Bank Population Estimates & Projections (Ethiopia Age Cohorts)",
            "provider": "The World Bank (UN WPP-aligned)",
            "api_url": "https://api.worldbank.org/v2/country/ETH/indicator/{code}?source=40",
            "license": "CC BY 4.0",
            "license_url": "https://datacatalog.worldbank.org/public-licenses#cc-by",
            "downloaded_at": today_iso(),
            "year_range": f"{years[0]}-{years[-1]}",
            "indicator_count": len(codes),
            "notes": "17 five-year male and female age cohorts (1960–2050). Years after 2024 are UN/World Bank medium-variant projections.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_pyramid.json'} ({len(year_records)} years)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
