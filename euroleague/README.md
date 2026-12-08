# EuroLeague API – free JSON examples (Python, JavaScript, curl)

EuroLeague games, final scores with quarter-by-quarter points, live scores and the regular-season table as JSON. Same request shape as the NBA: only the league code changes. A round is usually played on two or three nights in a week, so ask for a date range.

- League code: `l1km` (sport path `/basketball`)
- Free plan: the current season until 31 December 2026; from 1 January 2027 matches from 3 days back to 3 days ahead and the current table. Paid plans: every season we store (results from 2016-10-12, box scores from 2018-10-19, play-by-play from 2025-01-02, as reported by the public coverage endpoint on 2026-12-06).
- League page: [EuroLeague data API on SportStatsAPI](https://sportstatsapi.com/coverage/basketball/europe/euroleague/)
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

Upcoming EuroLeague matches between two dates (inclusive, UTC). Without dates the list covers today only. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1km&date_from=2026-12-08&date_to=2026-12-12" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/basketball/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l1km", "date_from": "2026-12-08", "date_to": "2026-12-12"})
r.raise_for_status()
for m in r.json()["data"]:
    print(m["start_at"], m["home_team"]["name"], "vs", m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l1km", date_from: "2026-12-08", date_to: "2026-12-12" });
const res = await fetch(`${BASE}/basketball/matches?${q}`, { headers });
const { data } = await res.json();
for (const m of data) console.log(m.start_at, m.home_team.name, "vs", m.away_team.name);
```

## Results

Finished matches, newest first. Keep the rows whose `status_code` starts with "final". A finished game has `status` "Finished" and `status_code` "final". `periods` lists Q1 to Q4; after overtime one OT entry holds every overtime together, so the periods always add up to the final score. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC), and a list without dates covers that window; a date outside it answers `403 PLAN_REQUIRED`. Basic reads the current season, the paid plans past seasons too.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1km&date_from=2026-11-27&date_to=2026-12-05&order=desc" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/basketball/matches", headers=HEADERS, timeout=30,
                 params={"league_id": "l1km", "date_from": "2026-11-27", "date_to": "2026-12-05", "order": "desc"})
for m in r.json()["data"]:
    if m["status_code"].startswith("final"):
        h, a = m["home_team"], m["away_team"]
        print(m["start_date"], h["name"], h["score"], "-", a["score"], a["name"], m["status_code"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ league_id: "l1km", date_from: "2026-11-27", date_to: "2026-12-05", order: "desc" });
const { data } = await (await fetch(`${BASE}/basketball/matches?${q}`, { headers })).json();
for (const m of data.filter((m) => m.status_code.startsWith("final"))) {
  console.log(m.start_date, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
}
```

## Live scores

`/basketball/matches/live` returns every live basketball match of all leagues in one list, so filter on `league_code`. On the Free plan live scores are up to 15 minutes behind until 31 December 2026; from 1 January 2027 live scores need Basic or a paid plan. Live data refreshes about once a minute: poll once a minute at most, and only while matches are on. A poll a minute is 60 requests an hour: check your plan's daily limit.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/basketball/matches/live" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/basketball/matches/live", headers=HEADERS, timeout=30)
live = [m for m in r.json()["data"] if m["league_code"] == "l1km"]
for m in live:
    print(m["status"], m["home_team"]["name"], m["home_team"]["score"], "-",
          m["away_team"]["score"], m["away_team"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/basketball/matches/live`, { headers })).json();
const live = data.filter((m) => m.league_code === "l1km");
for (const m of live) console.log(m.status, m.home_team.name, m.home_team.score, "-", m.away_team.score, m.away_team.name);
```

## Standings

The current table in one request. The table is one list of teams with position (`pos`), games played (`gp`), wins (`w`), losses (`l`), points for and against and a `description` that names the playoff zone.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/basketball/leagues/l1km/standings" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/basketball/leagues/l1km/standings", headers=HEADERS, timeout=30)
table = r.json()["data"]
for row in table["standings"]["category"]["league"]["team"]:
    print(row["pos"], row["name"], row["w"], "-", row["l"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/basketball/leagues/l1km/standings`, { headers })).json();
for (const row of data.standings.category.league.team) {
  console.log(row.pos, row.name, `${row.w}-${row.l}`);
}
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One finished EuroLeague match from `/basketball/matches` (fetched on the Free plan, most fields cut). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "mwxur",
  "league_code": "l1km",
  "status": "Finished",
  "status_code": "final",
  "start_at": "2026-12-03T19:45:00Z",
  "home_team": {
    "code": "txg9",
    "name": "Northbridge",
    "score": 89
  },
  "away_team": {
    "code": "t4sv",
    "name": "Eastvale",
    "score": 77
  },
  "periods": [
    {
      "period": "1",
      "label": "Q1",
      "home": 30,
      "away": 20
    },
    {
      "period": "2",
      "label": "Q2",
      "home": 19,
      "away": 12
    },
    {
      "period": "3",
      "label": "Q3",
      "home": 20,
      "away": 21
    },
    {
      "period": "4",
      "label": "Q4",
      "home": 20,
      "away": 24
    }
  ]
}
```

And the first row of the standings (structure kept, other rows cut):

JSON:

```json
{
  "league": {
    "name": "",
    "team": [
      {
        "description": {
          "value": "Promotion - Euroleague (Play Offs: Quarter-finals)"
        },
        "gp": "15",
        "code": "taqz",
        "l": "3",
        "name": "Riverton",
        "display_name": "Riverton",
        "points_against": "1191",
        "points_for": "1323",
        "pos": "1",
        "pts": "27",
        "recent_form": "",
        "w": "12"
      }
    ]
  }
}
```

## Paging and coverage

`limit` goes up to 100 (default 50); use `offset` and `meta.total` to page through longer lists. What a league has (live scores, box scores, play-by-play, history) is public, no key needed:

curl (no key):

```bash
curl -s https://api.sportstatsapi.com/api/v1/coverage/basketball/l1km
```

## Runnable example: EuroLeague results as a Markdown round-up

[examples/euroleague/results_markdown.py](../examples/euroleague/results_markdown.py): Fetches the finished games of a date range (default: the last 3 days, UTC) and prints a Markdown list with the scores and the quarter scores, ready to paste into a blog post, a GitHub page or a Discord message. From 1 January 2027 the Free plan reads only dates within 3 days of today: older dates need Basic (current season) or a paid plan. Python 3.8+, standard library only.

Run:

```bash
cd examples/euroleague
export SSA_API_KEY=sk_live_your_key_here
python3 results_markdown.py --from 2026-11-27 --to 2026-12-05 > round.md
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [EuroLeague on SportStatsAPI](https://sportstatsapi.com/coverage/basketball/europe/euroleague/): coverage, data and plans for this league
- [Free basketball API](https://sportstatsapi.com/developers/free-basketball-api/)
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
