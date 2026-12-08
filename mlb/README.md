# MLB API – free JSON examples (Python, JavaScript, curl)

MLB games, final scores with the line score (runs per inning, hits and errors), live scores and the standings by league and division as JSON. The season runs from late March to the World Series in late October or early November; the 2027 schedule is not in the API yet, so the examples below use the dates of the 2026 World Series. Change the dates to in-season ones once the season starts. First pitch is in UTC, so a night game on the East Coast is on the next UTC date.

- League code: `l2k4` (sport path `/baseball`)
- Free plan: the current season until 31 December 2026; from 1 January 2027 matches from 3 days back to 3 days ahead and the current table. Paid plans: every season we store (results from 2016-04-03, box scores from 2016-08-11, play-by-play from 2026-10-04, as reported by the public coverage endpoint on 2026-12-06).
- League page: [MLB data API on SportStatsAPI](https://sportstatsapi.com/coverage/baseball/usa/mlb/)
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

Upcoming MLB matches between two dates (inclusive, UTC). Without dates the list covers today only. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/baseball/matches?league_id=l2k4&date_from=2026-10-24&date_to=2026-10-29" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/baseball/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l2k4", "date_from": "2026-10-24", "date_to": "2026-10-29"})
r.raise_for_status()
for m in r.json()["data"]:
    print(m["start_at"], m["home_team"]["name"], "vs", m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l2k4", date_from: "2026-10-24", date_to: "2026-10-29" });
const res = await fetch(`${BASE}/baseball/matches?${q}`, { headers });
const { data } = await res.json();
for (const m of data) console.log(m.start_at, m.home_team.name, "vs", m.away_team.name);
```

## Results

Finished matches, newest first. Keep the rows whose `status_code` starts with "final". A finished game has `status` "Finished" and `status_code` "final"; a game that went to extra innings has `status_code` "final_overtime" and one `periods` entry "EX" with every extra inning together. `inning_scores` has the same runs plus `hits` and `errors`. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/baseball/matches?league_id=l2k4&date_from=2026-10-20&date_to=2026-10-29&order=desc" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/baseball/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l2k4", "date_from": "2026-10-20", "date_to": "2026-10-29", "order": "desc"})
for m in r.json()["data"]:
    if m["status_code"].startswith("final"):
        h, a = m["home_team"], m["away_team"]
        print(m["start_date"], h["name"], h["score"], "-", a["score"], a["name"], m["status_code"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l2k4", date_from: "2026-10-20", date_to: "2026-10-29", order: "desc" });
const { data } = await (await fetch(`${BASE}/baseball/matches?${q}`, { headers })).json();
for (const m of data.filter((m) => m.status_code.startsWith("final"))) {
  console.log(m.start_date, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
}
```

## Live scores

`/baseball/matches/live` returns every live baseball match of all leagues in one list, so filter on `league_code`. On the Free plan live scores are up to 15 minutes behind until 31 December 2026; from 1 January 2027 live scores need Basic or a paid plan. Live data refreshes about once a minute: poll once a minute at most, and only while matches are on. A poll a minute is 60 requests an hour: check your plan's daily limit.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/baseball/matches/live" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/baseball/matches/live", headers=HEADERS, timeout=30)
live = [m for m in r.json()["data"] if m["league_code"] == "l2k4"]
for m in live:
    print(m["status"], m["home_team"]["name"], m["home_team"]["score"], "-",
          m["away_team"]["score"], m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/baseball/matches/live`, { headers })).json();
const live = data.filter((m) => m.league_code === "l2k4");
for (const m of live) console.log(m.status, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
```

## Standings

The current table in one request. Standings come as the American and National League, each with its East, Central and West divisions. Rows keep the feed's attribute style (keys start with `@`): won, lost, games back, home and away records, runs scored and allowed, run differential and streak.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/baseball/leagues/l2k4/standings" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/baseball/leagues/l2k4/standings", headers=HEADERS, timeout=30)
table = r.json()["data"]
for lg in table["standings"]["category"]["league"]:
    for div in lg["division"]:
        for row in div["team"]:
            print(lg["@name"], div["@name"], row["@name"], row["@won"], "-", row["@lost"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/baseball/leagues/l2k4/standings`, { headers })).json();
for (const lg of data.standings.category.league) {
  for (const div of lg.division) {
    for (const row of div.team) console.log(lg["@name"], div["@name"], row["@name"], `${row["@won"]}-${row["@lost"]}`);
  }
}
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One finished MLB match from `/baseball/matches` (fetched on the Free plan, most fields cut). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "mwdia",
  "league_code": "l2k4",
  "status": "Finished",
  "status_code": "final_overtime",
  "start_at": "2026-10-28T00:00:00Z",
  "home_team": {
    "code": "tulr",
    "name": "Northbridge",
    "score": 4
  },
  "away_team": {
    "code": "t8z5",
    "name": "Eastvale",
    "score": 3
  },
  "periods": [
    {
      "period": "1",
      "label": "1st inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "2",
      "label": "2nd inning",
      "home": 1,
      "away": 0
    },
    {
      "period": "3",
      "label": "3rd inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "4",
      "label": "4th inning",
      "home": 1,
      "away": 1
    },
    {
      "period": "5",
      "label": "5th inning",
      "home": 0,
      "away": 1
    },
    {
      "period": "6",
      "label": "6th inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "7",
      "label": "7th inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "8",
      "label": "8th inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "9",
      "label": "9th inning",
      "home": 0,
      "away": 0
    },
    {
      "period": "EX",
      "label": "Extra innings",
      "home": 2,
      "away": 1
    }
  ]
}
```

And the first row of the standings (structure kept, other rows cut):

JSON:

```json
{
  "league": [
    {
      "@name": "American League",
      "division": [
        {
          "@name": "East",
          "team": [
            {
              "@position": "1",
              "@name": "Northbridge",
              "@won": "98",
              "@lost": "64",
              "@games_back": "-",
              "@home_record": "55-26",
              "@away_record": "43-38",
              "@runs_scored": "736",
              "@runs_allowed": "650",
              "@runs_diff": "+86",
              "@current_streak": "L1"
            }
          ]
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
curl -s https://api.sportstatsapi.com/api/v1/coverage/baseball/l2k4
```

## Runnable example: MLB line scores to CSV

[examples/mlb/line_scores_csv.py](../examples/mlb/line_scores_csv.py): Writes the finished games of a date range as CSV with runs per inning, extra innings, hits and errors, the classic line score. Default: the last 3 days (UTC); in the off-season pass the dates of the games you want (the example run is the 2026 World Series). From 1 January 2027 the Free plan reads only dates within 3 days of today: older dates need Basic (current season) or a paid plan. Python 3.8+, standard library only.

Run:

```bash
cd examples/mlb
export SSA_API_KEY=sk_live_your_key_here
python3 line_scores_csv.py --from 2026-10-20 --to 2026-10-29 > world-series.csv
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [MLB on SportStatsAPI](https://sportstatsapi.com/coverage/baseball/usa/mlb/): coverage, data and plans for this league
- [Free baseball API](https://sportstatsapi.com/developers/free-baseball-api/)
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
