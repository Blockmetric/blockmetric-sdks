# Quickstart

The quickstarts of the repository README as files. No key needed: without `BLOCKMETRIC_API_KEY` they use keyless
access; with it, the limits and history of your key.

| File | What it does | Run |
|---|---|---|
| `quickstart.mjs` | 24h liquidation totals and the largest BTC heatmap clusters (TypeScript SDK) | `npm install && node quickstart.mjs` |
| `quickstart.py` | The same with the Python SDK | `pip install -r requirements.txt && python quickstart.py` |
| `mcp-stdio.sh` | Describes the local MCP server and calls `get_liquidation_map` over stdio | `sh mcp-stdio.sh` |
| `mcp-remote.sh` | Calls `get_liquidation_map` on the remote MCP server | `sh mcp-remote.sh` |

MIT-0, like every example in this folder (see `../LICENSE`).
