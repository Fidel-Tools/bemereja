#!/usr/bin/env python3
"""Fetch 25 years (2000-2024) of daily rainfall & temperature for 6 Ethiopian cities via Open-Meteo."""

from __future__ import annotations

import argparse
import json
import time
from collections import defaultdict

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

CITIES = [
    {"id": "addis-ababa", "name": "Addis Ababa", "amharic": "አዲስ አበባ", "lat": 9.03, "lon": 38.74, "elev_m": 2355},
    {"id": "bahir-dar", "name": "Bahir Dar", "amharic": "ባሕር ዳር", "lat": 11.59, "lon": 37.39, "elev_m": 1800},
    {"id": "mekelle", "name": "Mekelle", "amharic": "መቀሌ", "lat": 13.50, "lon": 39.47, "elev_m": 2254},
    {"id": "hawassa", "name": "Hawassa", "amharic": "ሀዋሳ", "lat": 7.06, "lon": 38.48, "elev_m": 1708},
    {"id": "dire-dawa", "name": "Dire Dawa", "amharic": "ድሬዳዋ", "lat": 9.60, "lon": 41.86, "elev_m": 1276},
    {"id": "jimma", "name": "Jimma", "amharic": "ጅማ", "lat": 7.67, "lon": 36.83, "elev_m": 1780},
]

START_DATE = "2000-01-01"
END_DATE = "2024-12-31"


def fetch_city(city: dict, refresh: bool) -> dict:
    url = (
        f"https://archive-api.open-meteo.com/v1/archive"
        f"?latitude={city['lat']}&longitude={city['lon']}"
        f"&start_date={START_DATE}&end_date={END_DATE}"
        f"&daily=precipitation_sum,temperature_2m_mean&timezone=Africa%2FAddis_Ababa"
    )
    cache = RAW_DIR / "climate" / f"{city['id']}.json"
    raw = fetch_json_cached(url, cache, refresh=refresh, timeout=60)
    daily = raw["daily"]
    dates: list[str] = daily["time"]
    precip: list[float | None] = daily["precipitation_sum"]
    temp: list[float | None] = daily["temperature_2m_mean"]

    monthly_rain: dict[tuple[int, int], float] = defaultdict(float)
    monthly_temp_sum: dict[tuple[int, int], float] = defaultdict(float)
    monthly_temp_cnt: dict[tuple[int, int], int] = defaultdict(int)

    for d_str, p, t in zip(dates, precip, temp):
        yr = int(d_str[:4])
        mo = int(d_str[5:7])
        if p is not None:
            monthly_rain[(yr, mo)] += float(p)
        if t is not None:
            monthly_temp_sum[(yr, mo)] += float(t)
            monthly_temp_cnt[(yr, mo)] += 1

    years = list(range(2000, 2025))
    monthly_rain_by_year: dict[str, list[float]] = {}
    monthly_temp_by_year: dict[str, list[float | None]] = {}
    annual_summary = []

    for yr in years:
        r_list = [round(monthly_rain[(yr, m)], 1) for m in range(1, 13)]
        t_list = [
            round(monthly_temp_sum[(yr, m)] / monthly_temp_cnt[(yr, m)], 1)
            if monthly_temp_cnt[(yr, m)] > 0
            else None
            for m in range(1, 13)
        ]
        monthly_rain_by_year[str(yr)] = r_list
        monthly_temp_by_year[str(yr)] = t_list
        valid_t = [x for x in t_list if x is not None]
        annual_summary.append(
            {
                "year": yr,
                "total_rain_mm": round(sum(r_list), 1),
                "kiremt_rain_mm": round(sum(r_list[5:9]), 1),  # Jun-Sep
                "mean_temp_c": round(sum(valid_t) / len(valid_t), 2) if valid_t else None,
            }
        )

    normal_rain = [
        round(sum(monthly_rain_by_year[str(yr)][m] for yr in years) / len(years), 1)
        for m in range(12)
    ]
    normal_temp = []
    for m in range(12):
        vals = [monthly_temp_by_year[str(yr)][m] for yr in years if monthly_temp_by_year[str(yr)][m] is not None]
        normal_temp.append(round(sum(vals) / len(vals), 1) if vals else None)

    return {
        **city,
        "normal_rain_mm": normal_rain,
        "normal_temp_c": normal_temp,
        "annual": annual_summary,
        "monthly_rain_by_year": monthly_rain_by_year,
        "monthly_temp_by_year": monthly_temp_by_year,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    print(f"Fetching 25-year Open-Meteo archive for {len(CITIES)} Ethiopian cities...")
    ordered_cities: list[dict] = []
    for c in CITIES:
        cache_exists = (RAW_DIR / "climate" / f"{c['id']}.json").exists()
        ordered_cities.append(fetch_city(c, args.refresh))
        print(f"  OK {c['id']}")
        if not cache_exists or args.refresh:
            time.sleep(2.0)
    out_dir = PUBLIC_DATA_DIR / "climate"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": "Open-Meteo Historical Weather API (ERA5 reanalysis)",
        "source_url": "https://open-meteo.com/en/docs/historical-weather-api",
        "updated_at": today_iso(),
        "years": list(range(2000, 2025)),
        "months": ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
        "cities": ordered_cities,
    }
    (out_dir / "ethiopia_climate.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "openmeteo-ethiopia-climate",
            "title": "Ethiopian City Rainfall & Temperature (2000–2024)",
            "provider": "Open-Meteo (ERA5 Reanalysis)",
            "api_url": "https://archive-api.open-meteo.com/v1/archive",
            "license": "CC BY 4.0",
            "license_url": "https://open-meteo.com/en/terms",
            "downloaded_at": today_iso(),
            "year_range": "2000-2024",
            "indicator_count": 2,
            "notes": "Daily precipitation_sum and temperature_2m_mean (2000–2024) aggregated to monthly totals, 25-year normals, and Kiremt (Jun–Sep) totals for 6 Ethiopian cities.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_climate.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
