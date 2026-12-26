"""Validate the root asset policy using Git's ignore semantics and synthetic paths."""
import json
import subprocess
import tempfile
import unittest
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]


class PublicAssetsTest(unittest.TestCase):
    def test_worker_routes(self):
        cfg = json.loads((ROOT / "wrangler.jsonc").read_text(encoding="utf-8"))
        self.assertEqual(cfg["name"], "charles16888-research")
        self.assertEqual(cfg["assets"]["directory"], ".")
        self.assertIs(cfg["workers_dev"], True)
        self.assertIs(cfg["preview_urls"], False)

    def test_static_scope(self):
        policy = (ROOT / ".assetsignore").read_text(encoding="utf-8")
        self.assertIn("**/.git", policy.splitlines())
        private = {
            ".git/config", ".git/HEAD", ".git/objects/pack/archive.pack",
            ".github/workflows/job.yml", ".env", ".wrangler/cache/flag",
            "wrangler.jsonc", "README.md", "tools/local.py", "tests/local.html",
            "calendar-service/config/private.json", "assets/_raw/series.csv",
            "assets/q2_forecast_revenue_overrides.json", "assets/backup.json",
            "reports/.draft/private.html", "reports/notes.txt",
            "reports/options/_artifact_provenance.json", "reports/a/.git/x.html",
        }
        public = {
            "index.html", "manifest.json", "categories.json", "category.html",
            "assets/main.js", "assets/style.css", "assets/calendar_events.json",
            "assets/chip_history/three_factor_ranking/2026-12-26.json",
            "assets/chip_history/three_factor_ranking/_index.json",
            "reports/extreme-movers/weekly_extreme_movers_2026_all.json",
            "reports/series/part/issue.html",
        }
        manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
        for item in manifest["entries"]:
            url = urlsplit(item["url"])
            if not url.netloc and not url.scheme and url.path:
                public.add(unquote(url.path).lstrip("/"))
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(["git", "init", "-q", tmp], check=True)
            (Path(tmp) / ".gitignore").write_text(policy, encoding="utf-8")
            result = subprocess.run(
                ["git", "-C", tmp, "check-ignore", "--no-index", "--stdin", "-z"],
                input=b"\0".join(p.encode() for p in sorted(private | public)) + b"\0",
                capture_output=True, check=True,
            )
        self.assertEqual(set(result.stdout.decode().rstrip("\0").split("\0")), private)
