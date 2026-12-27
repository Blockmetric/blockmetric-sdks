---
name: blockmetric-market-data
description: "Crypto derivatives data from Blockmetric: liquidations, liquidation heatmaps, open interest, funding, long/short ratios, order flow, order books and large wallets. Use it when someone asks where liquidations sit, how much was liquidated, what funding or open interest a perpetual has, or what large traders hold."
---

# Blockmetric market data

## Choose a connection

1. **MCP server**, if your client supports MCP: `https://api.blockmetric.io/mcp` (Streamable HTTP, read-only, works without a
   key). Setup per client: https://blockmetric.io/docs/api/agents/connect
2. **REST API** for everything else: `https://api.blockmetric.io/v1`
   - With a key: `Authorization: Bearer <key>`. Read it from `BLOCKMETRIC_API_KEY` and never print it or put it in a URL.
   - Without a key: send `X-Blockmetric-Access: public`. This is a trial of 25 requests per day with 24 hours of history.

## Find the endpoint

| Question | Endpoint |
|---|---|
| How much was liquidated? | `/liquidations/summary` |
| Where do liquidations sit? | `/liqmap/{coin}`, `/heatmap/{coin}` |
| Funding now, across exchanges | `/funding` |
| Open interest by exchange | `/open-interest/{coin}` |
| Long/short ratio | `/long-short` |
| Buying and selling pressure | `/flow/{coin}` |
| Order book depth | `/orderbook/{coin}/depth` |
| Large positions | `/whales` |
| One wallet | `/wallets/{address}` |

Parameters, fields and examples for every endpoint: https://blockmetric.io/docs/api.md

## Present the result

- State the time of the data from `meta.updatedAt`, in UTC.
- Credit the source with the text in `meta.attribution.text`.
- Pass on anything listed in `meta.warnings`.
- Funding rates and fields ending in `Pct` are fractions: 0.01 is 1 %.
- Liquidation levels come from positions on Hyperliquid, Lighter, dYdX and GMX. Exchange totals are as reported by each
  exchange and can be lower than the real amount.
- Report what the data shows. Do not turn it into trading advice or price targets.
