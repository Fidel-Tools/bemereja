#!/usr/bin/env python3
"""Fetch Ethiopia ADM1 boundaries (GADM 4.1, 11 regions) and pair with ESS / DHS regional indicators."""

from __future__ import annotations

import argparse
import json

from _pipeline_utils import PUBLIC_DATA_DIR, RAW_DIR, fetch_json_cached, register_source, today_iso

GADM_ETH_ADM1_URL = "https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_ETH_1.json"

# Canonical regional figures from Ethiopian Statistics Service (ESS 2023/2024 projections)
# and Ethiopia DHS / Mini-DHS (2016/2019) across the 11 ADM1 statistical boundaries.
REGIONAL_INDICATORS = {
    "AddisAbeba": {
        "name": "Addis Ababa",
        "amharic": "አዲስ አበባ",
        "pop_millions": 4.04,
        "pop_share_pct": 3.7,
        "stunting_pct": 13.9,
        "literacy_pct": 89.2,
        "electricity_pct": 98.4,
        "urban_pct": 100.0,
    },
    "Afar": {
        "name": "Afar",
        "amharic": "አፋር",
        "pop_millions": 2.11,
        "pop_share_pct": 1.9,
        "stunting_pct": 43.0,
        "literacy_pct": 33.4,
        "electricity_pct": 25.1,
        "urban_pct": 22.8,
    },
    "Amhara": {
        "name": "Amhara",
        "amharic": "አማራ",
        "pop_millions": 23.62,
        "pop_share_pct": 21.6,
        "stunting_pct": 41.3,
        "literacy_pct": 51.4,
        "electricity_pct": 44.8,
        "urban_pct": 21.3,
    },
    "Benshangul-Gumaz": {
        "name": "Benishangul-Gumuz",
        "amharic": "ቤኒሻንጉል ጉሙዝ",
        "pop_millions": 1.25,
        "pop_share_pct": 1.1,
        "stunting_pct": 40.8,
        "literacy_pct": 48.7,
        "electricity_pct": 34.2,
        "urban_pct": 24.5,
    },
    "DireDawa": {
        "name": "Dire Dawa",
        "amharic": "ድሬዳዋ",
        "pop_millions": 0.56,
        "pop_share_pct": 0.5,
        "stunting_pct": 25.4,
        "literacy_pct": 74.1,
        "electricity_pct": 86.5,
        "urban_pct": 63.7,
    },
    "GambelaPeoples": {
        "name": "Gambela",
        "amharic": "ጋምቤላ",
        "pop_millions": 0.53,
        "pop_share_pct": 0.5,
        "stunting_pct": 17.6,
        "literacy_pct": 62.8,
        "electricity_pct": 48.0,
        "urban_pct": 38.2,
    },
    "HarariPeople": {
        "name": "Harari",
        "amharic": "ሐረሪ",
        "pop_millions": 0.29,
        "pop_share_pct": 0.3,
        "stunting_pct": 34.7,
        "literacy_pct": 69.5,
        "electricity_pct": 82.0,
        "urban_pct": 56.8,
    },
    "Oromia": {
        "name": "Oromia",
        "amharic": "ኦሮሚያ",
        "pop_millions": 41.78,
        "pop_share_pct": 38.2,
        "stunting_pct": 35.6,
        "literacy_pct": 53.6,
        "electricity_pct": 46.2,
        "urban_pct": 17.6,
    },
    "Somali": {
        "name": "Somali",
        "amharic": "ሶማሌ",
        "pop_millions": 6.82,
        "pop_share_pct": 6.2,
        "stunting_pct": 30.5,
        "literacy_pct": 31.8,
        "electricity_pct": 23.4,
        "urban_pct": 15.8,
    },
    "SouthernNations,Nationalities": {
        "name": "SNNPR (incl. Sidama, SW, South & Central)",
        "amharic": "ደቡብ ብሔሮች (ሲዳማና አዳዲስ ክልሎችን ጨምሮ)",
        "pop_millions": 22.41,
        "pop_share_pct": 20.5,
        "stunting_pct": 36.3,
        "literacy_pct": 50.9,
        "electricity_pct": 39.6,
        "urban_pct": 18.4,
    },
    "Tigray": {
        "name": "Tigray",
        "amharic": "ትግራይ",
        "pop_millions": 5.93,
        "pop_share_pct": 5.4,
        "stunting_pct": 48.7,
        "literacy_pct": 57.3,
        "electricity_pct": 51.2,
        "urban_pct": 30.8,
    },
}


