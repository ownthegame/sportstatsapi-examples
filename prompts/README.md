# Prompts for your AI assistant – build with SportStatsAPI

Short prompts to paste into ChatGPT, Claude, Cursor or any AI coding assistant. Each one is self-contained: it names the base URL, the authentication, the endpoint and the credit line, so the assistant can build it without reading our docs first. Get a key with the [free sign-up](https://account.sportstatsapi.com/signup), or pay per call with x402 ([guide](../pay-per-call/README.md)).

> **Before you paste.** The API key (sk_live_...) is secret: keep it in an environment variable on a server. The Free plan is for non-commercial use with the visible credit line "Data: SportStatsAPI"; from 1 January 2027 it reads matches from 3 days back to 3 days ahead and has no live scores. Basic and the [paid plans](https://sportstatsapi.com/pricing/) allow commercial use.

## A live Premier League table on my website

Prompt:

```text
Add a live Premier League table to my website using SportStatsAPI. Fetch it on the server from GET https://api.sportstatsapi.com/api/v1/soccer/leagues/l30/standings with the header "Authorization: Bearer $SSA_API_KEY" (rows are in data.standings.tournament.team; keys start with @, e.g. @position, @name, total.@p for points). Keep the key on the server (environment variable SSA_API_KEY), never in browser JavaScript. Cache the answer for an hour (a table changes a few times a day, and the Free plan has a small daily request limit) and render position, team, played, goal difference and points. Show the credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com next to the data. API guide: https://api.sportstatsapi.com/llms.txt
```

## A Python script that pays per call with x402 for NBA scores

Prompt:

```text
Write a Python script that pays per call with x402 for today's NBA scores from SportStatsAPI, without an API key. GET https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1jy answers 402 with x402 v2 offers (USDC on Base, network eip155:8453). Use the official x402 package (pip install "x402[requests,evm]": x402ClientSync, register_exact_evm_client, x402_requests) with the wallet key from the environment variable WALLET_PRIVATE_KEY, send "X-Spend-Cap: 0.50", and print each game's teams, status and score (data[].home_team, away_team, status). Print the credit line "Data: SportStatsAPI". Guide: https://sportstatsapi.com/docs/pay-per-call/
```

## Connect the SportStatsAPI MCP server to Claude

Prompt:

```text
Connect the SportStatsAPI MCP server to Claude. The server is https://mcp.sportstatsapi.com/mcp (streamable HTTP). In Claude Code run: claude mcp add --transport http sportstats https://mcp.sportstatsapi.com/mcp and then /mcp to sign in (a free account works, no card). In Claude on the web or Desktop add it as a custom connector with that address. Then show me the Bundesliga table and the fixtures of the next 3 days using the tools find_leagues, get_standings and get_matches (from 1 January 2027 the Free plan reads matches from 3 days back to 3 days ahead).
```

## SportStatsAPI in Cursor or VS Code (MCP)

Prompt:

```text
Add the SportStatsAPI MCP server to my editor's mcp.json: server name "sportstats", url "https://mcp.sportstatsapi.com/mcp", header "Authorization: Bearer <my SportStatsAPI key>" read from an environment variable, not pasted into the file. Then use it to list today's soccer matches with get_matches, and the live ones with get_live_matches (live scores: on Free until 31 December 2026, from 1 January 2027 on Basic or a paid plan).
```

## Today's UK and Irish race cards on a page

Prompt:

```text
Build a small server-rendered page with today's British and Irish horse races from SportStatsAPI. GET https://api.sportstatsapi.com/api/v1/horse-racing/races?region=uk&date=<today, UTC> and the same with region=ie, header "Authorization: Bearer $SSA_API_KEY". Group races by data[].meeting.name, show start_utc in UK time, race_name, distance, going (meeting.going) and runners_count; link each race to its card from GET https://api.sportstatsapi.com/api/v1/horse-racing/races/<code> (runners[] with number, horse_name, jockey.name, trainer.name). Keep the key on the server (environment variable SSA_API_KEY), never in browser JavaScript. Show the credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com next to the data.
```

## ATP and WTA rankings as JSON for my app

Prompt:

```text
Write a script that saves the top 100 of the ATP and the WTA singles rankings from SportStatsAPI to rankings.json. GET https://api.sportstatsapi.com/api/v1/tennis/rankings?tour=atp&limit=100 and tour=wta, header "Authorization: Bearer $SSA_API_KEY"; each row has rank, name, player_code, nationality, points, movement. Run it once a day, not more. Show the credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com next to the data.
```

## Bundesliga fixtures in my calendar

Prompt:

```text
Write a script that turns the next 3 days of Bundesliga fixtures from SportStatsAPI into an .ics calendar file (the Free plan from 1 January 2027 reads 3 days ahead at most; make the number of days a setting, more days need Basic or a paid plan). GET https://api.sportstatsapi.com/api/v1/soccer/matches?league_id=l3k&date_from=<today>&date_to=<today+3>&status=scheduled, header "Authorization: Bearer $SSA_API_KEY". Each event: home_team.name v away_team.name, start_at (UTC, 2 hours long), venue, and the match code as UID so a re-import updates events. On HTTP 403 or 429 print the error body (it says what the plan lacks or when to retry). Put "Data: SportStatsAPI (https://sportstatsapi.com)" in each description.
```

## Tip: let the assistant read the guide

For anything not listed here, start your prompt with "Read https://api.sportstatsapi.com/llms.txt first." That page describes every endpoint, the plans, the codes and the x402 prices for AI models. Coding assistants working in a clone of this repository read [AGENTS.md](../AGENTS.md).

## Links

- [League examples](../README.md): Premier League, La Liga, Serie A, Bundesliga, NBA, NFL, MLB, NHL, tennis, horse racing and more
- [Pay per call with x402](../pay-per-call/README.md)
- [Pricing](https://sportstatsapi.com/pricing/) and [free sign-up](https://account.sportstatsapi.com/signup)

[Data: SportStatsAPI](https://sportstatsapi.com/)
