# AGENTS.md: SportStatsAPI for AI coding assistants

Instructions for AI coding assistants (Claude Code, Cursor, Copilot, Codex, ChatGPT and others) that build with
SportStatsAPI or work in this repository. People can read it too.

## Rule one: check the live sources, never invent

Plans, prices, limits, sports, competitions and endpoints change. This file only says where the current facts are
and how to use the API safely. Before you state a price, a limit, a plan feature, a sport, a competition or an
endpoint, read it from one of the sources below.

If you cannot fetch them (no network, a blocked tool), say so: write "current prices and limits not verified" and
ask the user to check https://sportstatsapi.com/pricing/. Do not fill in numbers from memory, from this file or from
another API's documentation. Never invent endpoints, parameters, response fields, sports or coverage.

## Where the authoritative information is

| What | Where |
| --- | --- |
| Plans, prices, request limits (Markdown) | https://sportstatsapi.com/pricing.md |
| Product capabilities (JSON: plans, limits, sports by access method, odds sports, scheduled changes with dates; `schema_version`) | https://sportstatsapi.com/capabilities.json |
| SportStatsAPI in one page for AI models | https://sportstatsapi.com/llms.txt |
| Every endpoint, plan rules and x402 prices for AI models | https://api.sportstatsapi.com/llms.txt |
| REST API reference (OpenAPI 3.1, every public endpoint): the authoritative REST spec | https://api.sportstatsapi.com/swagger/doc.json (copies such as https://sportstatsapi.com/docs/openapi.json are synced from it at release and can lag behind) |
| Endpoints that can be paid per call (x402) and their prices | https://api.sportstatsapi.com/api/openapi.agents.json and https://api.sportstatsapi.com/.well-known/x402 |
| Every covered competition, its data level and history (no key) | `GET https://api.sportstatsapi.com/api/v1/coverage` (optional `?sport=`) and `/api/v1/coverage/{sport}/{league}` |
| Sport paths that have upcoming matches | `GET https://api.sportstatsapi.com/api/v1/sports` |
| Errors and limits | https://sportstatsapi.com/docs/errors/ |
| Quickstart, keys, API pages | https://sportstatsapi.com/docs/quickstart/, https://sportstatsapi.com/docs/keys/, https://sportstatsapi.com/docs/api/ |
| MCP server for AI assistants | https://mcp.sportstatsapi.com/mcp (guide: https://sportstatsapi.com/ai-agents/) |

`openapi/` in this repository holds a copy of the REST OpenAPI file once it is synced at a backend release (see
`openapi/README.md`). The live URL above wins if they differ.

In the OpenAPI file, `x-paid-only` marks an endpoint the Free plan does not include (its value says what Free lacks),
and `x-x402` marks an endpoint that can be paid per call. `/api/v1/sports` lists sports that have matches; it does
not say what a plan includes. What a plan includes is in pricing.md and the coverage endpoint.

## What SportStatsAPI provides

Sports data as JSON over one REST API (`https://api.sportstatsapi.com/api/v1`, GET only): fixtures, results, live
scores, standings and, depending on the plan, line-ups, statistics, box scores, play-by-play, the previous season and
ready briefings (Insights). Bookmaker odds are a separate product (the Odds plans). The same data is also available
as website widgets, a WordPress plugin, an MCP server for AI assistants, and pay per call without an account (x402).

Depth differs by competition: some leagues have live scores and box scores, some only fixtures and results. Read
the competition's coverage entry before you promise a feature. SportStatsAPI sells data, not betting tips or
predictions, and has no video.

## Choosing a plan

Read https://sportstatsapi.com/pricing.md and match it to the app. Questions to settle with the user:

- Commercial or not? The Free plan is non-commercial and needs a visible credit line "Data: SportStatsAPI"
  linking to https://sportstatsapi.com. Commercial use needs Basic or a paid plan.
- Which dates? The Free plan reads matches from 3 days back to 3 days ahead and has no live
  scores. Basic reads the whole current season, One sport and All sports the previous season too; older seasons are pay as
  you go (pricing.md says which).
- Which data? Line-ups, statistics, box scores, play-by-play, injuries and the previous season are in the paid data
  plans; briefings and facts are the Insights add-on; odds are the Odds plans.
- How many sports, and how many requests a day? Estimate the requests (below) and compare with the plan's limits.
- No account at all (an AI agent, a few calls)? Pay per call with x402.

When pricing.md and this file disagree, pricing.md is right.

## Finding sports, competitions and ids

1. `GET /api/v1/coverage?sport=soccer` (no key) lists the competitions with our league code (`l30`), the site key
   (`england--premier-league`), live coverage, history and what recent matches carry.
2. Lists per sport: `GET /api/v1/{sport}/leagues`. In the MCP server: `list_sports`, `find_leagues`, `find_teams`.
3. Answers carry our codes (`l30` league, `t2s` team, `m4fti` match). Every id parameter takes the code or the number
   the API returned. Store codes, not names.

## Choosing endpoints

Look the endpoint up in the OpenAPI file: path, parameters, response schema, `x-paid-only`. Common ones:
`/{sport}/matches` (dates, `league_id`, `status`, `order`, `limit` up to 100, `offset`), `/{sport}/matches/live`,
`/{sport}/matches/{id}`, `/{sport}/leagues/{id}/standings`. Dates are `YYYY-MM-DD` in UTC; times are UTC ISO 8601.
Every answer is `{"success": true, "data": ..., "meta": ...}`; lists carry `meta.total`, `meta.limit`, `meta.offset`.

## Keys and security