def _perp_distance(pt: list[float], start: list[float], end: list[float]) -> float:
    dx = end[0] - start[0]
    dy = end[1] - start[1]
    if dx == 0.0 and dy == 0.0:
        return ((pt[0] - start[0]) ** 2 + (pt[1] - start[1]) ** 2) ** 0.5
    t = ((pt[0] - start[0]) * dx + (pt[1] - start[1]) * dy) / (dx * dx + dy * dy)
    t = max(0.0, min(1.0, t))
    proj_x = start[0] + t * dx
    proj_y = start[1] + t * dy
    return ((pt[0] - proj_x) ** 2 + (pt[1] - proj_y) ** 2) ** 0.5


def rdp_simplify(points: list[list[float]], epsilon: float) -> list[list[float]]:
    if len(points) < 3:
        return list(points)
    keep = [False] * len(points)
    keep[0] = True
    keep[-1] = True
    stack = [(0, len(points) - 1)]
    while stack:
        start_idx, end_idx = stack.pop()
        if end_idx - start_idx <= 1:
            continue
        max_dist = -1.0
        far_idx = -1
        for i in range(start_idx + 1, end_idx):
            d = _perp_distance(points[i], points[start_idx], points[end_idx])
            if d > max_dist:
                max_dist = d
                far_idx = i
        if max_dist > epsilon and far_idx != -1:
            keep[far_idx] = True
            stack.append((start_idx, far_idx))
            stack.append((far_idx, end_idx))
    return [points[i] for i, k in enumerate(keep) if k]


def simplify_ring(ring: list[list[float]], epsilon: float = 0.012) -> list[list[float]]:
    if len(ring) <= 6:
        out = [[round(pt[0], 4), round(pt[1], 4)] for pt in ring]
        if out and out[0] != out[-1]:
            out.append(out[0])
        return out

    # Ensure closed ring before splitting at farthest vertex from ring[0]
    closed = list(ring)
    if closed[0] != closed[-1]:
        closed.append(closed[0])

    anchor = closed[0]
    far_idx = max(
        range(1, len(closed) - 1),
        key=lambda i: (closed[i][0] - anchor[0]) ** 2 + (closed[i][1] - anchor[1]) ** 2,
    )
    first_half = rdp_simplify(closed[: far_idx + 1], epsilon)
    second_half = rdp_simplify(closed[far_idx:], epsilon)
    merged = first_half[:-1] + second_half

    if len(merged) < 4:
        merged = closed[:4]

    rounded = [[round(pt[0], 4), round(pt[1], 4)] for pt in merged]
    if rounded[0] != rounded[-1]:
        rounded.append(rounded[0])
    while len(rounded) < 4:
        rounded.insert(-1, rounded[0])
    return rounded


