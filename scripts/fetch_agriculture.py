#!/usr/bin/env python3
"""Fetch Ethiopia crop production (OWID/FAOSTAT) & cereal yield vs East Africa (World Bank)."""

from __future__ import annotations

import argparse
import csv
import io
import json

from _pipeline_utils import (
    PUBLIC_DATA_DIR,
    RAW_DIR,
    fetch_bytes,
    fetch_json_cached,
    register_source,
    today_iso,
)

CROPS = [
    {"id": "maize", "name": "Maize", "slug": "maize-production", "color": "#144b6e"},
    {"id": "wheat", "name": "Wheat", "slug": "wheat-production", "color": "#1f8a70"},
    {"id": "barley", "name": "Barley", "slug": "barley-production", "color": "#4f6bed"},
    {"id": "coffee", "name": "Green Coffee", "slug": "coffee-bean-production", "color": "#d97724"},
    {"id": "sesame", "name": "Sesame Seed", "slug": "sesame-seed-production", "color": "#8b5cf6"},
]

PEERS = ["ETH", "KEN", "RWA", "TZA", "UGA"]
YEAR_START = 2000
YEAR_END = 2024


def fetch_owid_crop(crop: dict, refresh: bool) -> dict[int, float]:
    cache = RAW_DIR / "agriculture" / f"{crop['slug']}.csv"
    cache.parent.mkdir(parents=True, exist_ok=True)
    if cache.exists() and not refresh:
        text = cache.read_text(encoding="utf-8")
    else:
        url = f"https://ourworldindata.org/grapher/{crop['slug']}.csv?country=ETH"
        text = fetch_bytes(url, timeout=45).decode("utf-8")
        cache.write_text(text, encoding="utf-8")

    reader = csv.reader(io.StringIO(text))
    headers = next(reader, None)
    if not headers or len(headers) < 4:
        return {}

    out: dict[int, float] = {}
    for row in reader:
        if len(row) < 4 or row[1] != "ETH":
            continue
        yr = int(row[2])
        if yr < YEAR_START or yr > YEAR_END or not row[3]:
            continue
        out[yr] = round(float(row[3]) / 1e3, 1)  # thousand tonnes
    return out


def fetch_wb_multi(code: str, refresh: bool) -> dict[str, dict[int, float]]:
    url = (
        f"https://api.worldbank.org/v2/country/{';'.join(PEERS)}/indicator/{code}"
        f"?date={YEAR_START}:{YEAR_END}&format=json&per_page=500"
    )
    raw = fetch_json_cached(url, RAW_DIR / "agriculture" / f"wb_{code}.json", refresh=refresh)
    rows = raw[1] if isinstance(raw, list) and len(raw) >= 2 and raw[1] else []
    out: dict[str, dict[int, float]] = {c: {} for c in PEERS}
    for r in rows:
        iso = r.get("countryiso3code")
        val = r.get("value")
        yr = r.get("date")
        if iso in out and val is not None and yr:
            out[iso][int(yr)] = round(float(val), 1)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    crop_data = {c["id"]: fetch_owid_crop(c, args.refresh) for c in CROPS}
    crop_years = sorted({yr for s in crop_data.values() for yr in s})

    yield_map = fetch_wb_multi("AG.YLD.CREL.KG", args.refresh)
    ag_share_map = fetch_wb_multi("NV.AGR.TOTL.ZS", args.refresh)
    ag_emp_map = fetch_wb_multi("SL.AGR.EMPL.ZS", args.refresh)

    yield_years = sorted({yr for s in yield_map.values() for yr in s})

    out_dir = PUBLIC_DATA_DIR / "agriculture"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "country": "Ethiopia",
        "source": "FAOSTAT (via Our World in Data) & World Bank WDI",
        "source_url": "https://ourworldindata.org/agricultural-production",
        "updated_at": today_iso(),
        "crop_years": crop_years,
        "crops": [
            {
                **c,
                "unit": "thousand tonnes",
                "values": [crop_data[c["id"]].get(y) for y in crop_years],
            }
            for c in CROPS
        ],
        "yield_years": yield_years,
        "cereal_yield_kg_ha": {iso: [yield_map[iso].get(y) for y in yield_years] for iso in PEERS},
        "eth_ag_gdp_pct": [ag_share_map["ETH"].get(y) for y in yield_years],
        "eth_ag_employment_pct": [ag_emp_map["ETH"].get(y) for y in yield_years],
    }
    (out_dir / "ethiopia_agriculture.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "faostat-owid-agriculture",
            "title": "Ethiopian Crop Production & Cereal Yields (FAOSTAT via OWID & World Bank)",
            "provider": "FAO / Our World in Data / The World Bank",
            "api_url": "https://ourworldindata.org/agricultural-production",
            "license": "CC BY 4.0",
            "license_url": "https://creativecommons.org/licenses/by/4.0/",
            "downloaded_at": today_iso(),
            "year_range": f"{crop_years[0]}-{crop_years[-1] if crop_years else YEAR_END}",
            "indicator_count": 8,
            "notes": "Production (thousand tonnes) for maize, wheat, barley, green coffee, and sesame seed, plus cereal yield (kg/ha) compared across East Africa.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_agriculture.json'} ({len(crop_years)} crop years)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
