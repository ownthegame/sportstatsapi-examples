# Bundesliga API – free JSON examples (Python, JavaScript, curl)

Fixtures, results, live scores and the table of the German Bundesliga as JSON. Kick-off times come as UTC in `start_at`: convert them to Europe/Berlin for a German audience (Saturday 15:30 local is 14:30 UTC in winter).

- League code: `l3k` (sport path `/soccer`)
- Free plan: the current season until 31 December 2026; from 1 January 2027 matches from 3 days back to 3 days ahead and the current table. Paid plans: every season we store (results from 2016-08-26, box scores from 2026-04-04, as reported by the public coverage endpoint on 2026-12-06).
- League page: [Bundesliga data API on SportStatsAPI](https://sportstatsapi.com/coverage/soccer/germany/bundesliga/)
- Building with an AI assistant? [Copy a ready prompt](../prompts/README.md) for ChatGPT, Claude or Cursor.

## Setup

[Sign up free](https://account.sportstatsapi.com/signup) (confirm the e-mail link), copy your key once, and keep it out of your code: put it in an environment variable. Call the API from a server or script, never from browser code, where anyone can read the key.

Shell:

```bash
export SSA_API_KEY=sk_live_your_key_here
```

Python setup used below (pip install requests):

```python
import os
import requests

BASE = "https://api.sportstatsapi.com/api/v1"
HEADERS = {"Authorization": f"Bearer {os.environ['SSA_API_KEY']}"}
```

The JavaScript snippets use the built-in `fetch` of Node 18+; save them as `.mjs` files so top-level `await` works.

## Fixtures for a date range

Upcoming Bundesliga matches between two dates (inclusive, UTC). Without dates the list covers today only. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/matches?league_id=l3k&date_from=2026-12-11&date_to=2026-12-14" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l3k", "date_from": "2026-12-11", "date_to": "2026-12-14"})
r.raise_for_status()
for m in r.json()["data"]:
    print(m["start_at"], m["home_team"]["name"], "vs", m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l3k", date_from: "2026-12-11", date_to: "2026-12-14" });
const res = await fetch(`${BASE}/soccer/matches?${q}`, { headers });
const { data } = await res.json();
for (const m of data) console.log(m.start_at, m.home_team.name, "vs", m.away_team.name);
```

## Results

Finished matches, newest first. Keep the rows whose `status_code` starts with "final". A finished league match has `status` "FT" and `status_code` "final". `periods` holds the first-half score and the full-time score (`cumulative: true` means it is the score after 90 minutes, not the goals of the second half). The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/matches?league_id=l3k&date_from=2026-11-27&date_to=2026-11-30&order=desc" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l3k", "date_from": "2026-11-27", "date_to": "2026-11-30", "order": "desc"})
for m in r.json()["data"]:
    if m["status_code"].startswith("final"):
        h, a = m["home_team"], m["away_team"]
        print(m["start_date"], h["name"], h["score"], "-", a["score"], a["name"], m["status_code"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l3k", date_from: "2026-11-27", date_to: "2026-11-30", order: "desc" });
const { data } = await (await fetch(`${BASE}/soccer/matches?${q}`, { headers })).json();
for (const m of data.filter((m) => m.status_code.startsWith("final"))) {
  console.log(m.start_date, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
}
```

## Live scores

`/soccer/matches/live` returns every live football (soccer) match of all leagues in one list, so filter on `league_code`. On the Free plan live scores are up to 15 minutes behind until 31 December 2026; from 1 January 2027 live scores need Basic or a paid plan. Live data refreshes about once a minute: poll once a minute at most, and only while matches are on. A poll a minute is 60 requests an hour: check your plan's daily limit.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/matches/live" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/matches/live", headers=HEADERS, timeout=30)
live = [m for m in r.json()["data"] if m["league_code"] == "l3k"]
for m in live:
    print(m["status"], m["home_team"]["name"], m["home_team"]["score"], "-",
          m["away_team"]["score"], m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/soccer/matches/live`, { headers })).json();
const live = data.filter((m) => m.league_code === "l3k");
for (const m of live) console.log(m.status, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
```

## Standings

The current table in one request. The table is one list. Each row keeps the feed's attribute style: keys start with `@`, numbers come as strings, and `overall`, `home`, `away` and `total` hold the records.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/leagues/l3k/standings" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/leagues/l3k/standings", headers=HEADERS, timeout=30)
table = r.json()["data"]
for row in table["standings"]["tournament"]["team"]:
    print(row["@position"], row["@name"], row["total"]["@p"], "pts")
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/soccer/leagues/l3k/standings`, { headers })).json();
for (const row of data.standings.tournament.team) {
  console.log(row["@position"], row["@name"], row.total["@p"], "pts");
}
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One finished Bundesliga match from `/soccer/matches` (fetched on the Free plan, most fields cut). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "m007t",
  "league_code": "l3k",
  "status": "FT",
  "status_code": "final",
  "start_at": "2026-11-28T14:30:00Z",
  "round": "Week 11",
  "home_team": {
    "code": "tga",
    "name": "Northbridge",
    "score": 8
  },
  "away_team": {
    "code": "t2n",
    "name": "Eastvale",
    "score": 1
  },
  "periods": [
    {
      "period": "1",
      "label": "1st half",
      "home": 3,
      "away": 0
    },
    {
      "period": "FT",
      "label": "Full time",
      "home": 8,
      "away": 1,
      "cumulative": true
    }
  ],
  "half_time_score": "[3-0]",
  "full_time_score": "[8-1]"
}
```

And the first row of the standings (structure kept, other rows cut):

JSON:

```json
{
  "@position": "1",
  "@name": "Riverton",
  "@recent_form": "WDDWD",
  "overall": {
    "@gp": "12",
    "@w": "7",
    "@d": "5",
    "@l": "0",
    "@gs": "31",
    "@ga": "10"
  },
  "total": {
    "@gd": "21",
    "@p": "26"
  }
}
```

## Paging and coverage

`limit` goes up to 100 (default 50); use `offset` and `meta.total` to page through longer lists. What a league has (live scores, box scores, play-by-play, history) is public, no key needed:

curl (no key):

```bash
curl -s https://api.sportstatsapi.com/api/v1/coverage/soccer/l3k
```

## Runnable example: Bundesliga fixtures to a calendar file

[examples/bundesliga/fixtures_to_ics.py](../examples/bundesliga/fixtures_to_ics.py): Writes the coming fixtures of a date range (default: the next 3 days) as an .ics file that Google Calendar, Outlook and Apple Calendar import. Each event is one match with its venue; the match `code` is the event UID, so a second import updates instead of duplicating. On the Free plan from 1 January 2027 that is the limit; `--days 14` needs Basic or a paid plan. Python 3.8+, standard library only.

Run:

```bash
cd examples/bundesliga
export SSA_API_KEY=sk_live_your_key_here
python3 fixtures_to_ics.py --days 3 > bundesliga.ics
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [Bundesliga on SportStatsAPI](https://sportstatsapi.com/coverage/soccer/germany/bundesliga/): coverage, data and plans for this league
- [Free football (soccer) API](https://sportstatsapi.com/developers/free-football-api/)
- [Quickstart](https://sportstatsapi.com/docs/quickstart/): first request in a few minutes, and the [API reference](https://sportstatsapi.com/docs/api/)
- [Developer hub](https://sportstatsapi.com/developers/): free API pages per sport and an API comparison
- [Pricing](https://sportstatsapi.com/pricing/): Free, Basic, one sport, all sports
- [Free sign-up](https://account.sportstatsapi.com/signup)
- [FAQ](https://sportstatsapi.com/faq/) and [terms](https://sportstatsapi.com/legal/terms/): what Free allows
- [All covered competitions](https://sportstatsapi.com/coverage/)
- [Pay per call with x402](../pay-per-call/README.md): no account, no key, USDC on Base
- [Prompts for your AI assistant](../prompts/README.md): build with SportStatsAPI in ChatGPT, Claude or Cursor
- [AI agents and MCP](https://sportstatsapi.com/ai-agents/): the MCP server for AI assistants and pay per call
- For AI models: [llms.txt](https://sportstatsapi.com/llms.txt), [pricing.md](https://sportstatsapi.com/pricing.md), [capabilities.json](https://sportstatsapi.com/capabilities.json), the [API guide](https://api.sportstatsapi.com/llms.txt) and the [OpenAPI file](https://api.sportstatsapi.com/swagger/doc.json)

[Data: SportStatsAPI](https://sportstatsapi.com/)
