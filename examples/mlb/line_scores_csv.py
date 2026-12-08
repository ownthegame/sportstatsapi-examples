"""MLB line scores (runs per inning, hits, errors) to CSV with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 line_scores_csv.py --from 2026-10-20 --to 2026-10-29 > world-series.csv
    # Without --from/--to: the last 3 days. From 1 Jan 2027 the Free plan reads only dates within 3 days
    # of today; older dates like these need Basic (current season) or a paid plan.

A game that went to extra innings has status_code "final_overtime"; its extra innings are one
column (EX). One request per 100 games. Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import csv
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.error
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l2k4"  # MLB


def get(path: str, **params) -> dict:
    key = os.environ.get("SSA_API_KEY") or sys.exit("Set SSA_API_KEY (free key: https://account.sportstatsapi.com/signup)")
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "User-Agent": "sportstatsapi-examples/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:  # 401 bad key, 403 not in your plan, 429 over a limit: the body says which
        wait = e.headers.get("Retry-After")
        sys.exit(f"HTTP {e.code}{f' (retry after {wait} s)' if wait else ''}: {e.read().decode(errors='replace')[:500]}")


def main() -> None:
    today = dt.datetime.now(dt.timezone.utc).date()
    p = argparse.ArgumentParser()
    p.add_argument("--from", dest="date_from", default=str(today - dt.timedelta(days=3)))
    p.add_argument("--to", dest="date_to", default=str(today))
    a = p.parse_args()

    out = csv.writer(sys.stdout)
    out.writerow(["date", "code", "team", "side", *[str(i) for i in range(1, 10)], "EX", "R", "H", "E", "extra_innings"])
    offset, n = 0, 0
    while True:
        page = get("/baseball/matches", league_id=LEAGUE, date_from=a.date_from, date_to=a.date_to, limit=100, offset=offset)
        for m in page["data"]:
            if not m["status_code"].startswith("final"):
                continue
            n += 1
            inn = m.get("inning_scores", {})
            for side, team in (("away", m["away_team"]), ("home", m["home_team"])):
                runs = [inn.get(f"in{i}", {}).get(side, "") for i in range(1, 10)]
                out.writerow([m["start_date"], m["code"], team["name"], side, *runs, inn.get("extra", {}).get(side, ""),
                              team["score"], inn.get("hits", {}).get(side, ""), inn.get("errors", {}).get(side, ""),
                              m["status_code"] == "final_overtime"])
        offset += 100
        if offset >= page["meta"]["total"]:
            break
    print(f"{n} games. Data: SportStatsAPI (https://sportstatsapi.com)", file=sys.stderr)


if __name__ == "__main__":
    main()
