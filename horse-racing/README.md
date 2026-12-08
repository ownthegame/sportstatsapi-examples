# Horse racing (UK and Ireland) API – free JSON examples (Python, JavaScript, curl)

Race cards, runners, jockeys, trainers, the going and results for British and Irish racing as JSON. Races are listed per UTC race date and region: `region=uk` (Great Britain) and `region=ie` (Ireland); other regions include usa, australia, hk and dubai. Each race has a `code` you pass to the card and result endpoints.

- Filters: `region=uk` or `region=ie`, `date=YYYY-MM-DD` (UTC race date), `future=true` (sport path `/horse-racing`)
- Free plan: today's and coming race cards, runners and meetings, and today's finished races with their results; live races until 31 December 2026 (from 1 January 2027 they need Basic or a paid plan). Past races, form, jockey, trainer and course statistics and race briefings need a paid plan; bookmaker prices need a plan with odds.
- League page: [Horse racing (UK and Ireland) data API on SportStatsAPI](https://sportstatsapi.com/horse-racing-api/)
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

## Today's races in Britain and Ireland

Every race of a day for one region, in start order, with the meeting (racecourse), going, race type, distance and the number of runners. Run it twice, with `region=uk` and `region=ie`, for both countries. The date is an example: use today's (UTC) or a coming date. On the Free plan a past date answers `403 PLAN_REQUIRED`.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/horse-racing/races?region=uk&date=2026-12-06" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
for region in ("uk", "ie"):
    r = requests.get(f"{BASE}/horse-racing/races", headers=HEADERS, timeout=30,
                     params={"region": region, "date": "2026-12-06"})
    r.raise_for_status()
    for race in r.json()["data"]:
        print(race["start_utc"], race["meeting"]["name"], race["race_name"], race["runners_count"], "runners")
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
for (const region of ["uk", "ie"]) {
  const q = new URLSearchParams({ region, date: "2026-12-06" });
  const { data } = await (await fetch(`${BASE}/horse-racing/races?${q}`, { headers })).json();
  for (const race of data) console.log(race.start_utc, race.meeting.name, race.race_name, race.runners_count);
}
```

## Meetings and going

One row per racecourse meeting of the day with the official going. The date is an example: use today's (UTC) or a coming date. On the Free plan a past date answers `403 PLAN_REQUIRED`.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/horse-racing/meetings?region=ie&date=2026-12-06" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/horse-racing/meetings", headers=HEADERS, timeout=30, params={"region": "ie", "date": "2026-12-06"})
for m in r.json()["data"]:
    print(m["meeting_name"], m["going"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/horse-racing/meetings?region=ie&date=2026-12-06`, { headers })).json();
for (const m of data) console.log(m.meeting_name, m.going);
```

## One race card

The card of one race by its `code`: each runner with number, age, sex, weight, jockey and trainer, plus the each-way terms. Once the race is settled, `/horse-racing/races/{code}/results` adds the finishing order (on the Free plan for today's races). The code is an example from a past day: take one from today's list (a past race needs a paid plan).

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/horse-racing/races/m2jeyh" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
race = requests.get(f"{BASE}/horse-racing/races/m2jeyh", headers=HEADERS, timeout=30).json()["data"]
print(race["meeting"]["name"], race["race_name"], race["distance"], race["meeting"].get("going", ""))
for run in race["runners"]:
    print(run["number"], run["horse_name"], run["jockey"]["name"], run["trainer"]["name"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data: race } = await (await fetch(`${BASE}/horse-racing/races/m2jeyh`, { headers })).json();
for (const run of race.runners) console.log(run.number, run.horse_name, run.jockey.name, run.trainer.name);
```

## Live races

Races that are running or about to be settled, every region in one list: filter on `meeting.region`. On the Free plan until 31 December 2026; from 1 January 2027 live races need Basic or a paid plan.

curl:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/horse-racing/races/live" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Python:

```python
r = requests.get(f"{BASE}/horse-racing/races/live", headers=HEADERS, timeout=30)
for race in r.json()["data"]:
    if race["meeting"]["region"] in ("uk", "ie"):
        print(race["meeting"]["name"], race["race_name"], race["status"])
```

JavaScript:

```javascript
const BASE = "https://api.sportstatsapi.com/api/v1";
const headers = { Authorization: `Bearer ${process.env.SSA_API_KEY}` };
const { data } = await (await fetch(`${BASE}/horse-racing/races/live`, { headers })).json();
for (const race of data.filter((r) => ["uk", "ie"].includes(r.meeting.region))) console.log(race.meeting.name, race.race_name, race.status);
```

## Example response (synthetic)

**Synthetic example:** team, player, horse and person names and the codes are fictional; field names and structure match the real answer. One Irish race card from `/horse-racing/races/{code}` (fetched on the Free plan in the morning before the race, runners cut to two). Every answer wraps the result in `data`; lists also carry `meta.total`, `meta.limit` and `meta.offset`.

JSON:

```json
{
  "code": "m9clfj",
  "meeting": {
    "code": "lnpc",
    "name": "Cork",
    "region": "ie",
    "going": "Yielding to Soft",
    "date": "2026-12-06"
  },
  "race_name": "Race 1 Example Fillies Hurdle",
  "race_type": {
    "code": "jrf2s",
    "obstacle": "hurdle",
    "label": "Hurdle"
  },
  "distance": "2m 1f 75y",
  "race_date": "2026-12-06",
  "start_utc": "2026-12-06T11:55:00Z",
  "status": "NS",
  "results_final": false,
  "each_way": {
    "places": 2,
    "fraction": "1/4"
  },
  "runners_count": 6,
  "runners": [
    {
      "code": "hpnow",
      "horse_name": "Sample Star",
      "number": "1",
      "status": "runner",
      "age": "3",
      "gender": "filly",
      "weight": "67",
      "jockey": {
        "code": "jdgn",
        "name": "J. Example"
      },
      "trainer": {
        "code": "rbjk",
        "name": "K. Sample"
      }
    },
    {
      "code": "h91om",
      "horse_name": "Example Dancer",
      "number": "2",
      "status": "runner",
      "age": "3",
      "gender": "filly",
      "weight": "67",
      "jockey": {
        "code": "jv4a",
        "name": "L. Placeholder"
      },
      "trainer": {
        "code": "ruxf",
        "name": "M. Demo"
      }
    }
  ]
}
```

And one row of `/horse-racing/meetings`:

JSON:

```json
{
  "meeting_code": "lmnz",
  "meeting_name": "Huntingdon",
  "region": "uk",
  "going": "Good (Good to Soft in places)",
  "meeting_date": "2026-12-06"
}
```

## Paging

`limit` goes up to 100 (default 50); use `offset` and `meta.total` to page through longer lists.

## Runnable example: Today's British and Irish race cards

[examples/horse-racing/todays_cards.py](../examples/horse-racing/todays_cards.py): Lists today's races in Britain and Ireland by meeting, with the going and start times (two requests). With `--race CODE` it prints that race's card with every runner, jockey and trainer. Take the code from today's list: the example code is from a past day, and past races need a paid plan. Python 3.8+, standard library only.

Run:

```bash
cd examples/horse-racing
export SSA_API_KEY=sk_live_your_key_here
python3 todays_cards.py
python3 todays_cards.py --race m2jeyh
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Links

- [Horse racing (UK and Ireland) on SportStatsAPI](https://sportstatsapi.com/horse-racing-api/): coverage, data and plans for this league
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
