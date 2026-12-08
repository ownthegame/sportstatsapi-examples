"""The two guide pages of the site: pay per call with x402, and prompts for AI assistants.

Each page is a list of blocks in build.py's tiny markup (h2, p, ul, code, note). `md` is True for the
README.md version (links to other pages end in README.md) and False for the GitHub Pages version.
Facts here come from https://api.sportstatsapi.com/llms.txt and /.well-known/x402 (checked 6 Dec 2026).
"""
import json
from pathlib import Path

API = "https://api.sportstatsapi.com/api/v1"
WELL_KNOWN = "https://api.sportstatsapi.com/.well-known/x402"
AGENTS_OPENAPI = "https://api.sportstatsapi.com/api/openapi.agents.json"
LLMS = "https://api.sportstatsapi.com/llms.txt"
MCP = "https://mcp.sportstatsapi.com/mcp"
P2FLUX_MCP = "https://agent.p2flux.com/mcp"
PRICING = "https://sportstatsapi.com/pricing/"
SIGNUP = "https://account.sportstatsapi.com/signup"
AGENTS_PAGE = "https://sportstatsapi.com/ai-agents/"
DOCS_GUIDE = "https://sportstatsapi.com/docs/pay-per-call/"
REPO = "https://github.com/ownthegame/sportstatsapi-examples"
CREDIT = 'Show the credit line "Data: SportStatsAPI" linking to https://sportstatsapi.com next to the data.'

# The real 402 answer of GET /basketball/matches/live without a key (6 Dec 2026).
SAMPLE_402 = {
    "accepts": [
        {"scheme": "exact", "network": "eip155:8453", "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
         "amount": "10000", "payTo": "0xB616D3Ccd6F6d8c60800423Ea8B1b8D50274c26D", "maxTimeoutSeconds": 300,
         "extra": {"name": "USD Coin", "version": "2", "p2flux": {"recipient": "0x04b74CCD0FE75521A8039f74cA6a062dDb73eFf0"}}},
        {"scheme": "batch-settlement", "network": "eip155:8453", "amount": "2000",
         "asset": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913", "payTo": "0xAC03dF04f3E022ca138FD91eb6065105326E31AC",
         "maxTimeoutSeconds": 300,
         "extra": {"name": "USD Coin", "version": "2", "minDeposit": "1000000",
                   "receiverAuthorizer": "0x93b99B014d0A510bBEF389fAcE5C9c094cF09983", "withdrawDelay": 86400}},
    ],
    "code": "PAYMENT_REQUIRED",
    "resource": {"mimeType": "application/json", "url": f"{API}/basketball/matches/live"},
    "success": False,
    "x402Version": 2,
}

EXAMPLES = Path(__file__).parent / "examples"


def _link(slug: str, md: bool) -> str:
    return f"../{slug}/README.md" if md else f"../{slug}/"


