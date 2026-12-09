#!/usr/bin/env python3
"""Fetch audited bank statements and federal budget data from 360 Data (data.360ground.com)."""

from __future__ import annotations

import argparse
import json
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_bytes, register_source, today_iso

BASE_URL = "https://data.360ground.com"

# NBE fiscal-year-end ETB per USD rates (Ethiopian fiscal year ends ~30 June / 7 July)
# 2019EC is in progress and converted at ~160.8 ETB/USD.
FX_RATES: dict[str, dict] = {
    "2008EC": {"gregorian": "2015/16", "etb_per_usd": 21.8, "note": "NBE FY-end rate"},
    "2009EC": {"gregorian": "2016/17", "etb_per_usd": 23.1, "note": "NBE FY-end rate"},
    "2010EC": {"gregorian": "2017/18", "etb_per_usd": 27.3, "note": "NBE FY-end rate"},
    "2011EC": {"gregorian": "2018/19", "etb_per_usd": 28.9, "note": "NBE FY-end rate"},
    "2012EC": {"gregorian": "2019/20", "etb_per_usd": 35.0, "note": "NBE FY-end rate"},
    "2013EC": {"gregorian": "2020/21", "etb_per_usd": 43.7, "note": "NBE FY-end rate"},
    "2014EC": {"gregorian": "2021/22", "etb_per_usd": 52.1, "note": "NBE FY-end rate"},
    "2015EC": {"gregorian": "2022/23", "etb_per_usd": 54.6, "note": "NBE FY-end rate"},
    "2016EC": {"gregorian": "2023/24", "etb_per_usd": 57.5, "note": "NBE FY-end rate (pre-float)"},
    "2017EC": {"gregorian": "2024/25", "etb_per_usd": 134.5, "note": "NBE FY-end rate (post-float)"},
    "2018EC": {"gregorian": "2025/26", "etb_per_usd": 154.0, "note": "NBE FY-end rate"},
    "2019EC": {"gregorian": "2026/27", "etb_per_usd": 160.8, "note": "In-progress budget estimate"},
}

UNIT_DIVISOR_TO_ETB_B = {
    "units": 1_000_000_000.0,
    "thousands": 1_000_000.0,
    "millions": 1_000.0,
    "billions": 1.0,
}


def fetch_html_cached(url: str, cache_path: Path, refresh: bool = False) -> str:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    if cache_path.exists() and not refresh:
        return cache_path.read_text(encoding="utf-8")
    raw = fetch_bytes(url, timeout=25)
    text = raw.decode("utf-8", "ignore")
    cache_path.write_text(text, encoding="utf-8")
    return text


def decode_next_flight(html: str) -> str:
    chunks = re.findall(r'self\.__next_f\.push\(\[1,"(.*?)"\]\)', html)
    out: list[str] = []
    for chunk in chunks:
        try:
            out.append(json.loads('"' + chunk + '"'))
        except Exception:
            pass
    return "".join(out)


def extract_all_arrays(text: str, key: str) -> list[list]:
    results: list[list] = []
    pos = 0
    dec = json.JSONDecoder()
    while True:
        idx = text.find(key, pos)
        if idx < 0:
            break
        pos = idx + len(key)
        st = text.find("[", idx)
        if st < 0 or st - idx > 20:
            continue
        try:
            arr, _ = dec.raw_decode(text, st)
            if isinstance(arr, list):
                results.append(arr)
        except Exception:
            continue
    return results


def to_etb_billions(val: float | int | None, unit: str) -> float | None:
    if val is None:
        return None
    div = UNIT_DIVISOR_TO_ETB_B.get(unit)
    if not div:
        raise ValueError(f"Unsupported monetary unit: {unit}")
    return round(float(val) / div, 3)


