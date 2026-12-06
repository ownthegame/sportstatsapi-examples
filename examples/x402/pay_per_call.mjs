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
