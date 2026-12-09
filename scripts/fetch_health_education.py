#!/usr/bin/env python3
"""Fetch 9 Health & Education indicators (2000-2024) for Ethiopia & East Africa peer average."""

from __future__ import annotations

import argparse
import json
from concurrent.futures import ThreadPoolExecutor, as_completed

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

PEERS = ["ETH", "KEN", "RWA", "TZA", "UGA"]
YEAR_START = 2000
YEAR_END = 2024

INDICATORS = [
    {"code": "SP.DYN.LE00.IN", "title": "Life expectancy at birth", "unit": "years", "format": "number", "decimals": 1, "group": "Health", "polarity": "high"},
    {"code": "SH.DYN.MORT", "title": "Under-5 mortality rate", "unit": "per 1,000 births", "format": "number", "decimals": 1, "group": "Health", "polarity": "low"},
    {"code": "SH.STA.MMRT", "title": "Maternal mortality ratio", "unit": "per 100k births", "format": "number", "decimals": 0, "group": "Health", "polarity": "low"},
    {"code": "SH.IMM.IDPT", "title": "DPT immunization (% of infants)", "unit": "%", "format": "percent", "decimals": 0, "group": "Health", "polarity": "high"},
    {"code": "SH.IMM.MEAS", "title": "Measles immunization (% of infants)", "unit": "%", "format": "percent", "decimals": 0, "group": "Health", "polarity": "high"},
    {"code": "SE.PRM.ENRR", "title": "Primary school enrollment (% gross)", "unit": "% gross", "format": "percent", "decimals": 1, "group": "Education", "polarity": "high"},
    {"code": "SE.SEC.ENRR", "title": "Secondary school enrollment (% gross)", "unit": "% gross", "format": "percent", "decimals": 1, "group": "Education", "polarity": "high"},
    {"code": "SE.ADT.LITR.ZS", "title": "Adult literacy rate (15+)", "unit": "%", "format": "percent", "decimals": 1, "group": "Education", "polarity": "high"},
    {"code": "SE.ADT.1524.LT.ZS", "title": "Youth literacy rate (15–24)", "unit": "%", "format": "percent", "decimals": 1, "group": "Education", "polarity": "high"},
]


def fetch_one(meta: dict, refresh: bool) -> dict:
    code = meta["code"]
    dec = meta["decimals"]
    url = (
        f"https://api.worldbank.org/v2/country/{';'.join(PEERS)}/indicator/{code}"
        f"?date={YEAR_START}:{YEAR_END}&format=json&per_page=500"
    )
    cache = RAW_DIR / "health_education" / f"{code}.json"
    raw = fetch_json_cached(url, cache, refresh=refresh)
    rows = raw[1] if isinstance(raw, list) and len(raw) >= 2 and raw[1] else []

    by_iso: dict[str, dict[int, float]] = {c: {} for c in PEERS}
    for r in rows:
        iso = r.get("countryiso3code")
        val = r.get("value")
        yr_str = r.get("date")
        if iso in by_iso and val is not None and yr_str:
            v = round(float(val)) if dec == 0 else round(float(val), dec)
            by_iso[iso][int(yr_str)] = v

    years = list(range(YEAR_START, YEAR_END + 1))
    eth_series = [by_iso["ETH"].get(y) for y in years]
    peer_avg_series = []
    for y in years:
        vals = [by_iso[c].get(y) for c in PEERS if c != "ETH" and by_iso[c].get(y) is not None]
        if vals:
            avg = sum(vals) / len(vals)
            peer_avg_series.append(round(avg) if dec == 0 else round(avg, dec))
        else:
            peer_avg_series.append(None)

    eth_pts = [(y, v) for y, v in zip(years, eth_series) if v is not None]
    earliest = {"year": eth_pts[0][0], "value": eth_pts[0][1]} if eth_pts else None
    latest = {"year": eth_pts[-1][0], "value": eth_pts[-1][1]} if eth_pts else None

    return {
        **meta,
        "years": years,
        "eth": eth_series,
        "peer_avg": peer_avg_series,
        "earliest_eth": earliest,
        "latest_eth": latest,
        "sparse": len(eth_pts) < 10,
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    print(f"Fetching {len(INDICATORS)} Health & Education indicators...")
    results: dict[str, dict] = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(fetch_one, m, args.refresh): m["code"] for m in INDICATORS}
        for fut in as_completed(futs):
            c = futs[fut]
            results[c] = fut.result()

    ordered = [results[m["code"]] for m in INDICATORS]
    out_dir = PUBLIC_DATA_DIR / "health_education"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": "World Bank Open Data (WDI / WHO / UNICEF / UNESCO)",
        "source_url": "https://data.worldbank.org/country/ethiopia",
        "updated_at": today_iso(),
        "peers_included": [c for c in PEERS if c != "ETH"],
        "indicators": ordered,
    }
    (out_dir / "ethiopia_health_ed.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "worldbank-health-education",
            "title": "Health & Education Snapshot (Ethiopia vs East Africa Average)",
            "provider": "The World Bank / WHO / UNICEF / UNESCO UIS",
            "api_url": "https://api.worldbank.org/v2/country/{iso3}/indicator/{code}",
            "license": "CC BY 4.0",
            "license_url": "https://datacatalog.worldbank.org/public-licenses#cc-by",
            "downloaded_at": today_iso(),
            "year_range": f"{YEAR_START}-{YEAR_END}",
            "indicator_count": len(INDICATORS),
            "notes": "Child/maternal survival, immunization, enrollment, and literacy indicators for Ethiopia compared with the unweighted 4-peer East Africa average (KEN, RWA, TZA, UGA).",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_health_ed.json'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
