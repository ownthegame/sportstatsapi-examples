# OpenAPI file

`openapi.json` in this folder will be a copy of the SportStatsAPI REST API's OpenAPI file, synced from the released
backend at each release. It is not here yet: the sync starts with the next backend release, and a spec that is not
released is never committed here.

Until then, and always for the newest version, use the live file:

- https://api.sportstatsapi.com/swagger/doc.json: the authoritative REST spec. Copies (this folder,
  https://sportstatsapi.com/docs/openapi.json) are synced from it at release and can lag behind.

The pay-per-call (x402) endpoints are a separate, smaller file: https://api.sportstatsapi.com/api/openapi.agents.json

Do not edit `openapi.json` by hand. If the copy here and the live file differ, the live file is right.
