# SportStatsAPI plugin for ChatGPT and Codex

The source of the SportStatsAPI plugin package for ChatGPT and Codex. It reads sports data: fixtures, results, live scores, league tables, teams, players, statistics, box scores, head-to-head records and horse racing results. It uses SportStatsAPI's remote MCP server.

| File | What it is |
| --- | --- |
| `plugin.json` | The plugin manifest (agent-plugins 1.0.0): its listing text, example prompts and review test cases |
| `.codex-plugin/plugin.json` | The same manifest for Codex |
| `mcp.json`, `.mcp.json` | One remote MCP server, `https://mcp.sportstatsapi.com/openai`, with OAuth sign-in (dynamic client registration, PKCE) |
| `skills/sports-data/SKILL.md` | How the assistant picks a tool, finds ids, handles dates and quotes the data |
| `assets/` | Logo and icon |

How it works:

- You sign in with your SportStatsAPI account; a free account works. The package holds no keys or secrets.
- `/openai` is a read-only profile of the MCP server. It has no odds, prices or bookmaker data, and no plan offers or checkout links.
- What you can see depends on your account's plan. When something needs more, the tool says so.
- Facts only: no betting tips or predictions.

Use the same server in another MCP client by adding `https://mcp.sportstatsapi.com/openai` as a remote (streamable HTTP) server with OAuth. Or use `https://mcp.sportstatsapi.com/mcp` for the full server, without the `/openai` filters. Guide: https://sportstatsapi.com/ai-agents/

For Grok Build and Cursor, see https://github.com/ownthegame/sportstatsapi-cursor-plugin.
