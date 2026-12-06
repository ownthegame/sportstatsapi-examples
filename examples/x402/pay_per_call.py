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
