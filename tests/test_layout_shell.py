from __future__ import annotations

import json
import re
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_home_data as bhd  # noqa: E402


class LayoutShellTests(unittest.TestCase):
    """2026-12-20 layout: homepage and category pages are drawn by assets/layout.js."""

    def setUp(self) -> None:
        self.js = (ROOT / "assets" / "layout.js").read_text(encoding="utf-8")

    def test_shell_pages_load_the_layout_files(self) -> None:
        for page, css in (("index.html", "layout-home.css"), ("category.html", "layout-category.css")):
            with self.subTest(page=page):
                html = (ROOT / page).read_text(encoding="utf-8")
                self.assertIn("assets/layout.js", html)
                self.assertIn("assets/" + css, html)
                self.assertIn('name="robots" content="noindex', html)
                for ref in re.findall(r'(?:src|href)="(assets/[^"?]+)', html):
                    self.assertTrue((ROOT / ref).is_file(), ref)

    def test_shell_pages_link_to_the_simplified_site(self) -> None:
        for page in ("index.html", "category.html"):
            with self.subTest(page=page):
                html = (ROOT / page).read_text(encoding="utf-8")
                self.assertEqual(1, html.count('<a class="lang" href="https://charles16888-cn.pages.dev/"'))
        self.assertIn("lg.href += 'category.html' + location.search", self.js)

    def test_home_does_not_read_stale_market_summary(self) -> None:
        self.assertNotIn("market_summary", self.js)

    def test_home_data_has_current_shape(self) -> None:
        data = json.loads((ROOT / "assets" / "home_data.json").read_text(encoding="utf-8"))
        self.assertGreaterEqual(len(data["sectors"]["rows"]), bhd.MIN_SECTORS)
        self.assertTrue(all(len(row) == 7 for row in data["sectors"]["rows"]))
        self.assertRegex(data["sectors"]["date"], r"^\d{4}-\d\d-\d\d$")
        self.assertEqual(data["us"]["date"], data["us"]["above50"][-1][0])

    def test_covers_point_at_published_entries(self) -> None:
        covers = json.loads((ROOT / "assets" / "news_covers.json").read_text(encoding="utf-8"))["covers"]
        ids = {e["id"] for e in json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))["entries"]}
        self.assertTrue(covers)
        self.assertEqual(set(), set(covers) - ids)


class HomeDataFallbackTests(unittest.TestCase):
    def run_main(self, previous: dict, **patches) -> tuple[int, dict]:
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "home_data.json"
            out.write_text(json.dumps(previous), encoding="utf-8")
            with mock.patch.object(bhd, "OUT", out), mock.patch("builtins.print"):
                with mock.patch.multiple(bhd, **patches):
                    code = bhd.main()
            return code, json.loads(out.read_text(encoding="utf-8"))

    def test_failed_source_keeps_previous_section(self) -> None:
        old = {"sectors": {"date": "2026-12-18", "rows": [["x"]]}, "us": {"date": "2026-12-17"}}
        boom = mock.Mock(side_effect=sqlite3.OperationalError("locked"))
        code, data = self.run_main(old, sector_section=boom, us_section=lambda: {"date": "2026-12-18"})
        self.assertEqual(1, code)
        self.assertEqual(old["sectors"], data["sectors"])
        self.assertEqual("2026-12-18", data["us"]["date"])

    def test_older_source_never_replaces_newer_section(self) -> None:
        old = {"sectors": {"date": "2026-12-18", "rows": []}, "us": {"date": "2026-12-17"}}
        _, data = self.run_main(old, sector_section=lambda: {"date": "2026-12-16", "rows": []}, us_section=lambda: {"date": "2026-12-17"})
        self.assertEqual("2026-12-18", data["sectors"]["date"])


if __name__ == "__main__":
    unittest.main()
