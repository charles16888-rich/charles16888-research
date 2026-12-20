r"""
build_home_data.py
==================
Write assets/home_data.json: the small daily file behind the charles16888
homepage (sector treemap, five-day sector ranking, US breadth line).

Called at the end of tools/build_sectors_assets.py, so it ships with the
evening "sectors" family. It can also be run alone:

    python tools/build_home_data.py

Reads (read-only):
    E:\industry_map\sector_daily.db      per-sector change and turnover
    reports/us-watch/index.html          % of US stocks above their 50-day line

Every section keeps its own data date. When one source is not ready the
previous section is kept as is, so the page shows an older date instead of a
wrong number.
"""

from __future__ import annotations

import json
import re
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets" / "home_data.json"
SECTOR_DB = Path(r"E:\industry_map\sector_daily.db")
US_PAGE = ROOT / "reports" / "us-watch" / "index.html"
MIN_SECTORS = 40
US_DAYS = 250


def compound(changes: list[float]) -> float:
    total = 1.0
    for value in changes:
        total *= 1 + value / 100
    return round((total - 1) * 100, 2)


def sector_section(db: Path = SECTOR_DB) -> dict:
    con = sqlite3.connect(f"file:{db.as_posix()}?mode=ro", uri=True)
    try:
        days = [r[0] for r in con.execute(
            "select distinct date from sector_daily_main order by date desc limit 5")][::-1]
        if len(days) < 5:
            raise ValueError(f"only {len(days)} trading days in {db.name}")
        rows = con.execute(
            "select sub_industry, avg_chg, total_turnover, n_stocks, n_up, n_down "
            "from sector_daily_main where date=? order by total_turnover desc", (days[-1],)).fetchall()
        week: dict[str, list[float]] = {}
        for name, change in con.execute(
                f"select sub_industry, avg_chg from sector_daily_main where date in ({','.join('?' * 5)}) order by date", days):
            if change is not None:
                week.setdefault(name, []).append(change)
    finally:
        con.close()
    rows = [r for r in rows if r[1] is not None and r[2] is not None]
    if len(rows) < MIN_SECTORS:
        raise ValueError(f"{days[-1]} has only {len(rows)} sectors")
    return {
        "date": days[-1],
        # name, change %, turnover (100M TWD), stocks, up, down, five-day change %
        "rows": [[n, round(c, 2), round(t / 1e8, 2), k, u, d, compound(week[n]) if len(week.get(n, [])) == 5 else None]
                 for n, c, t, k, u, d in rows],
        "week": [days[0], days[-1]],
    }


def us_section(page: Path = US_PAGE) -> dict:
    text = page.read_text(encoding="utf-8", errors="replace")

    def series(key: str) -> list:
        m = re.search(rf'"{key}":(\[[^\]]*\])', text)
        if not m:
            raise ValueError(f"{key} not found in {page.name}")
        return json.loads(m.group(1))

    dates, above = series("dates"), series("above50")
    if len(dates) != len(above) or len(dates) < 60:
        raise ValueError(f"US breadth series do not line up: {len(dates)} dates, {len(above)} values")
    pairs = [[d, round(v, 1)] for d, v in zip(dates, above) if v is not None][-US_DAYS:]
    return {"date": pairs[-1][0], "above50": pairs}


def main() -> int:
    try:
        data = json.loads(OUT.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        data = {}
    data["schema_version"] = 1
    failed = 0
    for key, build in (("sectors", sector_section), ("us", us_section)):
        try:
            fresh = build()
        except Exception as exc:  # noqa: BLE001 - keep the previous section, report, go on
            failed += 1
            print(f"[WARN] home_data {key}: {type(exc).__name__}: {exc}; previous section kept")
            continue
        old = data.get(key) or {}
        if fresh["date"] < old.get("date", ""):
            failed += 1
            print(f"[WARN] home_data {key}: source date {fresh['date']} is older than {old['date']}; previous section kept")
            continue
        data[key] = fresh
    if "sectors" not in data:
        print("[WARN] home_data: no sector data yet, nothing written")
        return 1
    OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    print(f"[OK] home_data.json sectors {data['sectors']['date']} x {len(data['sectors']['rows'])}, us {data.get('us', {}).get('date', '-')}")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