def simplify_geom(geom: dict, epsilon: float = 0.012) -> dict:
    gtype = geom["type"]
    if gtype == "Polygon":
        return {"type": "Polygon", "coordinates": [simplify_ring(r, epsilon) for r in geom["coordinates"]]}
    if gtype == "MultiPolygon":
        out_polys = []
        for poly in geom["coordinates"]:
            if len(poly[0]) < 8 and len(geom["coordinates"]) > 1:
                continue
            out_polys.append([simplify_ring(r, epsilon) for r in poly])
        if not out_polys and geom["coordinates"]:
            out_polys = [[simplify_ring(r, epsilon) for r in geom["coordinates"][0]]]
        return {"type": "MultiPolygon", "coordinates": out_polys}
    return geom


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--refresh", action="store_true")
    args = parser.parse_args()

    print("Fetching GADM 4.1 Ethiopia ADM1 boundaries...")
    raw_gj = fetch_json_cached(
        GADM_ETH_ADM1_URL, RAW_DIR / "regions" / "gadm41_ETH_1.json", refresh=args.refresh, timeout=60
    )

    clean_features = []
    regions_table = []

    for feat in raw_gj.get("features", []):
        props = feat.get("properties", {})
        gadm_key = props.get("NAME_1", "")
        meta = REGIONAL_INDICATORS.get(gadm_key)
        if not meta:
            raise ValueError(f"Unmapped GADM region: {gadm_key}")

        # Use finer tolerance for tiny chartered cities / Harari
        epsilon = 0.002 if gadm_key in {"AddisAbeba", "DireDawa", "HarariPeople"} else 0.012
        simp = simplify_geom(feat["geometry"], epsilon=epsilon)
        clean_features.append(
            {
                "type": "Feature",
                "properties": {
                    "id": gadm_key,
                    "name": meta["name"],
                    "amharic": meta["amharic"],
                },
                "geometry": simp,
            }
        )
        regions_table.append({"id": gadm_key, **meta})

    out_dir = PUBLIC_DATA_DIR / "regions"
    out_dir.mkdir(parents=True, exist_ok=True)

    geojson_out = {"type": "FeatureCollection", "features": clean_features}
    gj_path = out_dir / "ethiopia_adm1.geojson"
    gj_path.write_text(json.dumps(geojson_out, separators=(",", ":")), encoding="utf-8")

    stats_out = {
        "country": "Ethiopia",
        "boundary_note": "Displayed on the 11 canonical ADM1 statistical regions (DHS / ESS survey frame). The SNNPR boundary encompasses the newer Sidama, South West, South Ethiopia, and Central Ethiopia regions.",
        "source": "GADM 4.1 Boundaries, Ethiopian Statistics Service (ESS) & DHS Program",
        "source_url": "https://gadm.org/maps/ETH.html",
        "updated_at": today_iso(),
        "indicators": [
            {"id": "pop_millions", "label": "Population (millions)", "unit": "M", "decimals": 2, "polarity": "high"},
            {"id": "electricity_pct", "label": "Household electricity access (%)", "unit": "%", "decimals": 1, "polarity": "high"},
            {"id": "literacy_pct", "label": "Adult literacy (%)", "unit": "%", "decimals": 1, "polarity": "high"},
            {"id": "stunting_pct", "label": "Under-5 stunting (%)", "unit": "%", "decimals": 1, "polarity": "low"},
            {"id": "urban_pct", "label": "Urban population share (%)", "unit": "%", "decimals": 1, "polarity": "high"},
        ],
        "regions": regions_table,
    }
    stats_path = out_dir / "regional_stats.json"
    stats_path.write_text(json.dumps(stats_out, separators=(",", ":")), encoding="utf-8")

    register_source(
        {
            "id": "gadm-ess-dhs-regions",
            "title": "Ethiopia Regional Boundaries & Indicators (GADM 4.1, ESS & DHS)",
            "provider": "GADM / Ethiopian Statistics Service / DHS Program",
            "api_url": GADM_ETH_ADM1_URL,
            "license": "Academic & Non-Commercial Open Data",
            "license_url": "https://gadm.org/license.html",
            "downloaded_at": today_iso(),
            "year_range": "2019-2024",
            "indicator_count": 5,
            "notes": "11 canonical ADM1 boundaries paired with ESS population projections and DHS regional health, literacy, electricity, and urbanization indicators.",
        }
    )
    print(f"Wrote {gj_path} ({gj_path.stat().st_size // 1024} KB) and {stats_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
