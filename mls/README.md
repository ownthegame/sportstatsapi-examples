# MLS API – free JSON examples (Python, JavaScript, curl)

Major League Soccer fixtures, results, live scores and the Eastern and Western Conference tables as JSON. The league code covers the regular season and the MLS Cup playoffs; `round` tells them apart ("Regular season", playoff rounds). Times are UTC, so an evening game on the West Coast shows up on the next UTC date.

- League code: `l7k` (sport path `/soccer`)
- Free plan: the current season until 31 December 2026; from 1 January 2027 matches from 3 days back to 3 days ahead and the current table. Paid plans: every season we store (results from 2016-03-06, box scores from 2019-05-20, as reported by the public coverage endpoint on 2026-12-06).
- League page: [MLS data API on SportStatsAPI](https://sportstatsapi.com/coverage/soccer/usa/mls/)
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

Upcoming MLS matches between two dates (inclusive, UTC). Without dates the list covers today only. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/matches?league_id=l7k&date_from=2026-12-06&date_to=2026-12-13" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l7k", "date_from": "2026-12-06", "date_to": "2026-12-13"})
r.raise_for_status()
for m in r.json()["data"]:
    print(m["start_at"], m["home_team"]["name"], "vs", m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l7k", date_from: "2026-12-06", date_to: "2026-12-13" });
const res = await fetch(`${BASE}/soccer/matches?${q}`, { headers });
const { data } = await res.json();
for (const m of data) console.log(m.start_at, m.home_team.name, "vs", m.away_team.name);
```

## Results

Finished matches, newest first. Keep the rows whose `status_code` starts with "final". A finished league match has `status` "FT" and `status_code` "final". `periods` holds the first-half score and the full-time score (`cumulative: true` means it is the score after 90 minutes, not the goals of the second half). A playoff game decided on penalties has `status_code` "final_penalties". The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/matches?league_id=l7k&date_from=2026-11-01&date_to=2026-11-08&order=desc" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l7k", "date_from": "2026-11-01", "date_to": "2026-11-08", "order": "desc"})
for m in r.json()["data"]:
    if m["status_code"].startswith("final"):
        h, a = m["home_team"], m["away_team"]
        print(m["start_date"], h["name"], h["score"], "-", a["score"], a["name"], m["status_code"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l7k", date_from: "2026-11-01", date_to: "2026-11-08", order: "desc" });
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
live = [m for m in r.json()["data"] if m["league_code"] == "l7k"]
for m in live:
    print(m["status"], m["home_team"]["name"], m["home_team"]["score"], "-",
          m["away_team"]["score"], m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/soccer/matches/live`, { headers })).json();
const live = data.filter((m) => m.league_code === "l7k");
for (const m of live) console.log(m.status, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
```

## Standings

The current table in one request. Standings are a list of two tables, one per conference (`@group`). Each row keeps the feed's attribute style: keys start with `@` and numbers come as strings.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/soccer/leagues/l7k/standings" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/soccer/leagues/l7k/standings", headers=HEADERS, timeout=30)
table = r.json()["data"]
for conf in table["standings"]["tournament"]:
    for row in conf["team"]:
        print(conf["@group"], row["@position"], row["@name"], row["total"]["@p"], "pts")
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/soccer/leagues/l7k/standings`, { headers })).json();
for (const conf of data.standings.tournament) {
  for (const row of conf.team) console.log(conf["@group"], row["@position"], row["@name"], row.total["@p"], "pts");
}
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One finished MLS match from `/soccer/matches` (fetched on the Free plan, most fields cut). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "mh0la",
  "league_code": "l7k",
  "status": "FT",
  "status_code": "final",
  "start_at": "2026-11-07T21:00:00Z",
  "round": "Regular season",
  "home_team": {
    "code": "t9b9",
    "name": "Northbridge",
    "score": 4
  },
  "away_team": {
    "code": "t9e7",
    "name": "Eastvale",
    "score": 1
  },
  "periods": [
    {
      "period": "1",
      "label": "1st half",
      "home": 2,
      "away": 1
    },
    {
      "period": "FT",
      "label": "Full time",
      "home": 4,
      "away": 1,
      "cumulative": true
    }
  ],
  "half_time_score": "[2-1]",
  "full_time_score": "[4-1]"
}
```

And the first row of the standings (structure kept, other rows cut):

JSON:

```json
{
  "tournament": [
    {
      "@name": "USA: Western Conference",
      "@group": "Western Conference",
      "team": [
        {
          "@position": "1",
          "@name": "Riverton",
          "@recent_form": "WWWLW",
          "overall": {
            "@gp": "34",
            "@w": "19",
            "@d": "7",
            "@l": "8",
            "@gs": "74",
            "@ga": "34"
          },
          "total": {
            "@gd": "40",
            "@p": "64"
          }
        }
      ]
    }
  ]
}
```

## Paging and coverage

`limit` goes up to 100 (default 50); use `offset` and `meta.total` to page through longer lists. What a league has (live scores, box scores, play-by-play, history) is public, no key needed:

curl (no key):

```bash
curl -s https://api.sportstatsapi.com/api/v1/coverage/soccer/l7k
```

## Runnable example: MLS conference tables to CSV

[examples/mls/conference_tables_csv.py](../examples/mls/conference_tables_csv.py): Reads both conference tables (one request) and writes one CSV with a conference column: position, team, played, won, drawn, lost, goals, goal difference and points. Python 3.8+, standard library only.

Run:

```bash
cd examples/mls
export SSA_API_KEY=sk_live_your_key_here
python3 conference_tables_csv.py > mls-tables.csv
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [MLS on SportStatsAPI](https://sportstatsapi.com/coverage/soccer/usa/mls/): coverage, data and plans for this league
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
