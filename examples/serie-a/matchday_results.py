"""Serie A results grouped by matchday (round) with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 matchday_results.py --from 2026-11-28 --to 2026-12-01
    # Without --from/--to: the last 3 days. From 1 Jan 2027 the Free plan reads only dates within 3 days
    # of today; older dates like these need Basic (current season) or a paid plan.

One request. Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.error
import urllib.request
from collections import defaultdict

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l4b"  # Serie A (Italy)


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
    p.add_argument("--from", dest="date_from", default=str(today - dt.timedelta(days=3)))  # Free plan from 1 Jan 2027: 3 days back at most
    p.add_argument("--to", dest="date_to", default=str(today))
    a = p.parse_args()

    data = get("/soccer/matches", league_id=LEAGUE, date_from=a.date_from, date_to=a.date_to, limit=100)["data"]
    rounds = defaultdict(list)
    for m in data:
        if m["status_code"].startswith("final"):
            rounds[m.get("round") or "No round"].append(m)
    if not rounds:  # a midweek without Serie A games printed only the credit line
        print(f"No finished Serie A matches from {a.date_from} to {a.date_to}; try other dates with --from and --to.")
    for name, games in rounds.items():
        print(f"Serie A, {name}")
        for m in sorted(games, key=lambda m: m["start_at"]):
            h, w = m["home_team"], m["away_team"]
            print(f"  {m['start_date']}  {h['name']} {h['score']}-{w['score']} {w['name']}")
    print("Data: SportStatsAPI (https://sportstatsapi.com)")


if __name__ == "__main__":
    main()
