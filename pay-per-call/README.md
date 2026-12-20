# Pay per call with x402 – SportStatsAPI without an account

SportStatsAPI's HTTP API can be paid per request instead of with a plan. Send a request without an API key and the API answers `402 Payment Required` with its price. Your x402 client pays that price in USDC on Base and sends the request again; the data comes back. There is no account, no key and no subscription. This is built for AI agents and scripts that need a few calls; for regular use a plan is cheaper.

> **In short.** Wallet with USDC on Base, an x402 client library, a normal GET request. Each call has a small price in USDC, listed in [openapi.agents.json](https://api.sportstatsapi.com/api/openapi.agents.json) and [/.well-known/x402](https://api.sportstatsapi.com/.well-known/x402). Errors are never charged.

## When to use it, and when not

- Use it for an AI agent or a script that makes occasional calls, where signing up for an account is in the way.
- Use an API key for an app or website with regular traffic: the [Free plan](https://account.sportstatsapi.com/signup) costs nothing (non-commercial, with the credit line), Basic and the [paid plans](https://sportstatsapi.com/pricing/) cover every call for a monthly price. A request with a key is never charged per call.
- For an AI assistant (Claude, ChatGPT, Cursor) the simplest route is the MCP server `https://mcp.sportstatsapi.com/mcp`: you sign in with a free account or send a key, and nothing is paid per call there. x402 is only for the HTTP API.

## What you need

- A wallet on Base (an Ethereum layer 2) whose private key your program can use. Make a new wallet for this and keep only a few USDC in it.
- USDC on Base in that wallet (contract `0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`). 1 USDC pays 100 single calls, or 125 one-league list calls from a prepaid balance.
- No ETH for gas: you sign a USDC transfer authorization, and the payment service (P2Flux, the x402 facilitator) submits it and pays the gas.
- An x402 client: in Python the `x402` package (Python 3.10+), in JavaScript `@x402/fetch` with `@x402/evm` (Node 18+). In an AI assistant, an MCP wallet such as the [P2Flux MCP](https://agent.p2flux.com/mcp) can pay x402 pages for you.

## Step 1: see the price (no wallet needed)

Any paid endpoint without a key answers 402. The offers are in the JSON body and, base64-encoded, in the `PAYMENT-REQUIRED` header (the header is what x402 clients read).

curl:

```bash
curl -s -i "https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1jy"
```

The answer: HTTP 402, body:

```json
{
  "accepts": [
    {
      "scheme": "exact",
      "network": "eip155:8453",
      "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      "amount": "10000",
      "payTo": "0xB616D3Ccd6F6d8c60800423Ea8B1b8D50274c26D",
      "maxTimeoutSeconds": 300,
      "extra": {
        "name": "USD Coin",
        "version": "2",
        "p2flux": {
          "recipient": "0x04b74CCD0FE75521A8039f74cA6a062dDb73eFf0"
        }
      }
    },
    {
      "scheme": "batch-settlement",
      "network": "eip155:8453",
      "amount": "8000",
      "asset": "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913",
      "payTo": "0xAC03dF04f3E022ca138FD91eb6065105326E31AC",
      "maxTimeoutSeconds": 300,
      "extra": {
        "name": "USD Coin",
        "version": "2",
        "minDeposit": "1000000",
        "receiverAuthorizer": "0x93b99B014d0A510bBEF389fAcE5C9c094cF09983",
        "withdrawDelay": 86400
      }
    }
  ],
  "code": "PAYMENT_REQUIRED",
  "resource": {
    "mimeType": "application/json",
    "url": "https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1jy"
  },
  "success": false,
  "x402Version": 2
}
```

How to read it. `network` `eip155:8453` is Base mainnet; `asset` is USDC, which has 6 decimals, so `amount` 10000 is 0.01 USDC and 8000 is 0.008 USDC. There are two offers:

- `exact`: a single payment for this one call, settled on chain. It costs at least 0.01 USDC per call, whatever the list price.
- `batch-settlement`: the prepaid balance. You deposit once (`minDeposit` 1000000 = 1 USDC), and each call is then taken from the balance at the list price (here 0.008 USDC). The unused rest can be withdrawn.
- A list is priced by its scope: one league or team (`league_id`, `team_id`) as here; without them the list covers every league of the sport and costs more (for example 0.024 USDC for a page of all of today's basketball games, 0.08 for a page of every live game). The 402 always names the price.

## Step 2: pay from Python

[examples/x402/pay_per_call.py](../examples/x402/pay_per_call.py) prints today's NBA games. Install the client, set the wallet key, run it:

Shell:

```bash
pip install "x402[requests,evm]"
export WALLET_PRIVATE_KEY=0x...
python3 pay_per_call.py
```

pay_per_call.py:

```python
"""Pay per call with x402: today's NBA games from SportStatsAPI, no account and no API key.

Needs Python 3.10+ and a Base wallet with a little USDC (a single payment per call is 0.01 USDC).
  pip install "x402[requests,evm]"
  export WALLET_PRIVATE_KEY=0x...   # a wallet used only for this, holding only a few USDC
  python3 pay_per_call.py

The client sees the 402 answer, signs a USDC payment for the price in it and sends the request
again with the PAYMENT-SIGNATURE header. Errors (400, 404, 5xx) are never charged.
Data: SportStatsAPI (https://sportstatsapi.com)
"""
import os

from eth_account import Account
from x402 import x402ClientSync
from x402.http.clients import x402_requests
from x402.mechanisms.evm.exact.register import register_exact_evm_client

URL = "https://api.sportstatsapi.com/api/v1/basketball/matches?league_id=l1jy"  # NBA, today (UTC)

client = x402ClientSync()
# Base mainnet only: the network SportStatsAPI's offers name.
register_exact_evm_client(client, Account.from_key(os.environ["WALLET_PRIVATE_KEY"]), networks="eip155:8453")
session = x402_requests(client)

# X-Spend-Cap: the API refuses to settle (429 SPEND_CAP_REACHED) once this session paid 0.50 USDC in 24 h.
r = session.get(URL, headers={"X-Spend-Cap": "0.50", "X-Spend-Session": "nba-script"}, timeout=60)
r.raise_for_status()
for m in r.json()["data"]:
    h, a = m["home_team"], m["away_team"]
    print(m["start_at"], m["status"], h["name"], h.get("score", ""), "-", a.get("score", ""), a["name"])
print("Data: SportStatsAPI (https://sportstatsapi.com)")
```

## Step 2 in JavaScript

[examples/x402/pay_per_call.mjs](../examples/x402/pay_per_call.mjs) prints the Premier League table. Tested with `@x402/fetch` and `@x402/evm` 2.33.

Shell:

```bash
npm install @x402/fetch @x402/evm viem
export WALLET_PRIVATE_KEY=0x...
node pay_per_call.mjs
```

pay_per_call.mjs:

```javascript
// Pay per call with x402: the Premier League table from SportStatsAPI, no account and no API key.
//
// Needs Node 18+ and a Base wallet with a little USDC (a single payment per call is 0.01 USDC).
//   npm install @x402/fetch @x402/evm viem
//   export WALLET_PRIVATE_KEY=0x...   # a wallet used only for this, holding only a few USDC
//   node pay_per_call.mjs
//
// The wrapped fetch sees the 402 answer, signs a USDC payment for the price in it and sends the
// request again with the PAYMENT-SIGNATURE header. Errors (400, 404, 5xx) are never charged.
// Data: SportStatsAPI (https://sportstatsapi.com)
import { x402Client, wrapFetchWithPayment } from "@x402/fetch";
import { ExactEvmScheme, toClientEvmSigner } from "@x402/evm";
import { createPublicClient, http } from "viem";
import { base } from "viem/chains";
import { privateKeyToAccount } from "viem/accounts";

const URL = "https://api.sportstatsapi.com/api/v1/soccer/leagues/l30/standings"; // Premier League

const signer = toClientEvmSigner(
  privateKeyToAccount(process.env.WALLET_PRIVATE_KEY),
  createPublicClient({ chain: base, transport: http() }),
);
// Base mainnet only: the network SportStatsAPI's offers name.
const client = new x402Client().register("eip155:8453", new ExactEvmScheme(signer));
const fetchWithPayment = wrapFetchWithPayment(fetch, client);

// X-Spend-Cap: the API refuses to settle (429 SPEND_CAP_REACHED) once this session paid 0.50 USDC in 24 h.
const res = await fetchWithPayment(URL, { headers: { "X-Spend-Cap": "0.50", "X-Spend-Session": "pl-table" } });
if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
const { data } = await res.json();
for (const row of data.standings.tournament.team) {
  console.log(row["@position"], row["@name"], row.total["@p"], "pts");
}
console.log("Data: SportStatsAPI (https://sportstatsapi.com)");
```

Both examples use the single payment (`exact`, 0.01 USDC a call): it needs nothing but the wallet. For the list prices use the prepaid balance (`batch-settlement`): the P2Flux MCP pays that way, and `@x402/evm` has a batch-settlement client (`@x402/evm/batch-settlement/client`).

## Prices

Every payable endpoint with its current price: [openapi.agents.json](https://api.sportstatsapi.com/api/openapi.agents.json). Offers and sample URLs: [/.well-known/x402](https://api.sportstatsapi.com/.well-known/x402). The API in one page for AI models: [llms.txt](https://api.sportstatsapi.com/llms.txt). An endpoint that is not in openapi.agents.json needs an API key.

## Odds per call

Odds are sold per call on the same endpoints (prices in openapi.agents.json):

- A competition round is one call: every match of the round with its match-result odds (home, draw, away) from every bookmaker, matches without odds marked `odds_available: false`: `GET /api/v1/soccer/odds?league_id=l30&round=current`. Sports without rounds: one competition and one day (`league_id` and `date`), up to 20 matches a call. Round and day lists carry the match result only (1X2 or moneyline); other markets come from one match's odds.
- One match's odds come in pages of up to 100 prices: `GET /api/v1/soccer/matches/{id}/odds`. Every page you request is one call; `meta.next_cursor` gives the next page for 60 minutes. Pages follow one fixed order and never repeat an outcome, but each page shows the odds as they are when you request it: prices are live, an outcome taken down meanwhile is not on later pages, new outcomes are not added (the last page counts them in `meta.odds.added_since_first_page`), and with `main=true` a line can move onto or off later pages. For the board at one moment, use the history with `at=`.
- Filters cut the pages you pay for: `?bookmaker=bet365&market=match_winner,goals_over_under,both_teams_to_score&line=2.5` is 7 prices, one call.
- History: up to 1,000 price changes a call; the board at one moment (`at=`) up to 100 prices a call.
- An Odds plan (with an API key) gets the whole odds board of a match in one call.

## What you get back

- The same JSON as with a key: `{"success": true, "data": ..., "meta": ...}`. Answers carry our codes (`l30`, `t2s`, `m4fti`), not numeric ids.
- Only a 200 answer is charged. A 400, 404 or 5xx answer is not, and the payment is not taken.
- One payment buys one answer. A payment sent a second time gets a new 402.
- Data: SportStatsAPI. If you show the data, credit it with a link to https://sportstatsapi.com.

## Spend less and stay safe

- `X-Spend-Cap: 0.50` (USDC) with an optional `X-Spend-Session: my-agent` stops settling once that session paid 0.50 in 24 hours: the API answers `429` with `SPEND_CAP_REACHED` and `Retry-After` instead of taking money. Without a session id the session is your IP address. Set it in every agent: a loop then cannot drain the wallet.
- Repeats are free when nothing changed: every paid answer has an `X-Repeat-Token`. Send it back in the same header with the same request within 60 seconds; if the answer is byte-identical you get it free (`X-Payment-Waived: repeat-unchanged`). If the data changed (a live score, odds) it is charged as usual.
- Cache what you fetch. A table changes a few times a day; live data about once a minute.
- Keep the wallet key out of your code and repository (an environment variable or a secret store) and the balance small.

## Troubleshooting

- 402 again after paying: the client did not attach a valid `PAYMENT-SIGNATURE`. Check that the wallet holds enough USDC on Base (not on Ethereum or another chain), that the client registered the network `eip155:8453`, and that you do not reuse an old payment.
- The client says no offer matches: register the EVM scheme for `eip155:8453`; the Python and JavaScript examples above show how.
- The client refuses to pay: the official Python and JavaScript clients cap each payment (1 USDC by default) and accept only networks you registered. Our per-call prices are far below the cap, so check the client's spend settings and its network.
- `429 SPEND_CAP_REACHED`: your own `X-Spend-Cap` was reached. Nothing was charged; wait for `Retry-After` or raise the cap.
- `429` without that code: too many requests a minute. Wait for `Retry-After`.
- `503` with `Retry-After: 60`: the payment service could not be reached. Nothing was served and nothing was charged; try again in a minute.
- `401`: you sent an API key that is not valid. With a key there is no 402: fix or remove the key.
- `404` or `400`: wrong id or parameter. Not charged. Ids take our codes (`l30`) or the numbers the API returns.

## Ask your AI to build it

Paste a [ready prompt](../prompts/README.md) into ChatGPT, Claude or Cursor, for example "Write a Python script that pays per call with x402 for NBA scores".

## Links

- [Pay per call on sportstatsapi.com](https://sportstatsapi.com/docs/pay-per-call/) and the [AI agents page](https://sportstatsapi.com/ai-agents/)
- [Pricing](https://sportstatsapi.com/pricing/): Free, Basic and the paid plans with an API key
- [Free sign-up](https://account.sportstatsapi.com/signup)
- [League examples with an API key](../README.md)

[Data: SportStatsAPI](https://sportstatsapi.com/)
