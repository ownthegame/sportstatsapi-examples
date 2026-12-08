# Tennis (ATP and WTA) API – free JSON examples (Python, JavaScript, curl)

ATP and WTA matches, results with the score of every set, live scores and the singles world rankings as JSON. Tennis has no league table: every tournament is a category (`category_code`, for example the ATP Finals singles), and you filter matches by `tour` (atp, wta, challenger men, itf women, ...), `discipline` (singles, doubles) and `stage` (main, qualification).

- Filters: `tour=atp` or `tour=wta`, `discipline=singles`, `category_id=<category_code>` for one tournament (sport path `/tennis`)
- Free plan: the last 12 months of matches until 31 December 2026 (tennis has no season); from 1 January 2027 matches from 3 days back to 3 days ahead. The rankings are on every plan. Players are `competitor1` and `competitor2`, each with a `code`.
- League page: [Tennis (ATP and WTA) data API on SportStatsAPI](https://sportstatsapi.com/tennis-api/)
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

## Matches of a date range

ATP singles matches between two dates (inclusive, UTC). Swap `tour=atp` for `tour=wta`, or pass `category_id` for one tournament. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC); a date outside it answers `403 PLAN_REQUIRED`.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/tennis/matches?tour=atp&discipline=singles&date_from=2026-11-15&date_to=2026-11-22" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/tennis/matches", headers=HEADERS, timeout=30,
                 params={"tour": "atp", "discipline": "singles", "date_from": "2026-11-15", "date_to": "2026-11-22"})
r.raise_for_status()
for m in r.json()["data"]:
    print(m["start_at"], m["category_name"], m["competitor1"]["name"], "vs", m["competitor2"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ tour: "atp", discipline: "singles", date_from: "2026-11-15", date_to: "2026-11-22" });
const { data } = await (await fetch(`${BASE}/tennis/matches?${q}`, { headers })).json();
for (const m of data) console.log(m.start_at, m.competitor1.name, "vs", m.competitor2.name);
```

## Results with set scores

`status=finished` keeps every final status (finished, retired, walkover). `set_scores` has one entry per set; a tie-break set reads like "7-6(4)" in `score`, with the points in `tiebreak1` and `tiebreak2`. `winner: true` marks the player who won. The dates are examples: put in your own. On the Free plan from 1 January 2027 every date must be within 3 days of today (UTC); a date outside it answers `403 PLAN_REQUIRED`.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/tennis/matches?tour=wta&discipline=singles&status=finished&date_from=2026-11-01&date_to=2026-11-08&order=desc" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/tennis/matches", headers=HEADERS, timeout=30,
                 params={"tour": "wta", "discipline": "singles", "status": "finished",
                         "date_from": "2026-11-01", "date_to": "2026-11-08", "order": "desc"})
for m in r.json()["data"]:
    a, b = m["competitor1"], m["competitor2"]
    winner, loser = (a, b) if a.get("winner") else (b, a)
    sets = " ".join(s["score"] for s in m.get("set_scores", {}).values())
    print(m["start_date"], winner["name"], "d.", loser["name"], sets)
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const q = new URLSearchParams({ tour: "wta", discipline: "singles", status: "finished", date_from: "2026-11-01", date_to: "2026-11-08", order: "desc" });
const { data } = await (await fetch(`${BASE}/tennis/matches?${q}`, { headers })).json();
for (const m of data) {
  const sets = Object.values(m.set_scores ?? {}).map((s) => s.score).join(" ");
  const [w, l] = m.competitor1.winner ? [m.competitor1, m.competitor2] : [m.competitor2, m.competitor1];
  console.log(m.start_date, w.name, "d.", l.name, sets);
}
```

## Live scores

`/tennis/matches/live` lists every match in play on every tour, so filter on `tour`. On the Free plan live scores are up to 15 minutes behind until 31 December 2026; from 1 January 2027 live scores need Basic or a paid plan. Live data refreshes about once a minute: poll once a minute at most.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/tennis/matches/live" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/tennis/matches/live", headers=HEADERS, timeout=30)
for m in r.json()["data"]:
    if m["tour"] in ("atp", "wta"):
        print(m["status"], m["competitor1"]["name"], m["competitor1"].get("sets_won"), "-",
              m["competitor2"].get("sets_won"), m["competitor2"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/tennis/matches/live`, { headers })).json();
for (const m of data.filter((m) => ["atp", "wta"].includes(m.tour))) {
  console.log(m.status, m.competitor1.name, m.competitor1.sets_won, "-", m.competitor2.sets_won, m.competitor2.name);
}
```

## World rankings

The current singles ranking of a tour: rank, player, nationality, points and the movement since the last ranking. `limit` goes up to 500; `country` keeps one country's players.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/tennis/rankings?tour=atp&limit=100" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/tennis/rankings", headers=HEADERS, timeout=30, params={"tour": "atp", "limit": 100})
for p in r.json()["data"]:
    print(p["rank"], p["name"], p.get("nationality", ""), p["points"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/tennis/rankings?tour=wta&limit=100`, { headers })).json();
for (const p of data) console.log(p.rank, p.name, p.points);
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One finished ATP Finals match from `/tennis/matches` (fetched on the Free plan, some fields cut). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "miiqx",
  "category_code": "lxwe",
  "category_name": "Atp - Singles: Finals - Turin (World), Hard (Indoor)",
  "tour": "atp",
  "discipline": "singles",
  "surface": "hard (indoor)",
  "status": "Finished",
  "status_code": "final",
  "start_at": "2026-11-16T20:00:00Z",
  "competitor1": {
    "code": "pnnou",
    "name": "A. Example",
    "sets_won": 2,
    "winner": true
  },
  "competitor2": {
    "code": "p6wfs",
    "name": "B. Sample",
    "sets_won": 0,
    "winner": false
  },
  "set_scores": {
    "s1": {
      "competitor1": "A. Example",
      "competitor2": "B. Sample",
      "score": "7-6(4)",
      "tiebreak1": 7,
      "tiebreak2": 4
    },
    "s2": {
      "competitor1": "A. Example",
      "competitor2": "B. Sample",
      "score": "6-3"
    }
  }
}
```

And the first row of `/tennis/rankings?tour=atp`:

JSON:

```json
{
  "rank": 1,
  "player_code": "pbd2m",
  "name": "G. Model",
  "nationality": "Germany",
  "points": 10350,
  "movement": "same"
}
```

## Paging

`limit` goes up to 100 (default 50); use `offset` and `meta.total` to page through longer lists.

## Runnable example: ATP or WTA rankings to CSV

[examples/tennis/rankings_csv.py](../examples/tennis/rankings_csv.py): Writes the current singles ranking of one tour (default: the top 100 of the ATP) as CSV: rank, player, player code, nationality, points and movement. One request. Python 3.8+, standard library only.

Run:

```bash
cd examples/tennis
export SSA_API_KEY=sk_live_your_key_here
python3 rankings_csv.py --tour wta --top 200 > wta-rankings.csv
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [Tennis (ATP and WTA) on SportStatsAPI](https://sportstatsapi.com/tennis-api/): coverage, data and plans for this league
- [Free tennis API](https://sportstatsapi.com/developers/free-tennis-api/)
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