def x402_blocks(md: bool) -> list:
    py = (EXAMPLES / "x402" / "pay_per_call.py").read_text()
    js = (EXAMPLES / "x402" / "pay_per_call.mjs").read_text()
    py_link = "../examples/x402/pay_per_call.py" if md else f"{REPO}/blob/main/examples/x402/pay_per_call.py"
    js_link = "../examples/x402/pay_per_call.mjs" if md else f"{REPO}/blob/main/examples/x402/pay_per_call.mjs"
    return [
        ("p", "SportStatsAPI's HTTP API can be paid per request instead of with a plan. Send a request without an API key "
              "and the API answers `402 Payment Required` with its price. Your x402 client pays that price in USDC on Base "
              "and sends the request again; the data comes back. There is no account, no key and no subscription. "
              "This is built for AI agents and scripts that need a few calls; for regular use a plan is cheaper."),
        ("note", "In short.", "Wallet with USDC on Base, an x402 client library, a normal GET request. Lists cost 0.002 USDC, "
                              "one item 0.005, a briefing 0.02 (from a prepaid balance); a single payment per call is at least 0.01 USDC. "
                              "Errors are never charged."),
        ("h2", "When to use it, and when not"),
        ("ul", [
            "Use it for an AI agent or a script that makes occasional calls, where signing up for an account is in the way.",
            f"Use an API key for an app or website with regular traffic: the [Free plan]({SIGNUP}) costs nothing (non-commercial, "
            f"with the credit line), Basic and the [paid plans]({PRICING}) cover every call for a monthly price. A request with a key is never charged per call.",
            f"For an AI assistant (Claude, ChatGPT, Cursor) the simplest route is the MCP server `{MCP}`: you sign in with a "
            "free account or send a key, and nothing is paid per call there. x402 is only for the HTTP API.",
        ]),
        ("h2", "What you need"),
        ("ul", [
            "A wallet on Base (an Ethereum layer 2) whose private key your program can use. Make a new wallet for this and keep only a few USDC in it.",
            "USDC on Base in that wallet (contract `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`). 1 USDC pays 100 single calls, or 500 list calls from a prepaid balance.",
            "No ETH for gas: you sign a USDC transfer authorization, and the payment service (P2Flux, the x402 facilitator) submits it and pays the gas.",
            "An x402 client: in Python the `x402` package (Python 3.10+), in JavaScript `@x402/fetch` with `@x402/evm` (Node 18+). "
            f"In an AI assistant, an MCP wallet such as the [P2Flux MCP]({P2FLUX_MCP}) can pay x402 pages for you.",
        ]),
        ("h2", "Step 1: see the price (no wallet needed)"),
        ("p", "Any paid endpoint without a key answers 402. The offers are in the JSON body and, base64-encoded, in the "
              "`PAYMENT-REQUIRED` header (the header is what x402 clients read)."),
        ("code", "bash", "curl", f'curl -s -i "{API}/basketball/matches/live"'),
        ("code", "json", "The answer: HTTP 402, body", json.dumps(SAMPLE_402, indent=2)),
        ("p", "How to read it. `network` `eip155:8453` is Base mainnet; `asset` is USDC, which has 6 decimals, so "
              "`amount` 10000 is 0.01 USDC and 2000 is 0.002 USDC. There are two offers:"),
        ("ul", [
            "`exact`: a single payment for this one call, settled on chain. It costs at least 0.01 USDC per call, whatever the list price.",
            "`batch-settlement`: the prepaid balance. You deposit once (`minDeposit` 1000000 = 1 USDC), and each call is then taken from "
            "the balance at the list price (here 0.002 USDC). The unused rest can be withdrawn.",
        ]),
        ("h2", "Step 2: pay from Python"),
        ("p", f"[examples/x402/pay_per_call.py]({py_link}) prints today's NBA games. Install the client, set the wallet key, run it:"),
        ("code", "bash", "Shell", 'pip install "x402[requests,evm]"\nexport WALLET_PRIVATE_KEY=0x...\npython3 pay_per_call.py'),
        ("code", "python", "pay_per_call.py", py.rstrip()),
        ("h2", "Step 2 in JavaScript"),
        ("p", f"[examples/x402/pay_per_call.mjs]({js_link}) prints the Premier League table. Tested with `@x402/fetch` and `@x402/evm` 2.33."),
        ("code", "bash", "Shell", "npm install @x402/fetch @x402/evm viem\nexport WALLET_PRIVATE_KEY=0x...\nnode pay_per_call.mjs"),
        ("code", "javascript", "pay_per_call.mjs", js.rstrip()),
        ("p", "Both examples use the single payment (`exact`, 0.01 USDC a call): it needs nothing but the wallet. For the list prices "
              "use the prepaid balance (`batch-settlement`): the P2Flux MCP pays that way, and `@x402/evm` has a batch-settlement client "
              "(`@x402/evm/batch-settlement/client`)."),
        ("h2", "Prices"),
        ("p", "Per call, in USDC, from a prepaid balance. A single payment per call costs at least 0.01."),
        ("ul", [
            "Free: `/sports` and `/{sport}/leagues`",
            "0.002: lists (matches, live matches, standings, top scorers, team search, injuries, horse racing lists)",
            "0.005: one item (a match and its stats, line-ups, injuries, play-by-play; a team or squad; a player; a race; a horse's, jockey's or trainer's form)",
            "0.01: big tables (xG table, league team and player stats, market values, past standings, season tables)",
            "0.02: a match or team briefing, facts, a team head-to-head",
            "Odds: 0.01 one match, 0.02 a day's list, 0.03 one match's history",
        ]),
        ("p", f"Every payable endpoint with its price: [openapi.agents.json]({AGENTS_OPENAPI}). Offers and sample URLs: "
              f"[/.well-known/x402]({WELL_KNOWN}). The API in one page for AI models: [llms.txt]({LLMS}). An endpoint that is not "
              "in openapi.agents.json needs an API key."),
        ("h2", "What you get back"),
        ("ul", [
            "The same JSON as with a key: `{\"success\": true, \"data\": ..., \"meta\": ...}`. Answers carry our codes (`l30`, `t2s`, `m4fti`), not numeric ids.",
            "Only a 200 answer is charged. A 400, 404 or 5xx answer is not, and the payment is not taken.",
            "One payment buys one answer. A payment sent a second time gets a new 402.",
            "Data: SportStatsAPI. If you show the data, credit it with a link to https://sportstatsapi.com.",
        ]),
        ("h2", "Spend less and stay safe"),
        ("ul", [
            "`X-Spend-Cap: 0.50` (USDC) with an optional `X-Spend-Session: my-agent` stops settling once that session paid 0.50 in 24 hours: "
            "the API answers `429` with `SPEND_CAP_REACHED` and `Retry-After` instead of taking money. Without a session id the session is your IP address. "
            "Set it in every agent: a loop then cannot drain the wallet.",
            "Repeats are free when nothing changed: every paid answer has an `X-Repeat-Token`. Send it back in the same header with the same request "
            "within 60 seconds; if the answer is byte-identical you get it free (`X-Payment-Waived: repeat-unchanged`). If the data changed (a live score, odds) it is charged as usual.",
            "Cache what you fetch. A table changes a few times a day; live data about once a minute.",
            "Keep the wallet key out of your code and repository (an environment variable or a secret store) and the balance small.",
        ]),
        ("h2", "Troubleshooting"),
        ("ul", [
            "402 again after paying: the client did not attach a valid `PAYMENT-SIGNATURE`. Check that the wallet holds enough USDC on Base "
            "(not on Ethereum or another chain), that the client registered the network `eip155:8453`, and that you do not reuse an old payment.",
            "The client says no offer matches: register the EVM scheme for `eip155:8453`; the Python and JavaScript examples above show how.",
            "The client refuses to pay: the official Python and JavaScript clients cap each payment (1 USDC by default) and accept only "
            "networks you registered. Our per-call prices are far below the cap, so check the client's spend settings and its network.",
            "`429 SPEND_CAP_REACHED`: your own `X-Spend-Cap` was reached. Nothing was charged; wait for `Retry-After` or raise the cap.",
            "`429` without that code: too many requests a minute. Wait for `Retry-After`.",
            "`503` with `Retry-After: 60`: the payment service could not be reached. Nothing was served and nothing was charged; try again in a minute.",
            "`401`: you sent an API key that is not valid. With a key there is no 402: fix or remove the key.",
            "`404` or `400`: wrong id or parameter. Not charged. Ids take our codes (`l30`) or the numbers the API returns.",
        ]),
        ("h2", "Ask your AI to build it"),
        ("p", f"Paste a [ready prompt]({_link('prompts', md)}) into ChatGPT, Claude or Cursor, for example \"Write a Python script that pays per call with x402 for NBA scores\"."),
        ("h2", "Links"),
        ("ul", [
            f"[Pay per call on sportstatsapi.com]({DOCS_GUIDE}) and the [AI agents page]({AGENTS_PAGE})",
            f"[Pricing]({PRICING}): Free, Basic and the paid plans with an API key",
            f"[Free sign-up]({SIGNUP})",
            f"[League examples with an API key](../{'README.md' if md else ''})",
        ]),
    ]


