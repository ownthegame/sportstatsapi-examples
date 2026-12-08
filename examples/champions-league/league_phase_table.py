"""UEFA Champions League league-phase table with each club's zone, as CSV, with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 league_phase_table.py > ucl-table.csv

The zone comes from the row's description (for example the round of 16 or the knock-out play-offs),
so the cut-off places are never hard-coded. One request. Standard library only.
Data: SportStatsAPI (https://sportstatsapi.com)
"""
import csv
import json
import os
import sys
import urllib.parse
import urllib.error
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l3"  # UEFA Champions League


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
    data = get(f"/soccer/leagues/{LEAGUE}/standings")["data"]
    out = csv.writer(sys.stdout)
    out.writerow(["pos", "team", "played", "won", "drawn", "lost", "gd", "points", "zone"])
    for t in data["standings"]["tournament"]["team"]:
        o = t["overall"]
        out.writerow([t["@position"], t["@name"], o["@gp"], o["@w"], o["@d"], o["@l"], t["total"]["@gd"], t["total"]["@p"],
                      t.get("description", {}).get("@value", "")])
    print(f"Season {data['season']}. Data: SportStatsAPI (https://sportstatsapi.com)", file=sys.stderr)


if __name__ == "__main__":
    main()
