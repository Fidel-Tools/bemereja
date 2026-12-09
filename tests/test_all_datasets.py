import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CLEAN = ROOT / "public" / "data" / "clean"


class AllDatasetsTests(unittest.TestCase):
    def test_population_dataset(self):
        data = json.loads((CLEAN / "population" / "ethiopia_pyramid.json").read_text(encoding="utf-8"))
        self.assertEqual(len(data["age_bands"]), 17)
        self.assertGreaterEqual(len(data["years"]), 80)
        y2024 = next(y for y in data["years"] if y["year"] == 2024)
        self.assertEqual(len(y2024["male"]), 17)
        self.assertEqual(len(y2024["female"]), 17)
        cohort_sum = sum(y2024["male"]) + sum(y2024["female"])
        self.assertGreater(max(y2024["male"]), 5_000_000)
        self.assertLessEqual(abs(cohort_sum - y2024["total"]) / y2024["total"], 0.02)

    def test_energy_dataset(self):
        data = json.loads((CLEAN / "energy" / "ethiopia_energy.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["power_mix"]), 15)
        self.assertGreaterEqual(len(data["access"]), 15)
        self.assertGreaterEqual(len(data["peer_comparison"]), 4)

    def test_climate_dataset(self):
        data = json.loads((CLEAN / "climate" / "ethiopia_climate.json").read_text(encoding="utf-8"))
        self.assertEqual(len(data["cities"]), 6)
        self.assertEqual(len(data["months"]), 12)
        for city in data["cities"]:
            self.assertEqual(len(city["normal_rain_mm"]), 12)
            self.assertGreaterEqual(len(city["annual"]), 20)

    def test_birr_dataset(self):
        data = json.loads((CLEAN / "birr" / "ethiopia_birr.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["annual"]), 30)
        self.assertGreaterEqual(len(data["monthly_float"]), 5)

    def test_trade_dataset(self):
        data = json.loads((CLEAN / "trade" / "ethiopia_trade.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["annual"]), 20)
        self.assertGreaterEqual(len(data["top_exports"]), 5)
        self.assertGreaterEqual(len(data["export_partners"]), 5)
        self.assertGreaterEqual(len(data["import_partners"]), 5)

    def test_agriculture_dataset(self):
        data = json.loads((CLEAN / "agriculture" / "ethiopia_agriculture.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["crops"]), 5)
        self.assertGreaterEqual(len(data["yield_years"]), 15)

    def test_health_education_dataset(self):
        data = json.loads((CLEAN / "health_education" / "ethiopia_health_ed.json").read_text(encoding="utf-8"))
        self.assertEqual(len(data["indicators"]), 9)

    def test_regions_dataset(self):
        gj = json.loads((CLEAN / "regions" / "ethiopia_adm1.geojson").read_text(encoding="utf-8"))
        stats = json.loads((CLEAN / "regions" / "regional_stats.json").read_text(encoding="utf-8"))
        self.assertEqual(len(gj["features"]), 11)
        self.assertEqual(len(stats["regions"]), 11)
        all_pts = []
        for feat in gj["features"]:
            geom = feat["geometry"]
            polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
            for poly in polys:
                for ring in poly:
                    all_pts.extend(ring)
        lons = [p[0] for p in all_pts]
        lats = [p[1] for p in all_pts]
        self.assertLessEqual(min(lons), 33.2)
        self.assertGreaterEqual(max(lons), 47.5)
        self.assertLessEqual(min(lats), 3.6)
        self.assertGreaterEqual(max(lats), 14.7)

    def test_institutions_dataset(self):
        data = json.loads((CLEAN / "institutions" / "ethiopia_institutions.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["banks"]), 25)
        self.assertGreaterEqual(len(data["budgets"]), 9)
        by_slug = {b["slug"]: b for b in data["banks"]}
        for major in ("cbe", "awash-bank", "dashen-bank"):
            self.assertIn(major, by_slug)
            self.assertGreaterEqual(len(by_slug[major]["series"]), 5)
        b2019 = next(b for b in data["budgets"] if b["ec"] == "2019EC")
        self.assertGreater(b2019["expenditure_etb_b"], 2000)
        for ec in data["fiscal_years"]:
            self.assertIn(ec, data["fx_rates"])


if __name__ == "__main__":
    unittest.main()
