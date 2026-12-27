# blockmetric-mcp: Blockmetric for AI agents

An [MCP](https://modelcontextprotocol.io) server that gives ChatGPT, Claude, Cursor and other MCP clients read-only
access to Blockmetric, a crypto derivatives data platform covering Binance, Bybit, Hyperliquid, Lighter, dYdX, GMX, Gate, HTX, KuCoin,
Aster and Bitget: liquidation heatmaps and levels built from real positions (on Hyperliquid, Lighter, dYdX and GMX), liquidations, open interest, funding, long/short,
order book and order flow, whales, wallets, traders and smart money, candles, the screener, whale movements, exchange
flows, security incidents and risk radar events.

[![Blockmetric MCP connector](https://glama.ai/mcp/connectors/io.blockmetric/mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.blockmetric/mcp)

Two ways to use the same tools:

- **Remote server, nothing to install**: add `https://api.blockmetric.io/mcp` as a remote MCP server in your client
  (see [Remote server](#remote-server)). The tools run on Blockmetric's servers.
- **Local server (this package)**: runs on your machine over stdio, with your key in its environment (see
  [Local server](#local-server)).

## Connect in 2 minutes

No key and nothing to install: add the remote server to your assistant, then ask, for example, "What are the largest
liquidation clusters near the BTC price right now?" (tool `get_liquidation_map`). Every client step by step, with first
questions and the limits: https://blockmetric.io/docs/api/agents/connect

| Client | What to add |
|---|---|
| Claude (claude.ai and the desktop app) | Customize › Connectors › + Add › Add custom connector: name `Blockmetric`, URL `https://api.blockmetric.io/mcp`, Authentication: No sign in |
| Claude Code | `claude mcp add --transport http blockmetric https://api.blockmetric.io/mcp` |
| Cursor | `~/.cursor/mcp.json`: `{"mcpServers":{"blockmetric":{"url":"https://api.blockmetric.io/mcp"}}}` |
| VS Code (GitHub Copilot) | `.mcp.json` in the workspace root: `{"mcpServers":{"blockmetric":{"type":"http","url":"https://api.blockmetric.io/mcp","tools":["*"]}}}` |
| ChatGPT (web) | Plugins › + › Add custom MCP server: name `Blockmetric`, Server URL `https://api.blockmetric.io/mcp`, Authentication: No authentication |
| Other clients | The URL as a Streamable HTTP server, or `npx -y blockmetric-mcp` as a local stdio server |

## Remote server

URL: **`https://api.blockmetric.io/mcp`** (also reachable as `https://blockmetric.io/api/mcp`). Streamable HTTP,
stateless: one JSON-RPC 2.0 message per `POST`, answered with `application/json` (no SSE stream; `GET` and `DELETE`
answer `405`, JSON-RPC batches are refused). Same tool list, same results as the local server. Protocol revisions:
**2026-07-28** (no handshake: every request carries `_meta` with `io.modelcontextprotocol/protocolVersion` and
`io.modelcontextprotocol/clientCapabilities` plus the headers `MCP-Protocol-Version`, `Mcp-Method` and, for
`tools/call`, `Mcp-Name`; `server/discover` lists the versions) and the handshake-based **2025-11-25, 2025-06-18,
2025-03-26, 2024-11-05** (`initialize`).

- **Without a key** the remote server keeps working: it uses keyless access with the same data and 24 h of history, but limits of its own for
  MCP clients: 60 API requests per minute and 3,000 per day per IP address (and 12,000 per day per network, IPv4 /24 or
  IPv6 /48). A tool call is one API request; `get_liquidations` makes two (totals and the latest list). A client that
  sends no key from a shared address shares that budget with every other user behind the same address. AI platforms
  that call from their own addresses (a hosted assistant, for example) share a budget per platform instead: 600 API
  requests per minute and 40,000 per day. All keyless MCP callers together: 100,000 per day.
- **With a key**: send `Authorization: Bearer bm_live_…` (or `x-api-key`) if your client lets you set request headers.
  The key's plan, history and limits then apply, and each API request a tool call makes counts as a REST request of
  that key (one per tool call, two for `get_liquidations`; see [Plans and limits](#plans-and-limits)).
- Messages that reach no API endpoint (`initialize`, `server/discover`, `tools/list`, `ping` of the handshake revisions, a call with an unknown
  tool or invalid arguments) have their own limit of 120 per minute per client.

### ChatGPT

ChatGPT on the web: Plugins › + › Add custom MCP server, name `Blockmetric`, Server URL `https://api.blockmetric.io/mcp`,
Authentication: No authentication; confirm the notice, create and install the plugin, then type `@` in a new chat and
pick it. ChatGPT sends no key, so it always uses keyless access.

### Claude (claude.ai and the desktop app)

Customize › Connectors › + Add › Add custom connector: name `Blockmetric`, remote MCP server URL
`https://api.blockmetric.io/mcp`, Authentication: No sign in. To use your key, add the request header `Authorization`
with the value `Bearer bm_live_…`.

### Claude Code (remote)

```bash
claude mcp add --transport http blockmetric https://api.blockmetric.io/mcp

# with a key
claude mcp add --transport http blockmetric https://api.blockmetric.io/mcp \
  --header "Authorization: Bearer $BLOCKMETRIC_API_KEY"
```

### Any client / curl

```bash
curl -s https://api.blockmetric.io/mcp \
  -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_liquidation_map","arguments":{"coin":"BTC"}}}'
```

Add `-H "Authorization: Bearer $BLOCKMETRIC_API_KEY"` to use your key. The rate-limit headers of the last API answer
(`X-RateLimit-*`) are copied onto the response.

## Local server

- Zero dependencies, plain JavaScript. Runs with `node server.mjs` on Node 18+.
- stdio transport, newline-delimited JSON-RPC 2.0. Protocol revisions: **2026-07-28** (stateless, per-request
  `_meta` version, `server/discover`) and the handshake-based **2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05**
  (`initialize`), so current and older clients both work.
- Every tool is read-only (`readOnlyHint: true`). Your key stays on your machine, in the server's environment, and is
  only sent to the Blockmetric API.
- **Works without a key**: without `BLOCKMETRIC_API_KEY` the server uses the API's keyless access (header
  `X-Blockmetric-Access: public`): free-tier data with 24 h of history, non-commercial, as a trial of 25 requests a day
  and 10 a minute per IP address; after it the API answers `401 key_required` until 00:00 UTC. Without a key, use the
  remote server above (`https://api.blockmetric.io/mcp`) instead: its keyless budget for MCP clients is 3,000 requests a
  day and 60 a minute per IP address. Free personal keys (up to 5 per account with one shared quota, https://blockmetric.io/account/api) raise the history to
  90 days and give the account's own limits. The SDKs `blockmetric` (npm, PyPI) work without a key in the same way since 0.6.0; keyless requests of
  this server carry `(keyless)` in the User-Agent.

> On npm as `blockmetric-mcp` (no dependencies, Node 18+): `npx -y blockmetric-mcp` starts it. The key is optional (see
> above); the base URL defaults to `https://api.blockmetric.io/v1`.

## Tools

<!-- generated:tools -->
| Tool | What it answers | Inputs |
|---|---|---|
| `get_liquidation_heatmap` | Where liquidations WOULD happen for one coin: the liquidation heatmap over time built from real tracked Hyperliquid positions. | `coin` (required), `hours`, `tf`, `to`, `top`, `levels` |
| `get_liquidation_map` | Current liquidation levels of one coin from tracked Hyperliquid positions: USD of long and short positions per price bucket right now, with totals. | `coin` (required), `top`, `leverage` |
| `get_liquidation_pressure` | Long against short liquidations near the price, from tracked Hyperliquid positions: per coin the USD of long liquidations within 1, 2, 5 and 10 % below the mark and of short liquidations within the same distance above it (cumulative), their ratio and imbalance. | `coin`, `band`, `sort`, `minUsd`, `limit` |
| `get_stress_test` | What a price move of 1, 2, 5, 10 or 20 % each way would liquidate for one coin: the tracked Hyperliquid notional and positions whose liquidation price each move reaches, per band and cumulative, with the largest positions and (on paid plans) the resting order book in the same range. | `coin` (required), `move` |
| `get_cluster_hit_rates` | How often the price reached large liquidation clusters of the heatmap within 4, 24 and 72 hours, measured on our own recorded clusters (a past measurement, not a forecast). | `coin`, `limit` |
| `get_liquidations` | Liquidations that HAPPENED: totals of a rolling window that ends now (`hours`, default the last 24 hours, not a calendar day; long/short USD, per venue, top coins, largest single liquidation) plus the latest individual liquidations the data licence allows (from $10k by default; min_usd 0 lists every size), optionally one side. | `hours`, `coin`, `venue`, `side`, `min_usd`, `limit`, `view` |
| `get_liquidations_by_price` | Where the liquidations of one coin HAPPENED, per price level: USD and count of liquidated longs and shorts per price step from the stored prints of every venue, the price now and the narrowest range holding half of the USD. | `coin` (required), `hours`, `venue`, `top` |
| `get_whales` | Largest tracked Hyperliquid wallets with labels (and the label source), open notional, all-time PnL, largest position and its distance to liquidation. | `sort`, `coin`, `labelled`, `venue`, `limit` |
| `get_whale_feed` | The newest position changes of tracked Hyperliquid whales, newest first: opens, closes, increases, decreases, flips and liquidations with coin, side, USD change and price. | `coin`, `min_usd`, `hours`, `limit` |
| `get_wallet` | One tracked Hyperliquid wallet: account value, open positions with leverage and liquidation prices, totals and the latest position changes (also those before we tracked it, built from its fills, marked "from fills"). | `address` (required), `venue`, `history`, `activity` |
| `get_funding` | Funding of perpetual markets on Hyperliquid and the exchanges the data licence allows (rates as fractions, annualised = APR). | `view`, `coin`, `venue`, `basis`, `min_oi_usd`, `days`, `hours`, `limit` |
| `get_long_short` | Long/short positioning per coin: Hyperliquid from tracked positions (USD ratio) and the account ratios of the exchanges that are not withheld, with the change over 4h, 24h, 7d and 30d (90d and 1y on plans with that much history). | `coin`, `limit` |
| `list_coins` | The Hyperliquid coins with market data, largest open interest first: mark price, open interest and 24h volume in USD, funding (APR), maximum leverage and the number of tracked positions. | `coin`, `limit` |
| `get_open_interest` | Open interest of one coin in USD on Hyperliquid, the position DEXs we read and the exchanges the data licence allows. | `coin` (required), `hours`, `venue`, `tf` |
| `get_live_prices` | The live price of Hyperliquid markets: the price of the latest trade with its time and age in seconds, for the main markets and builder-deployed ones such as xyz:TSLA, refreshed every second. | `coin`, `limit` |
| `get_price_spreads` | Perp price differences between venues (API 1.72.0): per coin the venue with the highest and the lowest price, the gap in % and basis points, the resting size within 1% on the two facing sides where the book is stored, the funding difference and the age of each price; plus the stablecoin board (USDT, USDC, USDe and others against 1). | `coin`, `venue`, `min_gap_bps`, `same_quote`, `stablecoins`, `limit`, `history_hours`, `venue_a`, `venue_b` |
| `get_sentiment` | Blockmetric Sentiment: a 0 to 100 market sentiment index (0 extreme fear, 100 extreme greed) built from data we collect: BTC momentum and volatility, BTC and ETH funding, BTC open interest change, the long/short account ratio, the liquidation imbalance and the positioning of tracked whales. | `days` |
| `get_basis` | How far the perpetual of one coin trades above or below its reference price: now per venue (mark against the venue’s index or oracle price) and over a window (Hyperliquid perp vs oracle, exchange perp vs index, and perp vs spot where spot trades are recorded) with mean, lowest, highest and last basis. | `coin` (required), `hours`, `to`, `tf` |
| `get_events` | Risk radar events, newest first: whale moves, whales near liquidation, big liquidations, cascades, funding extremes and flips, open interest spikes, records, exploits/hacks, stablecoin depegs, TVL drops, exchange outflows, unusual outflows from tracked protocols (scored, with a confidence; later changes arrive as updates of the same case). | `kinds`, `min_severity`, `coin`, `limit` |
| `get_candles` | OHLC price candles of one coin (UTC-aligned) with volume: the price change, high and low over the window plus the newest candles. | `coin` (required), `tf`, `price`, `market`, `volume`, `limit`, `from`, `to` |
| `get_screener` | Every coin in one table: price and open-interest change, funding now and predicted, long/short, liquidations in 24 h, nearest liquidation cluster, RSI and volatility. | `sort`, `dir`, `coin`, `min_oi_usd`, `limit` |
| `get_orderbook` | Order book liquidity of one coin: depth within bands around the mid (bids vs asks, imbalance), the largest walls with their status (active, pulled before the price arrived, filled) and, where the venues give them, the best bid and offer with size per venue. | `coin` (required), `venue`, `walls`, `view`, `hours` |
| `get_order_flow` | Taker flow of one coin over a window: buy vs sell volume, delta and cumulative volume delta in total, per venue, by print size and for tracked whales, plus the volume profile (point of control, value area). | `coin` (required), `hours`, `venue` |
| `get_large_trades` | The newest large taker prints (trades above the tape threshold) with side, price, size and whether a tracked whale was the taker. | `coin`, `venue`, `side`, `min_usd`, `minutes`, `limit` |
| `get_trades` | Every trade of one Hyperliquid market, newest first: exchange time, taker side, exact price and size, USD, trade id and both wallets (buyer and seller). | `coin` (required), `venue`, `side`, `min_usd`, `address`, `from`, `to`, `limit`, `view`, `tf` |
| `get_movements` | Large on-chain transfers and whale moves, newest first: exchange in/outflows, transfers between wallets, stablecoin mints and burns, bridges, DEX swaps and large Hyperliquid positions and trades, with labels where a source names the wallet. | `types`, `chain`, `asset`, `min_usd`, `labelled`, `limit` |
| `get_traders` | Hyperliquid trader leaderboard: PnL and ROI per window, account value, observed win rate, drawdown, Sharpe and style tags. | `sort`, `style`, `address`, `from`, `to`, `limit` |
| `get_smart_money` | What the most profitable tracked wallets do: convergence events (several top wallets opening the same side of a coin within a short window) and their current net positioning per coin. | `coin`, `limit` |
| `get_whale_stops` | Resting stop-loss and take-profit orders of the largest tracked Hyperliquid wallets: with a coin, the orders per price bucket (sell stops and buy take-profits below the price, buy stops and sell take-profits above) with totals; without a coin, one row per coin with its largest stop cluster below and above the price. | `coin`, `view`, `from`, `to`, `address`, `kind`, `limit` |
| `get_whales_vs_crowd` | Do the large accounts lean the other way from the crowd? For one coin (or ALL), the long share of tracked Hyperliquid accounts worth $10M or more (by USD) against the crowd below $10M (by accounts), now and over a window, with the gap and how often the two groups leaned opposite ways. | `coin` (required), `hours` |
| `get_top_positions` | The largest open positions right now, by USD: coin, side, size, entry, mark, liquidation price and its distance, leverage, unrealised PnL and the wallet (address and label). | `coin`, `side`, `min_usd`, `venue`, `limit` |
| `get_cohorts` | How wallet cohorts are positioned on one coin or on every position (ALL): by account size (shrimp to whale) and by all-time PnL (profitable, flat, losing, rekt), each with long and short USD, wallets and long share, the change of the long share over 1 h to 7 d, and the recent position changes of $50k or more with the cohorts of the wallet. | `coin`, `dim`, `cohort`, `limit` |
| `get_fresh_wallets` | Accounts that deposited into Hyperliquid and opened a position soon after: per deposit the time, address, USD amount, asset and route, the earliest position after it (coin, side, USD, minutes after the deposit) and what is open now, with how many of all recorded deposits led to such an opening. | `hours`, `within_hours`, `min_usd`, `limit` |
| `get_insurance_fund` | The insurance fund of an exchange: the newest balance per asset with its USD value, the pools (venue-wide or per symbol) and the total of one asset over a window, oldest to newest. | `venue` (required), `asset`, `from`, `to` |
| `get_adl` | Auto-deleveraging, kept apart from liquidations: the fills the venues themselves flag as ADL (venue, coin, side where the venue gives it, exact price, size, USD and time, newest first) and the ADL state of every exchange market now (a risk rating LOW / MEDIUM / HIGH, or the 8-hour PnL drawdown ratio against the trigger ratio and the insurance pool balance), riskiest first. | `venue`, `coin`, `from`, `to`, `limit` |
| `get_security_incidents` | Hacks, exploits, depegs and other security incidents, newest first: detector events and curated incidents with the confirmed loss and primary-source links. | `origin`, `chain`, `min_severity`, `limit` |
| `get_listed_wallets` | Wallets a cited listing names (OFAC SDN list, FBI / IC3 announcements, incident post-mortems of the affected protocol), each as "Listed as <category> by <source>, <date>" with a link. | `address`, `category`, `source`, `network`, `limit` |
| `get_daily_report` | The daily market reports of Blockmetric Research, one per UTC day, written from stored figures of that day: liquidations by coin and venue, the largest orders, clusters, whales, funding and open interest. | `date`, `coin`, `from`, `to`, `limit` |
| `get_exchange_flows` | On-chain flows into and out of exchange wallets over a window: inflow, outflow and net per exchange and asset (stablecoins, BTC, ETH). | `hours`, `exchange`, `asset` |
| `get_my_limits` | The plan behind this server's key (or keyless access): requests per minute and per day and how many are left, the history window, heatmap intervals and whether commercial use is allowed. | - |
| `get_api_status` | Whether the Blockmetric API and its data feeds are healthy right now: overall status, API version, feeds that are delayed or down, and open incidents. | - |
| `get_long_short_history` | The long/short history of one coin, oldest first: per 5-minute, hourly or daily bucket the tracked Hyperliquid positions (USD and wallets per side, ratio) and the account ratios of the exchanges that publish them, as far back as each history reaches. | `coin` (required), `tf`, `from`, `to`, `limit`, `cursor`, `fields` |
| `get_spot_pairs` | The Hyperliquid spot pairs quoted in USDC, largest 24h volume first: the pair key to pass as the coin of get_candles with market spot (e.g. | `limit`, `fields` |
| `get_spot_pair_history` | The stored market context of one Hyperliquid spot pair, oldest first: per reading mark, mid, price 24 h before, 24h notional volume, circulating and total supply, every 5 minutes for pairs with $10,000+ of 24h volume, else hourly (and hourly after 35 days). | `pair` (required), `from`, `to`, `limit`, `cursor` |
| `get_open_interest_by_price` | Where open interest was added and removed per price band over a window: the "open interest added at this price" layer of the heatmap, from the stored open interest and mark price of each venue in 5-minute steps (addedUsd, removedUsd, net per band). | `coin` (required), `hours`, `from`, `to`, `venue`, `bandPct` |
| `get_liquidation_wallets` | The tracked Hyperliquid wallets whose position in a coin would be liquidated in a price band right now: size, side, leverage, liquidation price, distance from the mark and a link to the wallet page. | `coin` (required), `lo`, `hi`, `price`, `clusters`, `side`, `minUsd`, `limit` |
| `get_position_concentration` | How concentrated the tracked Hyperliquid positions of one coin are: the share of the long and of the short notional held by the largest one, five and ten wallets (top1, top5, top10), the number of wallets and the notional per side, the largest single position with its share, and the change over 24 hours among wallets tracked that long. | `coin` (required) |
| `get_vaults` | Hyperliquid vaults with TVL, APR, PnL (day, week, month, all time), leader, age, followers and commission, sorted by the chosen column. | `sort`, `minTvl`, `closed`, `q`, `limit` |
| `get_hyperliquid_protocol` | The Hyperliquid protocol state: the Assistance Fund buybacks (HYPE bought, USD spent and average price over 24 h, 7 d, 30 d and since the start, per UTC day, the newest fills), its holdings, the HYPE supply and HLP (TVL, APR, PnL, account value over time). | `days`, `recent` |
| `get_correlation` | Correlation and beta of daily returns to BTC per coin over the windows of the plan (30 days keyless, 30 and 90 days with a free key, up to 365 days on Pro and up), from stored daily candles; a window with less than 80 % of its days is null. | `coins`, `limit` |
| `get_cluster_observations` | The single liquidation clusters behind the hit rates, newest first: each large cluster of the tracked Hyperliquid positions as recorded (price bucket, USD, positions, mark and distance then, rank) with its outcome for one horizon: reached (with the time it took), not_reached or open. | `coin`, `side`, `outcome`, `horizon`, `from`, `to`, `limit`, `cursor`, `fields` |
| `get_spot_perp_flow` | Whether spot or the perpetual market is doing the net buying of a coin: taker buy and sell USD and the net delta of the spot markets and of every perpetual venue over the same bars, the cumulative deltas (CVD) from the first common bar, and the perp of the spot venues alone. | `coin` (required), `hours`, `from`, `stepMinutes` |
| `get_daily_positions` | The daily snapshot of the positions on the DEX venues that keep only the current state per account (venue lighter, lighter_rh, dydx or gmx; every UTC day stores the positions read that day): per day positions, accounts, long and short notional and the long share for one coin or ALL, plus the largest positions of the newest day with account, side, size, entry and liquidation price. | `venue` (required), `coin`, `days`, `limit` |
| `get_dex_markets` | The market series of the DEX venues dydx and gmx: without coin the newest 5-minute bucket of every market, with coin that market over the window. | `venue` (required), `coin`, `hours` |
<!-- /generated:tools -->

Each result has a short text summary (`content[0]`) and the trimmed JSON in `structuredContent` (for the heatmap: the
clusters, not the full grid). API errors come back as tool results with `isError: true` and the error `code`,
`message`, `doc_url` and `request_id`; invalid arguments too (`code: invalid_arguments`, with the allowed values), so the
model can correct the call. Only an unknown tool name is a JSON-RPC error (`-32602`). Market and on-chain data, collected and processed by Blockmetric Research.
`tools.json` next to this file lists the tools for documentation pages.

Since 0.7.0 open interest is one tool (`get_open_interest`, every venue or one with `venue`) and funding is one tool
with a `view` (`get_funding`: `current`, `predicted`, `spreads`, `heatmap`, `predicted_history`, `interval_changes`). The earlier names
`get_open_interest_by_exchange`, `get_funding_heatmap`, `get_predicted_funding`, `get_predicted_funding_history` and
`get_funding_spreads` still answer for one more version (not listed in `tools/list`), and `get_liquidation_heatmap`
still takes `end` as the earlier name of `to`.

## Configuration (local server)

| Variable | |
|---|---|
| `BLOCKMETRIC_API_KEY` | Your key (`bm_live_…`). Create it on your account page (`/account/api`). Optional: without it every call uses keyless access (free tier, 24 h of history, a trial of 25 requests a day and 10/min per IP); a call after the trial explains how to set a key. |
| `BLOCKMETRIC_BASE_URL` | Optional. Default in the npm package: `https://api.blockmetric.io/v1`. |

### Plans and limits

<!-- generated:plans -->
| Access | Requests | History | Licence | Realtime |
|---|---|---|---|---|
| No key (`X-Blockmetric-Access: public`) | trial of 25 / day, 10 / min per IP address | 24 h | keyless (non-commercial) | - |
| Free | 60 / min, 1,000 / day | 90 days | personal use | - |
| Pro | 90 / min, 5,000 / day | 1 year | personal use | - |
| Desk | 120 / min, 50,000 / day | everything stored | personal use | live stream, webhooks |
| Business | 300 / min, 400,000 / day | everything stored | business use, including display | live stream, webhooks |

Limits apply per account across all its keys; every plan is real time. Every key gets the heatmap of every coin: free keys up to 90 days at every interval from 5m to 1d, paid plans their plan history (1m with Desk and Business; keyless access the last 24 h at 5m, 15m, 1h). Every response names its licence (`meta.license`) and the credit to show (`meta.attribution`). Current prices: **/pricing/api** on the site. Market and on-chain data, collected and processed by Blockmetric Research, without guarantee.
<!-- /generated:plans -->

One tool call is one API request (`get_liquidations` makes two), for the local and the remote server.

### Claude Desktop

`claude_desktop_config.json` (Settings → Developer → Edit Config):

```json
{
  "mcpServers": {
    "blockmetric": {
      "command": "npx",
      "args": ["-y", "blockmetric-mcp"],
      "env": {
        "BLOCKMETRIC_API_KEY": "bm_live_…"
      }
    }
  }
}
```

### Claude Code (local)

```bash
claude mcp add --env BLOCKMETRIC_API_KEY=bm_live_… --transport stdio blockmetric -- npx -y blockmetric-mcp
```

or, shared with a project, `.mcp.json` (keep the key out of version control; Claude Code expands `${BLOCKMETRIC_API_KEY}`
from your environment):

```json
{
  "mcpServers": {
    "blockmetric": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "blockmetric-mcp"],
      "env": {
        "BLOCKMETRIC_API_KEY": "${BLOCKMETRIC_API_KEY}"
      }
    }
  }
}
```

### Cursor

`~/.cursor/mcp.json` (or `.cursor/mcp.json` in a project):

```json
{
  "mcpServers": {
    "blockmetric": {
      "command": "npx",
      "args": ["-y", "blockmetric-mcp"],
      "env": {
        "BLOCKMETRIC_API_KEY": "bm_live_…"
      }
    }
  }
}
```

The same snippets are in `snippets.json` (rendered on the developer hub).

## Try it by hand (local server)

```bash
export BLOCKMETRIC_API_KEY=bm_live_…   # optional
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"get_liquidation_heatmap","arguments":{"coin":"BTC"},"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28"}}}' \
  | npx -y blockmetric-mcp
```

## Security

- Read-only: the tools only issue `GET` requests to the Blockmetric API; nothing is written, traded or sent elsewhere.
- Local server: the key is read from the environment and only sent as `Authorization: Bearer` to
  `BLOCKMETRIC_BASE_URL`. It is never written to stdout; the startup line on stderr shows the first 12 characters only.
- Remote server: the tools call the API inside Blockmetric's own process through a fixed table of endpoints (no tool can
  reach another URL). The key header is passed on to that call, never logged, and the endpoint sends no cookies
  (CORS without credentials). Never put a key into a prompt or a chat message; set it as a request header.
- Revoke a key on `/account/api` at any time; the server then answers with `unauthorized` errors.

## Versioning

`SERVER_VERSION` (in the generated `config.mjs`) is the version of `package.json`; `API_VERSION` names the API
contract the tool tables were generated for. Only query parameters that contract knows are sent. Changes:
`sdk/CHANGELOG.md` in the source tree and https://blockmetric.io/developers/changelog.

## Licence

The MCP server is licensed under the [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)). The licence covers the
code, not the name: "Blockmetric" and the logo are not licensed, so forks must be renamed; "works with Blockmetric" is
fine ([`TRADEMARKS.md`](TRADEMARKS.md)). Data you receive from the API is governed by the API terms
(`/terms#api-license` on the site; `meta.license` in every response); market data of third-party exchanges stays subject
to that exchange's terms (`/terms#third-party-data`). The examples in `examples/` and the code snippets in the API docs
are MIT-0 (copy them into your own code without attribution). No warranty for the data.

## Development

`config.mjs`, `tools.json` and the tool and plan tables of this README are generated from the API's OpenAPI document
(`sdk/openapi.json`) and the tool definitions in `server.mjs`: do not edit them by hand. `server.json` is the entry of
the MCP registry (`io.blockmetric/mcp`). To try a change, run `node server.mjs` and speak JSON-RPC over stdio as shown
under "Try it by hand".
