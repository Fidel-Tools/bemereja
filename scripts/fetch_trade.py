#!/usr/bin/env python3
"""Fetch Ethiopia merchandise/goods trade (World Bank) and HS2/Partner breakdown (UN Comtrade)."""

from __future__ import annotations

import argparse
import json

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

YEAR_START = 2000
YEAR_END = 2024

COMTRADE_HS_REF = "https://comtradeapi.un.org/files/v1/app/reference/HS.json"
COMTRADE_PARTNER_REF = "https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json"

HS2_FALLBACK_LABELS = {
    "06": "Live trees, plants & cut flowers",
    "07": "Edible vegetables & pulses",
    "09": "Coffee, tea, maté & spices",
    "12": "Oil seeds (sesame, niger seed)",
    "27": "Mineral fuels & oils",
    "41": "Raw hides, skins & leather",
    "61": "Knitted apparel & clothing",
    "62": "Woven apparel & clothing",
    "71": "Gold, pearls & precious stones",
    "88": "Aircraft & aerospace parts",
}


def fetch_wb_eth(code: str, refresh: bool) -> dict[int, float]:
    url = (
        f"https://api.worldbank.org/v2/country/ETH/indicator/{code}"
        f"?date={YEAR_START}:{YEAR_END}&format=json&per_page=100"
    )
    cache = RAW_DIR / "trade" / f"wb_{code}.json"
    raw = fetch_json_cached(url, cache, refresh=refresh)
    out: dict[int, float] = {}
    if isinstance(raw, list) and len(raw) >= 2 and raw[1]:
        for r in raw[1]:
            if r.get("date") and r.get("value") is not None:
                out[int(r["date"])] = round(float(r["value"]) / 1e6, 1)  # USD Millions
    return out


def load_comtrade_refs(refresh: bool) -> tuple[dict[str, str], dict[int, str]]:
    hs_raw = fetch_json_cached(COMTRADE_HS_REF, RAW_DIR / "trade" / "ref_hs.json", refresh=refresh, timeout=45)
    partner_raw = fetch_json_cached(
        COMTRADE_PARTNER_REF, RAW_DIR / "trade" / "ref_partner.json", refresh=refresh, timeout=45
    )
    hs_map: dict[str, str] = {}
    for item in hs_raw.get("results", []):
        cid = str(item.get("id", ""))
        if len(cid) == 2:
            txt = str(item.get("text", cid))
            # Strip leading "09 - " prefix if present
            if " - " in txt:
                txt = txt.split(" - ", 1)[1]
            hs_map[cid] = txt

    partner_map: dict[int, str] = {}
    for item in partner_raw.get("results", []):
        try:
            pid = int(item.get("id"))
        except (TypeError, ValueError):
            continue
        partner_map[pid] = str(item.get("text", pid))
    return hs_map, partner_map


