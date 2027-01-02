# Data notice

This repository mixes things that are licensed differently. The MIT licence in [LICENSE](LICENSE) covers only the
first one.

## 1. Example code: MIT

The scripts, the build tooling and the code snippets (`examples/`, `build.py`, `guides.py`, the code blocks in the
README files and on the GitHub Pages site) are MIT licensed, copyright Modulout LLC (SportStatsAPI). Copy and adapt
them freely under that licence.

## 2. Sports data: not MIT

Data returned by the SportStatsAPI service (fixtures, results, scores, standings, statistics, race cards, odds and
the like) is not covered by the MIT licence. You may use it only under the SportStatsAPI
[terms of service](https://sportstatsapi.com/legal/terms/) and the plan of the key you use. For example, the Free
plan is for non-commercial use and needs a visible credit line "Data: SportStatsAPI" linking to
https://sportstatsapi.com.

All paid SportStatsAPI plans include commercial-use permission for your own applications, websites, subscription
services and analytics products. No additional commercial-use licence or fee is required from SportStatsAPI.
Applicable third-party rights and source-specific licensing conditions remain in effect. Passing the data on as a
data feed or API of your own stays restricted by the terms.

The JSON samples in this repository (the `sample_*` blocks in `leagues.json`, shown on the league pages as "Example
response (synthetic)") are synthetic: team, player, horse and person names and the codes are fictional, while field
names and structure match the real API answers. The 402 answer in `guides.py` is a trimmed real answer of the payment
format. None of it is a dataset or licensed for reuse under MIT. Fetch current data from the API with your own key.

The scripts write their output (CSV, JSON, SQLite, .ics) to your machine. That output is API data, covered by the
terms above, not by MIT. Do not commit it to public repositories.

## 3. Names, logos and trademarks

League, competition, team, player and event names appear because they are facts the data is about. They and any
logos or crests belong to their owners; their use here implies no endorsement or affiliation. This repository
contains no logos or crests, and the MIT licence grants no right to use any. "SportStatsAPI" is a brand of
Modulout LLC; the MIT licence grants no right to use the name or its logo.

## 4. Third-party software and services

The x402 examples use third-party packages (`x402`, `@x402/fetch`, `@x402/evm`, `viem`, `eth-account`) under their
own licences, and payments go through third-party networks and services under their terms. Editors and AI
assistants mentioned in the prompts are third-party products.

## 5. SportStatsAPI terms

Your use of the API, the MCP server, the widgets and pay per call follows the SportStatsAPI terms of service, the
acceptable use policy and the plan you hold:

- Terms: https://sportstatsapi.com/legal/terms/
- Acceptable use: https://sportstatsapi.com/legal/acceptable-use/
- Plans: https://sportstatsapi.com/pricing/

Questions: https://sportstatsapi.com/contact/