def fetch_bank_series(slug: str, refresh: bool) -> list[dict]:
    html = fetch_html_cached(
        f"{BASE_URL}/companies/{slug}/",
        RAW_DIR / "institutions" / "companies" / f"{slug}.html",
        refresh=refresh,
    )
    flight = decode_next_flight(html)
    arrays = extract_all_arrays(flight, '"series":')
    for arr in arrays:
        if arr and isinstance(arr[0], dict):
            return arr
    return []


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    print("Fetching federal budget and banking sector data from data.360ground.com...")
    budget_html = fetch_html_cached(
        f"{BASE_URL}/budget/",
        RAW_DIR / "institutions" / "budget.html",
        refresh=args.refresh,
    )
    banking_html = fetch_html_cached(
        f"{BASE_URL}/sectors/banking/",
        RAW_DIR / "institutions" / "banking.html",
        refresh=args.refresh,
    )

    budget_flight = decode_next_flight(budget_html)
    budgets_arrays = extract_all_arrays(budget_flight, '"budgets":')
    raw_budgets = next((a for a in budgets_arrays if a and isinstance(a[0], dict)), [])
    if not raw_budgets:
        raise RuntimeError("Failed to parse budgets array from data.360ground.com/budget/")

    banking_flight = decode_next_flight(banking_html)
    members_arrays = extract_all_arrays(banking_flight, '"members":')
    raw_members = next((a for a in members_arrays if a and isinstance(a[0], dict)), [])
    if not raw_members:
        raise RuntimeError("Failed to parse members array from data.360ground.com/sectors/banking/")

    slugs = [m["company"]["slug"] for m in raw_members]
    print(f"Fetching multi-year statements for {len(slugs)} banks...")
    series_by_slug: dict[str, list[dict]] = {}
    with ThreadPoolExecutor(max_workers=6) as pool:
        futs = {pool.submit(fetch_bank_series, s, args.refresh): s for s in slugs}
        for fut in as_completed(futs):
            slug = futs[fut]
            series_by_slug[slug] = fut.result()

    all_ec_years: set[str] = set()
    banks_out: list[dict] = []
    for member in raw_members:
        comp = member["company"]
        slug = comp["slug"]
        latest = member.get("latest") or {}
        raw_series = series_by_slug.get(slug) or ([latest] if latest else [])

        series_map: dict[str, dict] = {}
        for row in raw_series:
            ec = (row.get("fiscalYear") or {}).get("ec")
            if not ec:
                continue
            unit = row.get("unit", "units")
            simple = row.get("simple") or {}
            all_ec_years.add(ec)
            series_map[ec] = {
                "net_profit_etb_b": to_etb_billions(simple.get("netProfit"), unit),
                "assets_etb_b": to_etb_billions(simple.get("totalAssets"), unit),
                "revenue_etb_b": to_etb_billions(simple.get("revenue"), unit),
            }

        latest_ec = (latest.get("fiscalYear") or {}).get("ec")
        latest_greg = (latest.get("fiscalYear") or {}).get("gregorian")
        latest_unit = latest.get("unit", "units")
        latest_simple = latest.get("simple") or {}
        yoy_np = (latest_simple.get("yoy") or {}).get("netProfit")

        listed = comp.get("listed") or {}
        banks_out.append(
            {
                "slug": slug,
                "name": (comp.get("name") or {}).get("en") or slug,
                "type": comp.get("type") or "commercial-bank",
                "founded": comp.get("founded"),
                "esx_ticker": listed.get("ticker") if isinstance(listed, dict) else None,
                "latest_ec": latest_ec,
                "latest_gregorian": latest_greg,
                "latest_net_profit_etb_b": to_etb_billions(latest_simple.get("netProfit"), latest_unit),
                "latest_assets_etb_b": to_etb_billions(latest_simple.get("totalAssets"), latest_unit),
                "latest_revenue_etb_b": to_etb_billions(latest_simple.get("revenue"), latest_unit),
                "yoy_profit_pct": round(float(yoy_np) * 100.0, 1) if yoy_np is not None else None,
                "years_reported": len(series_map),
                "series": series_map,
            }
        )

    banks_out.sort(
        key=lambda b: (b["latest_net_profit_etb_b"] is not None, b["latest_net_profit_etb_b"] or -1e9),
        reverse=True,
    )

    budgets_out: list[dict] = []
    for row in raw_budgets:
        fy = row.get("fiscalYear") or {}
        ec = fy.get("ec", "")
        unit = row.get("unit", "millions")
        b = row.get("budget") or {}
        ctx = b.get("context") or {}
        debt_obj = b.get("debt") or {}
        fx_info = FX_RATES.get(ec, {"etb_per_usd": 160.8})

        budgets_out.append(
            {
                "ec": ec,
                "gregorian": fy.get("gregorian", ""),
                "in_progress": ec == "2019EC",
                "expenditure_etb_b": to_etb_billions(b.get("totalExpenditure"), unit),
                "revised_expenditure_etb_b": to_etb_billions(b.get("revisedExpenditure"), unit),
                "revenue_etb_b": to_etb_billions(b.get("totalRevenue"), unit),
                "deficit_etb_b": to_etb_billions(b.get("deficit"), unit),
                "fx_etb_per_usd": fx_info["etb_per_usd"],
                "debt_pct_gdp": ctx.get("publicDebtPctOfGdp"),
                "domestic_debt_etb_b": (
                    to_etb_billions(debt_obj.get("domestic"), unit)
                    if debt_obj.get("domestic") is not None
                    else None
                ),
                "external_debt_usd_b": (
                    round(float(debt_obj["externalUsdMillions"]) / 1_000.0, 2)
                    if debt_obj.get("externalUsdMillions") is not None
                    else None
                ),
                "debt_as_of": debt_obj.get("asOf"),
            }
        )

    budgets_out.sort(key=lambda r: r["ec"])
    sorted_ec = sorted(all_ec_years)

    out_dir = PUBLIC_DATA_DIR / "institutions"
    out_dir.mkdir(parents=True, exist_ok=True)
    out_path = out_dir / "ethiopia_institutions.json"
    out_payload = {
        "country": "Ethiopia",
        "source": "360 Data (audited reports, Ministry of Finance & UNICEF)",
        "source_url": "https://data.360ground.com/",
        "updated_at": today_iso(),
        "fx_rates": FX_RATES,
        "fiscal_years": sorted_ec,
        "banks": banks_out,
        "budgets": budgets_out,
    }
    out_path.write_text(json.dumps(out_payload, separators=(",", ":")), encoding="utf-8")

    register_source(
        {
            "id": "360data-institutions-budget",
            "title": "Ethiopian Banks Financial Statements & Federal Budget (360 Data)",
            "provider": "360 Data / Audited Bank Statements / Ministry of Finance / UNICEF",
            "api_url": "https://data.360ground.com/",
            "license": "Check original documents & reuse terms before publishing",
            "license_url": "https://data.360ground.com/methodology/",
            "downloaded_at": today_iso(),
            "year_range": f"{budgets_out[0]['ec']}–{budgets_out[-1]['ec']}",
            "indicator_count": len(banks_out) + len(budgets_out),
            "notes": "Company figures re-present audited statements, annual reports, and prospectuses via data.360ground.com. Budget figures are proclaimed/approved totals; 2019 EC is converted at ~160.8 ETB/USD and prior years use NBE FY-end rates.",
        }
    )

    multi_year = sum(1 for b in banks_out if b["years_reported"] >= 3)
    print(
        f"Wrote {out_path} ({len(banks_out)} banks, {multi_year} multi-year >=3y, {len(budgets_out)} budget years)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
