#!/usr/bin/env python3
"""Fetch Ethiopia & East Africa power generation mix (OWID) + urban/rural access (World Bank)."""

from __future__ import annotations

import argparse
import csv
import io
import json
from pathlib import Path

from _pipeline_utils import (
    PUBLIC_DATA_DIR,
    RAW_DIR,
    fetch_bytes,
    fetch_json_cached,
    register_source,
    today_iso,
)

OWID_ENERGY_URL = "https://raw.githubusercontent.com/owid/energy-data/master/owid-energy-data.csv"
PEER_ISOS = ["ETH", "KEN", "RWA", "TZA", "UGA"]
YEAR_START = 2000
YEAR_END = 2024


def fetch_owid_energy(refresh: bool) -> list[dict]:
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    cache = RAW_DIR / "energy" / "owid-energy-east-africa.json"
    if cache.exists() and not refresh:
        return json.loads(cache.read_text(encoding="utf-8"))

    print("Downloading OWID energy CSV...")
    raw = fetch_bytes(OWID_ENERGY_URL, timeout=60).decode("utf-8")
    reader = csv.DictReader(io.StringIO(raw))
    rows = []
    target_set = set(PEER_ISOS)
    for row in reader:
        iso = row.get("iso_code")
        yr_str = row.get("year")
        if iso not in target_set or not yr_str:
            continue
        yr = int(yr_str)
        if yr < YEAR_START or yr > YEAR_END:
            continue
        rows.append(row)

    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(rows), encoding="utf-8")
    return rows


def to_float(val: object) -> float | None:
    if val is None or val == "":
        return None
    try:
        return round(float(val), 3)
    except ValueError:
        return None


def fetch_wb_access(code: str, refresh: bool) -> dict[int, float]:
    url = (
        f"https://api.worldbank.org/v2/country/ETH/indicator/{code}"
        f"?date={YEAR_START}:{YEAR_END}&format=json&per_page=100"
    )
    cache = RAW_DIR / "energy" / f"{code}.json"
    payload = fetch_json_cached(url, cache, refresh=refresh)
    out: dict[int, float] = {}
    if isinstance(payload, list) and len(payload) >= 2 and payload[1]:
        for row in payload[1]:
            if row.get("date") and row.get("value") is not None:
                out[int(row["date"])] = round(float(row["value"]), 1)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    owid_rows = fetch_owid_energy(args.refresh)
    by_iso_yr: dict[tuple[str, int], dict] = {}
    for row in owid_rows:
        by_iso_yr[(row["iso_code"], int(row["year"]))] = row

    wb_total = fetch_wb_access("EG.ELC.ACCS.ZS", args.refresh)
    wb_urban = fetch_wb_access("EG.ELC.ACCS.UR.ZS", args.refresh)
    wb_rural = fetch_wb_access("EG.ELC.ACCS.RU.ZS", args.refresh)

    mix_years = sorted(
        yr
        for yr in range(YEAR_START, YEAR_END + 1)
        if ("ETH", yr) in by_iso_yr and to_float(by_iso_yr[("ETH", yr)].get("electricity_generation")) is not None
    )

    power_mix = []
    for yr in mix_years:
        r = by_iso_yr[("ETH", yr)]
        power_mix.append(
            {
                "year": yr,
                "total_twh": to_float(r.get("electricity_generation")),
                "hydro_twh": to_float(r.get("hydro_electricity")) or 0.0,
                "wind_twh": to_float(r.get("wind_electricity")) or 0.0,
                "solar_twh": to_float(r.get("solar_electricity")) or 0.0,
                "fossil_twh": to_float(r.get("fossil_electricity")) or 0.0,
                "other_renew_twh": to_float(r.get("other_renewable_electricity")) or 0.0,
                "renewables_share_pct": to_float(r.get("renewables_share_elec")),
                "per_capita_kwh": to_float(r.get("per_capita_electricity")),
            }
        )

    access_years = sorted(set(wb_total.keys()) | set(wb_urban.keys()) | set(wb_rural.keys()))
    access = [
        {
            "year": yr,
            "total": wb_total.get(yr),
            "urban": wb_urban.get(yr),
            "rural": wb_rural.get(yr),
        }
        for yr in access_years
    ]

    peer_latest = []
    for iso in PEER_ISOS:
        latest_yr = None
        latest_row = None
        for yr in range(YEAR_END, YEAR_START - 1, -1):
            row = by_iso_yr.get((iso, yr))
            if row and to_float(row.get("renewables_share_elec")) is not None:
                latest_yr = yr
                latest_row = row
                break
        if latest_row and latest_yr:
            peer_latest.append(
                {
                    "iso3": iso,
                    "year": latest_yr,
                    "renewables_share_pct": to_float(latest_row.get("renewables_share_elec")),
                    "total_twh": to_float(latest_row.get("electricity_generation")),
                    "per_capita_kwh": to_float(latest_row.get("per_capita_electricity")),
                }
            )

    out_dir = PUBLIC_DATA_DIR / "energy"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "country": "Ethiopia",
        "source": "Our World in Data (Ember / Energy Institute) & World Bank WDI",
        "source_url": "https://ourworldindata.org/energy/country/ethiopia",
        "updated_at": today_iso(),
        "power_mix": power_mix,
        "access": access,
        "peer_comparison": peer_latest,
    }
    (out_dir / "ethiopia_energy.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "owid-ethiopia-energy",
            "title": "Energy & Electricity Mix (Our World in Data & World Bank Access)",
            "provider": "Our World in Data / Ember / The World Bank",
            "api_url": OWID_ENERGY_URL,
            "license": "CC BY 4.0",
            "license_url": "https://creativecommons.org/licenses/by/4.0/",
            "downloaded_at": today_iso(),
            "year_range": f"{YEAR_START}-{mix_years[-1] if mix_years else YEAR_END}",
            "indicator_count": 9,
            "notes": "Electricity generation by source (TWh), renewable share, per-capita kWh, and World Bank urban/rural electricity access.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_energy.json'} ({len(power_mix)} mix years, {len(access)} access years)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
