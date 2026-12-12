---
name: sports-data
description: Answer questions about sports fixtures, results, live scores, league tables, teams, players, season statistics, box scores, head-to-head records and horse racing cards and results with the SportStatsAPI tools. Use it whenever the user asks for a score, a table, a team's or player's numbers, or what happened in a match.
---

# Sports data with SportStatsAPI

Use the SportStatsAPI tools for facts about matches, teams, players and competitions. Answer from what the tools return; never fill gaps from memory.

## Find the ids first

Most tools need a sport and an id or code. Start with:

- `list_sports` for the sports and whether they have upcoming matches.
- `find_leagues` with the sport and a name or country ("Premier League", "Germany"). Several countries have a league with the same name, so check the country in the answer before you pick one.
- `find_teams` with the sport and part of the name ("Bayern"). Names repeat (reserve, youth and women's sides, clubs of the same name in other countries): pick the one whose country and league fit the question, or ask the user when it is unclear.

Answers carry short codes such as `l30` (league), `tlb5` (team) or `m28fzs` (match). Every id argument takes the code or the number.

## Pick the tool for the question

| Question | Tool |
|---|---|
| Matches on a day, a range or of a league | `get_matches` (date, date_from/date_to, league_id) |
| A team's latest results and next matches | `get_matches` with `team_id` |
| Matches in play now | `get_live_matches` |
| One match: score, status, venue | `get_match` |
| Box score, line-ups, statistics, play-by-play | `get_match_details` with `part` |
| League table | `get_standings` |
| Top scorers, player or team season statistics, past seasons, table history | `get_standings` with `top_scorers`, `player_stats`, `team_stats`, `season` or `history` |
| Team profile, squad, coach, transfers | `get_team`, `get_transfers` |
| Player profile and season statistics | `get_player` |
| Head-to-head of two teams | `get_h2h` (tennis: `get_player` with `vs`) |
| Ready text or briefing on a match, team or league | `get_summary`, `get_match_briefing`, `get_team_briefing`, `get_facts`, `get_league_facts` |
| Horse races of a day, a race card or result | `get_races` (date, region, course), `get_race` |
| A horse's, jockey's or trainer's form and stats | `find_horses`, then `get_runner_form` or `get_racing_stats`; `get_race_briefing` for one race |
| MMA, boxing, golf, snooker, darts | their own `get_*` tools; `get_standings` for rankings |

## Dates and time

- Dates are `YYYY-MM-DD` in UTC. Turn "today", "yesterday" or "this weekend" into dates first, and say the times are UTC unless you convert them.
- If an answer says the data can be up to 15 minutes old, tell the user. Do not call it live.

## How to answer

- Quote scores, tables and numbers exactly as returned. Keep the team names the tools give.
- If a tool says the statistics are incomplete, say so and do not name a final leader or winner.
- If a tool says something needs a higher plan or pay-as-you-go access, tell the user that this detail is not included in their account. Do not guess the data.
- If nothing is found, say so and suggest a nearby search (another spelling, the country, a date range).
- Facts only: give no predictions or tips. If the user asks for betting advice or odds, explain that this plugin only has match facts and statistics.
- The plugin only reads data. It cannot buy, upgrade or cancel plans, or change anything in the user's account.

## Examples

- "Show me the current Premier League table": `find_leagues` (soccer, "Premier League"), pick England's, then `get_standings`.
- "What were Arsenal's last five results?": `find_teams` (soccer, "Arsenal"), pick England's Arsenal, then `get_matches` with `team_id` and `status: finished`.
- "Box score of the Lakers' last game": `find_teams` (basketball, "Los Angeles Lakers"), `get_matches` with `team_id` and `status: finished`, then `get_match_details` with `part: box_score`.
- "Real Madrid against Barcelona, head to head": `find_teams` twice, then `get_h2h`.
- "Who won the races in the UK yesterday?": `get_races` with yesterday's date and `region: uk`, then `get_race` for a race's finishing order (position, horse, jockey, trainer).