def prompts_blocks(md: bool) -> list:
    key_rule = ("Keep the key on the server (environment variable SSA_API_KEY), never in browser JavaScript. ")
    prompts = [
        ("A live Premier League table on my website",
         "Add a live Premier League table to my website using SportStatsAPI. Fetch it on the server from "
         f"GET {API}/soccer/leagues/l30/standings with the header \"Authorization: Bearer $SSA_API_KEY\" "
         "(rows are in data.standings.tournament.team; keys start with @, e.g. @position, @name, total.@p for points). "
         + key_rule + "Cache the answer for an hour (a table changes a few times a day, and the Free plan has a small daily request limit) "
         "and render position, team, played, goal difference and points. "
         f"{CREDIT} API guide: {LLMS}"),
        ("A Python script that pays per call with x402 for NBA scores",
         "Write a Python script that pays per call with x402 for today's NBA scores from SportStatsAPI, without an API key. "
         f"GET {API}/basketball/matches?league_id=l1jy answers 402 with x402 v2 offers (USDC on Base, network eip155:8453). "
         "Use the official x402 package (pip install \"x402[requests,evm]\": x402ClientSync, register_exact_evm_client, x402_requests) "
         "with the wallet key from the environment variable WALLET_PRIVATE_KEY, send \"X-Spend-Cap: 0.50\", and print each game's teams, "
         f"status and score (data[].home_team, away_team, status). Print the credit line \"Data: SportStatsAPI\". Guide: {DOCS_GUIDE}"),
        ("Connect the SportStatsAPI MCP server to Claude",
         f"Connect the SportStatsAPI MCP server to Claude. The server is {MCP} (streamable HTTP). In Claude Code run: "
         f"claude mcp add --transport http sportstats {MCP} and then /mcp to sign in (a free account works, no card). "
         "In Claude on the web or Desktop add it as a custom connector with that address. Then show me the Bundesliga table "
         "and the fixtures of the next 3 days using the tools find_leagues, get_standings and get_matches "
         "(from 1 January 2027 the Free plan reads matches from 3 days back to 3 days ahead)."),
        ("SportStatsAPI in Cursor or VS Code (MCP)",
         "Add the SportStatsAPI MCP server to my editor's mcp.json: server name \"sportstats\", url "
         f"\"{MCP}\", header \"Authorization: Bearer <my SportStatsAPI key>\" read from an environment variable, not pasted into the file. "
         "Then use it to list today's soccer matches with get_matches, and the live ones with get_live_matches "
         "(live scores: on Free until 31 December 2026, from 1 January 2027 on Basic or a paid plan)."),
        ("Today's UK and Irish race cards on a page",
         "Build a small server-rendered page with today's British and Irish horse races from SportStatsAPI. "
         f"GET {API}/horse-racing/races?region=uk&date=<today, UTC> and the same with region=ie, header "
         "\"Authorization: Bearer $SSA_API_KEY\". Group races by data[].meeting.name, show start_utc in UK time, race_name, distance, "
         f"going (meeting.going) and runners_count; link each race to its card from GET {API}/horse-racing/races/<code> "
         "(runners[] with number, horse_name, jockey.name, trainer.name). " + key_rule + f"{CREDIT}"),
        ("ATP and WTA rankings as JSON for my app",
         f"Write a script that saves the top 100 of the ATP and the WTA singles rankings from SportStatsAPI to rankings.json. "
         f"GET {API}/tennis/rankings?tour=atp&limit=100 and tour=wta, header \"Authorization: Bearer $SSA_API_KEY\"; each row has rank, "
         f"name, player_code, nationality, points, movement. Run it once a day, not more. {CREDIT}"),
        ("Bundesliga fixtures in my calendar",
         "Write a script that turns the next 3 days of Bundesliga fixtures from SportStatsAPI into an .ics calendar file "
         "(the Free plan from 1 January 2027 reads 3 days ahead at most; make the number of days a setting, more days need Basic or a paid plan). "
         f"GET {API}/soccer/matches?league_id=l3k&date_from=<today>&date_to=<today+3>&status=scheduled, header "
         "\"Authorization: Bearer $SSA_API_KEY\". Each event: home_team.name v away_team.name, start_at (UTC, 2 hours long), venue, "
         "and the match code as UID so a re-import updates events. On HTTP 403 or 429 print the error body (it says what the plan lacks or when to retry). "
         "Put \"Data: SportStatsAPI (https://sportstatsapi.com)\" in each description."),
    ]
    b = [
        ("p", "Short prompts to paste into ChatGPT, Claude, Cursor or any AI coding assistant. Each one is self-contained: it names "
              "the base URL, the authentication, the endpoint and the credit line, so the assistant can build it without reading our docs first. "
              f"Get a key with the [free sign-up]({SIGNUP}), or pay per call with x402 ([guide]({_link('pay-per-call', md)}))."),
        ("note", "Before you paste.", "The API key (sk_live_...) is secret: keep it in an environment variable on a server. "
                                      "The Free plan is for non-commercial use with the visible credit line \"Data: SportStatsAPI\"; "
                                      "from 1 January 2027 it reads matches from 3 days back to 3 days ahead and has no live scores. "
                                      f"Basic and the [paid plans]({PRICING}) allow commercial use."),
    ]
    for title, text in prompts:
        b += [("h2", title), ("code", "text", "Prompt", text)]
    b += [
        ("h2", "Tip: let the assistant read the guide"),
        ("p", f"For anything not listed here, start your prompt with \"Read {LLMS} first.\" That page describes every endpoint, "
              "the plans, the codes and the x402 prices for AI models. Coding assistants working in a clone of this repository "
              f"read [AGENTS.md]({'../AGENTS.md' if md else REPO + '/blob/main/AGENTS.md'})."),
        ("h2", "Links"),
        ("ul", [
            f"[League examples](../{'README.md' if md else ''}): Premier League, La Liga, Serie A, Bundesliga, NBA, NFL, MLB, NHL, tennis, horse racing and more",
            f"[Pay per call with x402]({_link('pay-per-call', md)})",
            f"[Pricing]({PRICING}) and [free sign-up]({SIGNUP})",
        ]),
    ]
    return b


def guides() -> dict:
    return {
        "pay-per-call": ("Pay per call with x402 – SportStatsAPI without an account",
                         "Step by step: call the SportStatsAPI sports data API without an account or key and pay each request in USDC "
                         "on Base with x402. The 402 answer, prices, Python and JavaScript clients, spend caps, troubleshooting.",
                         x402_blocks),
        "prompts": ("Prompts for your AI assistant – build with SportStatsAPI",
                    "Copy-paste prompts for ChatGPT, Claude and Cursor to build with the SportStatsAPI sports data API: a live league "
                    "table, a pay-per-call x402 script, the MCP server in Claude, race cards, tennis rankings.",
                    prompts_blocks),
    }
