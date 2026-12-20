from __future__ import annotations

import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class HomePageDataTests(unittest.TestCase):
    """2026-12-20: four homepage errors fixed in assets/main.js must not come back."""

    def setUp(self) -> None:
        self.js = (ROOT / "assets" / "main.js").read_text(encoding="utf-8")
        self.manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))

    def test_cover_numbers_do_not_use_stale_market_summary(self) -> None:
        code = re.sub(r"//.*", "", self.js)
        self.assertNotIn("market_summary", code)
        self.assertIn("/assets/market_pulse.json", code)

    def test_market_pulse_has_the_fields_the_cover_reads(self) -> None:
        rows = json.loads((ROOT / "assets" / "market_pulse.json").read_text(encoding="utf-8"))
        last = max(rows, key=lambda r: r["date"])
        for key in ("sectors_up", "sectors_total", "sectors_avg_pct", "turnover_billion", "up_concentration_pct",
                    "limit_up_twse", "limit_up_tpex", "limit_down_twse", "limit_down_tpex"):
            self.assertIsInstance(last.get(key), (int, float), key)

    def test_investor_conferences_are_grouped_by_day(self) -> None:
        self.assertIn("groupInvestorConferences(upcoming)", self.js)

    def test_labels_never_print_undefined(self) -> None:
        self.assertNotIn("TYPE_LABELS[entry.type] || entry.type;", self.js)

    def test_entries_newer_than_manifest_today_are_listed(self) -> None:
        self.assertNotIn("e.date === STATE.manifest.today", self.js)


if __name__ == "__main__":
    unittest.main()
