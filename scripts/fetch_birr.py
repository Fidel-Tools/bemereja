#!/usr/bin/env python3
"""Fetch Birr vs USD (1990-2025) and CPI Inflation (1990-2025) + documented FX policy milestones."""

from __future__ import annotations

import argparse
import json

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

POLICY_EVENTS = [
    {"year": 1992, "label": "1992 birr devaluation (2.07 → 5.00)", "category": "devaluation"},
    {"year": 2010, "label": "Sep 2010 devaluation (~17%)", "category": "devaluation"},
    {"year": 2017, "label": "Oct 2017 devaluation (15%)", "category": "devaluation"},
    {"year": 2024, "label": "Jul 2024 market-based FX float", "category": "float"},
]

# Documented NBE official indicative weighted-average midpoints around & after July 29, 2024 float
NBE_MONTHLY_POST_FLOAT = [
    {"month": "2024-06", "rate": 57.4, "note": "Pre-float official rate"},
    {"month": "2024-07", "rate": 74.7, "note": "Float announced Jul 29, 2024"},
    {"month": "2024-08", "rate": 107.2, "note": "Post-float price discovery"},
    {"month": "2024-09", "rate": 115.6, "note": "NBE indicative rate"},
    {"month": "2024-10", "rate": 120.8, "note": "NBE indicative rate"},
    {"month": "2024-11", "rate": 123.5, "note": "NBE indicative rate"},
    {"month": "2024-12", "rate": 126.2, "note": "Year-end official rate"},
]


def fetch_wb(code: str, refresh: bool) -> dict[int, float]:
    url = (
        f"https://api.worldbank.org/v2/country/ETH/indicator/{code}"
        f"?date=1990:2025&format=json&per_page=100"
    )
    cache = RAW_DIR / "birr" / f"{code}.json"
    payload = fetch_json_cached(url, cache, refresh=refresh)
    out: dict[int, float] = {}
    if isinstance(payload, list) and len(payload) >= 2 and payload[1]:
        for row in payload[1]:
            if row.get("date") and row.get("value") is not None:
                out[int(row["date"])] = round(float(row["value"]), 2)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    fx = fetch_wb("PA.NUS.FCRF", args.refresh)
    cpi = fetch_wb("FP.CPI.TOTL.ZG", args.refresh)

    years = sorted(set(fx.keys()) | set(cpi.keys()))
    annual = []
    cum_price_index = 100.0
    for yr in years:
        inf = cpi.get(yr)
        if inf is not None and yr > years[0]:
            cum_price_index = round(cum_price_index * (1.0 + inf / 100.0), 1)
        annual.append(
            {
                "year": yr,
                "etb_per_usd": fx.get(yr),
                "inflation_pct": inf,
                "cpi_index_1990_100": cum_price_index if inf is not None else None,
            }
        )

    out_dir = PUBLIC_DATA_DIR / "birr"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "currency": "ETB",
        "source": "World Bank WDI (PA.NUS.FCRF, FP.CPI.TOTL.ZG) & NBE float milestones",
        "source_url": "https://data.worldbank.org/indicator/PA.NUS.FCRF?locations=ET",
        "updated_at": today_iso(),
        "events": POLICY_EVENTS,
        "monthly_float": NBE_MONTHLY_POST_FLOAT,
        "annual": annual,
    }
    (out_dir / "ethiopia_birr.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "worldbank-nbe-birr",
            "title": "Ethiopian Birr Exchange Rate & Consumer Price Inflation (1990–2025)",
            "provider": "The World Bank / National Bank of Ethiopia",
            "api_url": "https://api.worldbank.org/v2/country/ETH/indicator/PA.NUS.FCRF",
            "license": "CC BY 4.0",
            "license_url": "https://datacatalog.worldbank.org/public-licenses#cc-by",
            "downloaded_at": today_iso(),
            "year_range": f"{years[0]}-{years[-1]}",
            "indicator_count": 2,
            "notes": "Annual official average ETB/USD and annual CPI inflation (1990–2025), paired with documented 2024 post-float monthly indicative milestones.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_birr.json'} ({len(annual)} years)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
