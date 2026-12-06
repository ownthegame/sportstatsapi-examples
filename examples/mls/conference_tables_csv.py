"""MLS Eastern and Western Conference tables to one CSV with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 conference_tables_csv.py > mls-tables.csv

One request. Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import csv
import json
import os
import sys
import urllib.parse
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l7k"  # MLS (USA)


def get(path: str, **params) -> dict:
    key = os.environ.get("SSA_API_KEY") or sys.exit("Set SSA_API_KEY (free key: https://account.sportstatsapi.com/signup)")
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "User-Agent": "sportstatsapi-examples/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:  # HTTPError 429 = over the Free limit, try later
        return json.load(r)


def main() -> None:
    data = get(f"/soccer/leagues/{LEAGUE}/standings")["data"]
    out = csv.writer(sys.stdout)
    out.writerow(["conference", "pos", "team", "played", "won", "drawn", "lost", "gf", "ga", "gd", "points"])
    for conf in data["standings"]["tournament"]:
        for t in conf["team"]:
            o = t["overall"]
            out.writerow([conf.get("@group", conf["@name"]), t["@position"], t["@name"], o["@gp"], o["@w"], o["@d"], o["@l"],
                          o["@gs"], o["@ga"], t["total"]["@gd"], t["total"]["@p"]])
    print(f"Season {data['season']}. Data: SportStatsAPI (https://sportstatsapi.com)", file=sys.stderr)


if __name__ == "__main__":
    main()