- Send the key as `Authorization: Bearer <key>` (or `X-API-Key: <key>`).
- The API key (`sk_live_...`) is a secret. Keep it on a server: an environment variable or a secret store. Never put
  it in browser JavaScript, a mobile or desktop app bundle, a URL, a log, a prompt you share, or a git repository.
  Add `.env` to `.gitignore`.
- A web page that shows data calls your own server, which calls SportStatsAPI and caches the answer.
- The public widget key is a different key: it is meant to be seen in web pages, works only in SportStatsAPI widgets
  on the websites the account lists, and is refused by the REST API (`401 UNAUTHORIZED`). Secret keys of the
  widget-only plans (team and site widget plans) are refused with `401 WIDGETS_ONLY`.
- For x402, use a wallet made only for this, with a few USDC, and set a spend cap (`X-Spend-Cap`).

## Caching and request budgets

Count the requests before you write a poller: requests a day = calls per run x runs a day. Then compare with the
plan's daily limit (pricing.md).

- Standings change a few times a day: fetch at most hourly and cache.
- Fixtures for coming days: a few times a day.
- Live scores refresh about once a minute: poll at most once a minute, only while matches are on. One poll a minute
  is 60 requests an hour.
- Finished matches rarely change: store them. Score and stat corrections after full time are in the changes feed
  (`/changes`, paid plans).
- Free and Basic data can be up to 15 minutes old; the `X-Data-Delay` and `Age` headers say so.
- Read the headers: `X-Quota-Limit`, `X-Quota-Remaining`, `X-Quota-Reset` (daily quota), `X-RateLimit-Limit`,
  `X-RateLimit-Remaining`, `X-RateLimit-Reset` (per minute). The Free quota is for the whole account, not per key.

## Errors

Every error is `{"success": false, "error": {"code": "...", "message": "..."}}`. Show the message: it says what
is missing and how to get it. One exception: the x402 `402` answer has `code` at the top level
(`"code": "PAYMENT_REQUIRED"`), `error` is an x402 string, and the offers are in `accepts` (and, base64-encoded,
in the `PAYMENT-REQUIRED` header).

| Status | Codes (examples) | What to do |
| --- | --- | --- |
| 400 | `INVALID_PARAM`, `INVALID_ID`, `INVALID_DATE` | Fix the request; check the OpenAPI file. |
| 401 | `UNAUTHORIZED`, `WIDGETS_ONLY` | Key missing, wrong or revoked, a public widget key (`UNAUTHORIZED`), or a widget-only plan key (`WIDGETS_ONLY`). Do not retry. |
| 402 | `PAYMENT_REQUIRED` (top-level `code`, x402 format) | No key sent: the endpoint is offered for x402 payment. Send a key, or pay with an x402 client. |
| 403 | `PLAN_REQUIRED`, `FEATURE_NOT_IN_PLAN` | Not in the key's plan (dates, live, data type, sport, Insights, odds). Do not retry; tell the user what the message says. |
| 404 | `NOT_FOUND` | Wrong id, or not covered (also `/coverage/{sport}/{league}` for an unknown competition). |
| 429 | `RATE_LIMIT_EXCEEDED`, `QUOTA_EXCEEDED`, `NETWORK_QUOTA_EXCEEDED`, `SPEND_CAP_REACHED` | Too many requests a minute, the daily quota, the free network limit, or your own x402 cap. Wait for `Retry-After` (seconds); do not loop. |
| 503 | `UNAVAILABLE`, `QUOTA_UNAVAILABLE` | Temporary. Retry after `Retry-After` with backoff. |

Full list: https://sportstatsapi.com/docs/errors/

## Data that is not available

A field the league does not publish is `null` or missing, and a competition may have no live scores, line-ups or
box scores. Handle both. Check coverage first, and tell the user plainly when a competition or data type is not
covered instead of guessing or filling values in.

## REST, MCP or x402

| | REST API | MCP server | x402 pay per call |
| --- | --- | --- | --- |
| For | Apps, websites, backends, scripts | AI assistants (Claude, ChatGPT, Cursor) answering questions | AI agents and scripts without an account |
| Access | API key from a plan (Free included) | OAuth sign-in or an API key; `list_sports` and `find_leagues` without an account | No key: pay each call in USDC on Base |
| Limits | The plan's (pricing.md) | The account's plan | Per-call price; only endpoints in openapi.agents.json |
| Docs | OpenAPI, https://sportstatsapi.com/docs/ | https://sportstatsapi.com/ai-agents/ | https://sportstatsapi.com/docs/pay-per-call/ |

A request with a key is never charged per call. For regular traffic a plan costs less than x402.

## Credit and terms

Code in this repository is MIT licensed; the data is not. Free plan apps show "Data: SportStatsAPI" linking to
https://sportstatsapi.com. Data use follows https://sportstatsapi.com/legal/terms/. See `DATA-NOTICE.md`.

## Working in this repository

- `README.md`, the league `*/README.md` files and `docs/` (GitHub Pages) are generated. Edit `leagues.json`
  (league entries), `guides.py` (the x402 guide and the prompts page) or `build.py` (shared text), then run
  `python3 build.py` (Python 3.10+, standard library, no network) and commit the source and the output together.
- `examples/` holds the runnable scripts (standard library only, except `examples/x402/`). They read the key from
  `SSA_API_KEY` and print the API's error message on 401, 403 and 429.
- Never commit API output (`.gitignore` covers the script outputs), keys, `.env` files or wallet keys.
- The `sample_*` blocks in `leagues.json` are synthetic (fictional names and codes, real field structure; see `DATA-NOTICE.md`).
  Do not add new real datasets.
- Examples must work on the Free plan or say which plan they need.
