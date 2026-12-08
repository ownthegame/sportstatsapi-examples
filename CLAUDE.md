# CLAUDE.md

Read [AGENTS.md](AGENTS.md): it is the guide for every AI coding assistant working with SportStatsAPI or this
repository (where the current plans, limits and endpoints are, keys and security, caching, errors, REST vs MCP vs
x402, and how the generated pages are built).

The short version: read live facts from https://sportstatsapi.com/pricing.md, https://sportstatsapi.com/capabilities.json (JSON), https://api.sportstatsapi.com/llms.txt
and the OpenAPI file https://api.sportstatsapi.com/swagger/doc.json; if you cannot fetch them, say that prices and
limits are not verified instead of guessing. Keep the API key on the server. Edit `leagues.json`, `guides.py` or
`build.py` and run `python3 build.py`; never edit the generated `README.md` files or `docs/` by hand.
