"""ATP or WTA singles rankings to CSV with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 rankings_csv.py --tour wta --top 200 > wta-rankings.csv

One request (up to 500 players). Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import csv
import json
import os
import sys
import urllib.parse
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"


def get(path: str, **params) -> dict:
    key = os.environ.get("SSA_API_KEY") or sys.exit("Set SSA_API_KEY (free key: https://account.sportstatsapi.com/signup)")
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "User-Agent": "sportstatsapi-examples/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:  # HTTPError 429 = over the Free limit, try later
        return json.load(r)


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--tour", choices=["atp", "wta"], default="atp")
    p.add_argument("--top", type=int, default=100, help="1 to 500")
    a = p.parse_args()

    data = get("/tennis/rankings", tour=a.tour, limit=a.top)["data"]
    out = csv.writer(sys.stdout)
    out.writerow(["rank", "player", "player_code", "nationality", "points", "movement"])
    for r in data:
        out.writerow([r["rank"], r["name"], r.get("player_code", ""), r.get("nationality", ""), r["points"], r.get("movement", "")])
    print(f"{len(data)} {a.tour.upper()} players. Data: SportStatsAPI (https://sportstatsapi.com)", file=sys.stderr)


if __name__ == "__main__":
    main()
