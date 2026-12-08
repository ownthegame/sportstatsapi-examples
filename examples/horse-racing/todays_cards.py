"""Today's British and Irish horse races, and one race card, with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 todays_cards.py                 # today's races by meeting (2 requests)
    python3 todays_cards.py --race m2jeyh   # one race card with every runner (1 request)

Free plan: today's and coming races. Standard library only. Data: SportStatsAPI (https://sportstatsapi.com)
"""
import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.error
import urllib.request

BASE = "https://api.sportstatsapi.com/api/v1"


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
    p.add_argument("--race", help="a race code from the list, e.g. m2jeyh")
    p.add_argument("--date", default=str(dt.datetime.now(dt.timezone.utc).date()), help="UTC race date")
    a = p.parse_args()

    if a.race:
        race = get(f"/horse-racing/races/{a.race}")["data"]
        print(f"{race['start_utc']}  {race['meeting']['name']}  {race['race_name']}  {race.get('distance', '')}")
        for r in race.get("runners", []):
            print(f"  {r.get('number', ''):>3}  {r['horse_name']:<24} {r.get('jockey', {}).get('name', ''):<22} {r.get('trainer', {}).get('name', '')}")
    else:
        for region, label in (("uk", "Great Britain"), ("ie", "Ireland")):
            races = get("/horse-racing/races", region=region, date=a.date, limit=100)["data"]
            print(f"{label}: {len(races)} races")
            meeting = None
            for r in sorted(races, key=lambda r: (r["meeting"]["name"], r["start_utc"])):
                if r["meeting"]["name"] != meeting:
                    meeting = r["meeting"]["name"]
                    print(f"  {meeting} (going: {r['meeting'].get('going', 'n/a')})")
                print(f"    {r['start_utc'][11:16]} UTC  {r['code']}  {r['race_name']}  {r.get('runners_count', '?')} runners")
    print("Data: SportStatsAPI (https://sportstatsapi.com)")


if __name__ == "__main__":
    main()
