"""EuroLeague results as a Markdown round-up with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 results_markdown.py --from 2026-11-27 --to 2026-12-05 > round.md

One request. Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l1km"  # EuroLeague


def get(path: str, **params) -> dict:
    key = os.environ.get("SSA_API_KEY") or sys.exit("Set SSA_API_KEY (free key: https://account.sportstatsapi.com/signup)")
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "User-Agent": "sportstatsapi-examples/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:  # HTTPError 429 = over the Free limit, try later
        return json.load(r)


def main() -> None:
    today = dt.datetime.now(dt.timezone.utc).date()
    p = argparse.ArgumentParser()
    p.add_argument("--from", dest="date_from", default=str(today - dt.timedelta(days=7)))
    p.add_argument("--to", dest="date_to", default=str(today))
    a = p.parse_args()

    data = get("/basketball/matches", league_id=LEAGUE, date_from=a.date_from, date_to=a.date_to, limit=100)["data"]
    games = sorted((m for m in data if m["status_code"].startswith("final")), key=lambda m: m["start_at"])
    print(f"## EuroLeague results, {a.date_from} to {a.date_to}\n")
    for m in games:
        h, w = m["home_team"], m["away_team"]
        quarters = ", ".join(f"{x['home']}-{x['away']}" for x in m.get("periods", []))
        print(f"- {m['start_date']}: **{h['name']} {h['score']}-{w['score']} {w['name']}** ({quarters})")
    print("\nData: [SportStatsAPI](https://sportstatsapi.com)")


if __name__ == "__main__":
    main()
