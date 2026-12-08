"""Ligue 1 table to a small JSON file with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 table_to_json.py --out ligue-1-table.json

One request; run it a few times a day from cron, not every minute.
Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.error
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"
LEAGUE = "l3d"  # Ligue 1 (France)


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
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="ligue-1-table.json")
    a = p.parse_args()

    data = get(f"/soccer/leagues/{LEAGUE}/standings")["data"]
    rows = [{
        "pos": int(t["@position"]),
        "team": t["@name"],
        "played": int(t["overall"]["@gp"]),
        "gd": int(t["total"]["@gd"]),
        "points": int(t["total"]["@p"]),
        "form": t.get("@recent_form", ""),
    } for t in data["standings"]["tournament"]["team"]]
    doc = {"league": "Ligue 1", "season": data["season"], "updated_at": data.get("updated_at"), "table": rows,
           "credit": "Data: SportStatsAPI (https://sportstatsapi.com)"}
    with open(a.out, "w") as f:
        json.dump(doc, f, indent=2, ensure_ascii=False)
    print(f"{len(rows)} teams written to {a.out}. Data: SportStatsAPI (https://sportstatsapi.com)")


if __name__ == "__main__":
    main()
