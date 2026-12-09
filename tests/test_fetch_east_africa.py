import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import fetch_east_africa as pipeline  # noqa: E402


class CleanIndicatorTests(unittest.TestCase):
    def setUp(self):
        self.countries = ["ETH", "KEN"]
        self.meta = {
            "code": "TEST.IND",
            "title": "Test Indicator",
            "short_title": "Test",
            "unit": "%",
            "format": "percent",
            "decimals": 1,
            "category": "Economy",
            "polarity": "low",
        }

    def test_deduplicates_and_pads_missing_years(self):
        rows = [
            {"countryiso3code": "ETH", "date": "2020", "value": 10.14, "indicator": {"value": "WB Name"}},
            {"countryiso3code": "ETH", "date": "2020", "value": 10.26, "indicator": {"value": "WB Name"}},
            {"countryiso3code": "ETH", "date": "2022", "value": 14.56, "indicator": {"value": "WB Name"}},
            {"countryiso3code": "KEN", "date": "2021", "value": 20.0, "indicator": {"value": "WB Name"}},
        ]
        clean, manifest = pipeline.clean_indicator(self.meta, rows, self.countries)

        self.assertEqual(clean["years"], [2020, 2021, 2022])
        self.assertEqual(clean["series"]["ETH"], [10.3, None, 14.6])
        self.assertEqual(clean["series"]["KEN"], [None, 20.0, None])
        self.assertEqual(clean["polarity"], "low")
        self.assertEqual(manifest["polarity"], "low")
        self.assertEqual(manifest["latest_eth"], {"year": 2022, "value": 14.6})
        self.assertEqual(manifest["earliest_eth"], {"year": 2020, "value": 10.3})
        self.assertEqual(manifest["eth_sparkline"], [[2020, 10.3], [2022, 14.6]])
        self.assertTrue(manifest["sparse"])

    def test_non_sparse_when_eth_has_at_least_10_points(self):
        rows = [
            {"countryiso3code": "ETH", "date": str(2010 + i), "value": float(i), "indicator": {"value": "WB"}}
            for i in range(10)
        ]
        _, manifest = pipeline.clean_indicator(self.meta, rows, self.countries)
        self.assertFalse(manifest["sparse"])
        self.assertEqual(manifest["eth_points"], 10)

    def test_raises_when_no_valid_observations(self):
        rows = [{"countryiso3code": "ETH", "date": "2020", "value": None}]
        with self.assertRaises(ValueError):
            pipeline.clean_indicator(self.meta, rows, self.countries)


class GeneratedDataTests(unittest.TestCase):
    def test_clean_manifest_and_files_exist(self):
        manifest_path = ROOT / "public" / "data" / "clean" / "east_africa" / "manifest.json"
        self.assertTrue(manifest_path.exists(), "manifest.json must exist under public/data/clean/east_africa/")
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(manifest["indicators"]), 24)
        for entry in manifest["indicators"]:
            self.assertIn(entry.get("polarity"), {"high", "low", "neutral"})
            ind_file = ROOT / "public" / "data" / "clean" / "east_africa" / f"{entry['code']}.json"
            self.assertTrue(ind_file.exists(), f"Missing {ind_file}")
            payload = json.loads(ind_file.read_text(encoding="utf-8"))
            self.assertEqual(len(payload["years"]), len(payload["series"]["ETH"]))


if __name__ == "__main__":
    unittest.main()
