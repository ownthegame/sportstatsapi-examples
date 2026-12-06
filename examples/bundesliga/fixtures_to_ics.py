"""Bundesliga fixtures to an .ics calendar file with the SportStatsAPI free plan.

    export SSA_API_KEY=sk_live_...     # free key: https://account.sportstatsapi.com/signup
    python3 fixtures_to_ics.py --days 14 > bundesliga.ics

Import the file into Google Calendar, Outlook or Apple Calendar. The match code is the event UID,
so importing a newer file updates the events instead of adding copies.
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
LEAGUE = "l3k"  # Bundesliga (Germany)


def get(path: str, **params) -> dict:
    key = os.environ.get("SSA_API_KEY") or sys.exit("Set SSA_API_KEY (free key: https://account.sportstatsapi.com/signup)")
    url = f"{BASE}{path}?{urllib.parse.urlencode(params)}"
    req = urllib.request.Request(url, headers={"Authorization": f"Bearer {key}", "User-Agent": "sportstatsapi-examples/1.0"})
    with urllib.request.urlopen(req, timeout=30) as r:  # HTTPError 429 = over the Free limit, try later
        return json.load(r)


def ics_time(t: dt.datetime) -> str:
    return t.strftime("%Y%m%dT%H%M%SZ")


def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--days", type=int, default=14)
    a = p.parse_args()
    today = dt.datetime.now(dt.timezone.utc).date()

    data = get("/soccer/matches", league_id=LEAGUE, date_from=str(today), date_to=str(today + dt.timedelta(days=a.days)),
               status="scheduled", limit=100)["data"]
    now = ics_time(dt.datetime.now(dt.timezone.utc))
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//sportstatsapi-examples//bundesliga//EN"]
    for m in data:
        start = dt.datetime.fromisoformat(m["start_at"].replace("Z", "+00:00"))
        lines += ["BEGIN:VEVENT", f"UID:{m['code']}@sportstatsapi.com", f"DTSTAMP:{now}",
                  f"DTSTART:{ics_time(start)}", f"DTEND:{ics_time(start + dt.timedelta(hours=2))}",
                  f"SUMMARY:{esc(m['home_team']['name'])} v {esc(m['away_team']['name'])}",
                  f"LOCATION:{esc(m.get('venue') or '')}",
                  "DESCRIPTION:Bundesliga. Data: SportStatsAPI (https://sportstatsapi.com)", "END:VEVENT"]
    lines.append("END:VCALENDAR")
    sys.stdout.write("\r\n".join(lines) + "\r\n")
    print(f"{len(data)} fixtures. Data: SportStatsAPI (https://sportstatsapi.com)", file=sys.stderr)


if __name__ == "__main__":
    main()
