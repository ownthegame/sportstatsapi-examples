# SportStatsAPI examples – sports data API code for Python, JavaScript and curl

Copy-paste code for the [SportStatsAPI](https://sportstatsapi.com/) sports data API: fixtures, results, live scores and standings for popular leagues in curl, Python and JavaScript, plus one small runnable script per league. The examples work with a free key; from 1 January 2027 the Free plan reads matches from 3 days back to 3 days ahead and has no live scores, and the examples say where you need Basic or a paid plan.

## Leagues

- [Premier League API examples](premier-league/README.md): football (soccer), England, league code `l30`, script: Premier League table to CSV
- [NBA API examples](nba/README.md): basketball, USA, league code `l1jy`, script: NBA results into SQLite
- [NFL API examples](nfl/README.md): American football, USA, league code `l53v`, script: One NFL week of scores to JSON
- [NHL API examples](nhl/README.md): ice hockey, USA, league code `l49f`, script: NHL results with OT and shootouts to CSV
- [KHL API examples](khl/README.md): ice hockey, Russia, league code `l49c`, script: KHL results with OT and shootouts to CSV
- [La Liga API examples](la-liga/README.md): football (soccer), Spain, league code `l6t`, script: La Liga table to CSV
- [Serie A API examples](serie-a/README.md): football (soccer), Italy, league code `l4b`, script: Serie A matchday results by round
- [Bundesliga API examples](bundesliga/README.md): football (soccer), Germany, league code `l3k`, script: Bundesliga fixtures to a calendar file
- [Ligue 1 API examples](ligue-1/README.md): football (soccer), France, league code `l3d`, script: Ligue 1 table to a small JSON file
- [UEFA Champions League API examples](champions-league/README.md): football (soccer), Europe, league code `l3`, script: Champions League league-phase table with zones
- [MLS API examples](mls/README.md): football (soccer), USA, league code `l7k`, script: MLS conference tables to CSV
- [MLB API examples](mlb/README.md): baseball, USA, league code `l2k4`, script: MLB line scores to CSV
- [EuroLeague API examples](euroleague/README.md): basketball, Europe, league code `l1km`, script: EuroLeague results as a Markdown round-up
- [Tennis (ATP and WTA) API examples](tennis/README.md): tennis, World, script: ATP or WTA rankings to CSV
- [Horse racing (UK and Ireland) API examples](horse-racing/README.md): horse racing, UK and Ireland, script: Today's British and Irish race cards

## No account? Pay per call

AI agents and scripts can also call the API without an account or key and pay each request in USDC on Base (x402). [The step-by-step guide](pay-per-call/README.md) shows the 402 answer, the prices and working Python and JavaScript clients.

## Build it with your AI assistant

[Ready prompts](prompts/README.md) to paste into ChatGPT, Claude or Cursor: a live league table on your site, a pay-per-call script, the MCP server in Claude, and more.

## Tutorials

- [Lovable football dashboard](lovable-football-dashboard/README.md): a sports API in a Lovable app with the key on the server (Supabase Edge Function), a cache with a TTL per kind of data, stale fallback and an API usage panel; a starter prompt for Lovable and the tested backend

## Quick start

- [Create a free account](https://account.sportstatsapi.com/signup) and confirm the e-mail link. Your key starts with `sk_live_` and is shown once.
- Put it in an environment variable: `export SSA_API_KEY=sk_live_...`
- Send it as a bearer token. Every call is a GET under `https://api.sportstatsapi.com/api/v1`.

curl: today's hockey games:

```bash
curl -s "https://api.sportstatsapi.com/api/v1/hockey/matches" \
  -H "Authorization: Bearer $SSA_API_KEY"
```

Find any league's code without a key: `/coverage/{sport}/{league}` takes our code or the competition key.

curl (no key):

```bash
curl -s https://api.sportstatsapi.com/api/v1/coverage/soccer/england--premier-league
```

Then run a script, for example the Premier League table to CSV:

Run:

```bash
git clone https://github.com/ownthegame/sportstatsapi-examples
cd sportstatsapi-examples/examples/premier-league
python3 table_to_csv.py > table.csv
```

> **Free plan limits.** The Free plan is for non-commercial use, with a visible credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com. It has a daily request limit for the whole account; over a limit the API answers HTTP 429. Until 31 December 2026 it has each league's current season with live scores; from 1 January 2027 it has matches from 3 days back to 3 days ahead and no live scores. [Basic](https://sportstatsapi.com/pricing/) is one sport for commercial use without the credit line. Past seasons, line-ups, player stats, box scores and play-by-play need a [paid plan](https://sportstatsapi.com/pricing/). Cache what you fetch: a table changes a few times a day, not every minute.

## Add a league

Every page is generated from one entry in `leagues.json` (league code, sport, dates for the examples, a trimmed real response). Add an entry, run `python3 build.py`, and the page, its README and the sitemap are written.

## Links

- [Quickstart](https://sportstatsapi.com/docs/quickstart/): first request in a few minutes, and the [API reference](https://sportstatsapi.com/docs/api/)
- [Developer hub](https://sportstatsapi.com/developers/): free API pages per sport and an API comparison
- [Pricing](https://sportstatsapi.com/pricing/): Free, Basic, one sport, all sports
- [Free sign-up](https://account.sportstatsapi.com/signup)
- [FAQ](https://sportstatsapi.com/faq/) and [terms](https://sportstatsapi.com/legal/terms/): what Free allows
- [All covered competitions](https://sportstatsapi.com/coverage/)
- [Pay per call with x402](pay-per-call/README.md): no account, no key, USDC on Base
- [Prompts for your AI assistant](prompts/README.md): build with SportStatsAPI in ChatGPT, Claude or Cursor
- [AI agents and MCP](https://sportstatsapi.com/ai-agents/): the MCP server for AI assistants and pay per call
- For AI models: [llms.txt](https://sportstatsapi.com/llms.txt), [pricing.md](https://sportstatsapi.com/pricing.md), [capabilities.json](https://sportstatsapi.com/capabilities.json), the [API guide](https://api.sportstatsapi.com/llms.txt) and the [OpenAPI file](https://api.sportstatsapi.com/swagger/doc.json)
- [AGENTS.md](AGENTS.md): instructions for AI coding assistants working with this repository
- [DATA-NOTICE.md](DATA-NOTICE.md): what the MIT licence covers and what it does not (data, logos)

Code in this repository is MIT licensed. The API data is not: it is used under the SportStatsAPI [terms](https://sportstatsapi.com/legal/terms/). Details: [DATA-NOTICE.md](DATA-NOTICE.md).

[Data: SportStatsAPI](https://sportstatsapi.com/)
