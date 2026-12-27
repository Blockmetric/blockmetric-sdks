# Blockmetric SDKs

Official TypeScript and Python clients and the MCP server for the [Blockmetric API](https://blockmetric.io/docs/api).

Blockmetric collects crypto derivatives data from 11 exchanges: liquidations, open interest, funding, long/short ratios,
order flow and order books. On Hyperliquid, Lighter, dYdX and GMX positions are public, so the liquidation heatmaps there
are built from real positions and not from assumed leverage.

| Package | Install | Runs on |
|---|---|---|
| [TypeScript SDK and CLI](packages/typescript) | `npm install blockmetric` | Node 18+, Deno, Bun, edge runtimes |
| [Python SDK and CLI](packages/python) | `pip install blockmetric` | Python 3.9+ |
| [MCP server](packages/mcp) | `npx -y blockmetric-mcp` | Node 18+ |

None of them has runtime dependencies.

## Quickstart

You can try both SDKs without an account.

**TypeScript**

```ts
import { Blockmetric } from 'blockmetric'

const client = new Blockmetric()
const { data } = await client.liquidationSummary({ hours: 24 })

console.log(`Liquidated in 24 hours: $${Math.round(data.totalUsd).toLocaleString('en-US')}`)
```

**Python**

```python
from blockmetric import Blockmetric

client = Blockmetric()
data = client.liquidation_summary(hours=24)["data"]

print(f"Liquidated in 24 hours: ${data['totalUsd']:,.0f}")
```

**AI assistants**

Add `https://api.blockmetric.io/mcp` as a remote MCP server. There is nothing to install and no sign-in. In Claude Code:

```bash
claude mcp add --transport http blockmetric https://api.blockmetric.io/mcp
```

Then ask, for example, "Where are the largest liquidation clusters near the BTC price right now?" The
[connection guide](https://blockmetric.io/docs/api/agents/connect) covers Claude, ChatGPT, Cursor and VS Code.

## API key

| | Without a key | Free key |
|---|---|---|
| Requests | 25 per day, 10 per minute | 1,000 per day, 60 per minute |
| History | 24 hours | 90 days |

These limits apply to the SDKs and the REST API. The remote MCP server has [its own](packages/mcp/README.md#remote-server).

[Create a free key](https://blockmetric.io/account/api) and set it as an environment variable. Your code stays the same.

```bash
export BLOCKMETRIC_API_KEY=bm_live_...
```

Keep the key on a server, never in a browser or a public repository. For more history, the live stream and webhooks, see
the [plans](https://blockmetric.io/pricing).

## Examples

[`examples/`](examples) has complete programs you can run and change:

- [Liquidation alerts in Telegram](examples/recipes/liquidation-alert-bot)
- [Signed webhook receiver](examples/recipes/webhook-cascade-alerts)
- [Funding spread scanner](examples/recipes/funding-spread-scanner)
- [Whale tracker](examples/recipes/whale-tracker)
- [Liquidation risk monitor for a wallet](examples/recipes/wallet-risk-monitor)
- [Heatmap backtest](examples/recipes/heatmap-backtest)

The [overview](examples/README.md) lists the rest.

## Repository

```
packages/typescript   TypeScript SDK and CLI
packages/python       Python SDK and CLI
packages/mcp          MCP server
examples              Runnable programs
skills                Agent skill for coding assistants
```

## Help

- [API reference](https://blockmetric.io/docs/api) and [SDK guide](https://blockmetric.io/docs/api/sdks)
- [OpenAPI document](https://blockmetric.io/developers/downloads/openapi.json), [Postman collection](https://blockmetric.io/developers/downloads/blockmetric.postman_collection.json)
- [API changelog](https://blockmetric.io/developers/changelog) and [SDK changelog](CHANGELOG.md)
- Bugs and ideas: [open an issue](../../issues/new/choose)
- Security: please report privately, see [SECURITY.md](SECURITY.md)
- Account and billing: [contact us](https://blockmetric.io/help)

## Licence

The SDKs and the MCP server are released under [Apache 2.0](LICENSE), the examples under
[MIT-0](examples/LICENSE). The data itself is covered by the [API terms](https://blockmetric.io/terms#api-license), and the
name and logo by the [trademark policy](TRADEMARKS.md). Nothing here is investment advice.