def fetch_comtrade_preview(url: str, cache_name: str, refresh: bool) -> list[dict]:
    raw = fetch_json_cached(url, RAW_DIR / "trade" / cache_name, refresh=refresh, timeout=45)
    return raw.get("data", []) if isinstance(raw, dict) else []


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    merch_exp = fetch_wb_eth("TX.VAL.MRCH.CD.WT", args.refresh)
    merch_imp = fetch_wb_eth("TM.VAL.MRCH.CD.WT", args.refresh)
    gs_exp = fetch_wb_eth("NE.EXP.GNFS.CD", args.refresh)
    gs_imp = fetch_wb_eth("NE.IMP.GNFS.CD", args.refresh)

    years = sorted(set(merch_exp.keys()) | set(merch_imp.keys()) | set(gs_exp.keys()) | set(gs_imp.keys()))
    annual = [
        {
            "year": yr,
            "merch_exports_m": merch_exp.get(yr),
            "merch_imports_m": merch_imp.get(yr),
            "gs_exports_m": gs_exp.get(yr),
            "gs_imports_m": gs_imp.get(yr),
            "merch_balance_m": round(merch_exp[yr] - merch_imp[yr], 1)
            if yr in merch_exp and yr in merch_imp
            else None,
        }
        for yr in years
    ]

    hs_map, partner_map = load_comtrade_refs(args.refresh)

    # Try 2023 then 2022 on UN Comtrade for Ethiopia (reporterCode=231)
    comtrade_year = 2023
    hs_rows = fetch_comtrade_preview(
        f"https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=231&period=2023&partnerCode=0&flowCode=X&cmdCode=AG2",
        "comtrade_hs2_2023.json",
        args.refresh,
    )
    if len(hs_rows) < 5:
        comtrade_year = 2022
        hs_rows = fetch_comtrade_preview(
            f"https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=231&period=2022&partnerCode=0&flowCode=X&cmdCode=AG2",
            "comtrade_hs2_2022.json",
            args.refresh,
        )

    # Deduplicate by cmdCode taking max primaryValue (official C00/mot=0)
    by_cmd: dict[str, float] = {}
    for r in hs_rows:
        if r.get("partner2Code", 0) != 0 or r.get("motCode", 0) != 0:
            continue
        cmd = str(r.get("cmdCode", ""))
        val = float(r.get("primaryValue") or 0.0)
        if len(cmd) == 2 and val > 0:
            by_cmd[cmd] = max(by_cmd.get(cmd, 0.0), val)

    total_hs_val = max(1.0, sum(by_cmd.values()))
    top_exports = [
        {
            "code": cmd,
            "name": HS2_FALLBACK_LABELS.get(cmd, hs_map.get(cmd, f"HS {cmd}")),
            "value_m": round(val / 1e6, 1),
            "share_pct": round((val / total_hs_val) * 100, 1),
        }
        for cmd, val in sorted(by_cmd.items(), key=lambda x: x[1], reverse=True)[:12]
    ]

    def parse_partners(flow: str) -> list[dict]:
        rows = fetch_comtrade_preview(
            f"https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=231&period={comtrade_year}&flowCode={flow}&cmdCode=TOTAL",
            f"comtrade_partners_{flow}_{comtrade_year}.json",
            args.refresh,
        )
        by_p: dict[int, float] = {}
        world_total = 0.0
        for r in rows:
            if r.get("partner2Code", 0) != 0 or r.get("motCode", 0) != 0:
                continue
            pid = int(r.get("partnerCode", 0))
            val = float(r.get("primaryValue") or 0.0)
            if pid == 0:
                world_total = max(world_total, val)
            elif val > 0:
                by_p[pid] = max(by_p.get(pid, 0.0), val)
        denom = max(1.0, world_total or sum(by_p.values()))
        return [
            {
                "partner_code": pid,
                "name": partner_map.get(pid, f"Partner {pid}"),
                "value_m": round(val / 1e6, 1),
                "share_pct": round((val / denom) * 100, 1),
            }
            for pid, val in sorted(by_p.items(), key=lambda x: x[1], reverse=True)[:12]
        ]

    export_partners = parse_partners("X")
    import_partners = parse_partners("M")

    out_dir = PUBLIC_DATA_DIR / "trade"
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "country": "Ethiopia",
        "comtrade_year": comtrade_year,
        "source": "UN Comtrade & World Bank WDI",
        "source_url": "https://comtradeplus.un.org/",
        "updated_at": today_iso(),
        "annual": annual,
        "top_exports": top_exports,
        "export_partners": export_partners,
        "import_partners": import_partners,
    }
    (out_dir / "ethiopia_trade.json").write_text(
        json.dumps(payload, separators=(",", ":")), encoding="utf-8"
    )

    register_source(
        {
            "id": "uncomtrade-ethiopia-trade",
            "title": f"Ethiopia Trade, Top Exports & Partners (UN Comtrade {comtrade_year} & World Bank)",
            "provider": "UN Comtrade / The World Bank",
            "api_url": "https://comtradeapi.un.org/public/v1/preview/C/A/HS",
            "license": "UN Open Data / CC BY 4.0",
            "license_url": "https://comtradeplus.un.org/",
            "downloaded_at": today_iso(),
            "year_range": f"{years[0]}-{years[-1]}",
            "indicator_count": 4,
            "notes": f"Annual merchandise and goods/services exports & imports (2000–2024), plus {comtrade_year} HS2 commodity and bilateral partner breakdown.",
        }
    )
    print(f"Wrote {out_dir / 'ethiopia_trade.json'} (Comtrade {comtrade_year}, {len(top_exports)} commodities)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
