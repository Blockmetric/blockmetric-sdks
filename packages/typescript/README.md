# blockmetric: TypeScript / JavaScript SDK and CLI

Client for the Blockmetric API. Blockmetric is a crypto derivatives data platform covering Binance, Bybit, Hyperliquid,
Lighter, dYdX, GMX, Gate, HTX, KuCoin, Aster and Bitget: liquidation heatmaps built from real positions (on Hyperliquid, Lighter, dYdX and GMX, where
positions are readable on-chain), live liquidations, open interest, funding (current and predicted), long/short and
order flow per venue with history, whales and smart money, exchange flows, security incidents and the risk radar.

- Zero runtime dependencies, ESM and CommonJS (`import` and `require`, since 0.6.3), tree-shakable, with TypeScript types generated from the OpenAPI document
- Works without a key: `new Blockmetric()` returns data right after `npm install` (keyless access, a trial of 25 requests a day); a free key raises the limits
- Node 18+, Deno, Bun and edge runtimes (anything with `fetch`); keep keys on servers
- Retries with exponential backoff and jitter on 429 / 5xx / network errors, honouring `Retry-After` and the rate-limit headers, with caps on retries and on the total wait; per-request timeouts
- Typed errors: `RateLimitError`, `PlanRequiredError`, `InvalidParamError` and more, all `BlockmetricError` with `code`, `status`, `param`, `requestId`, `docUrl`, `retryable`
- Cursor pagination as async iterators (`paginate`, `pages`), `follow` for new items of a feed with any key
- Live prices (`prices()`, `livePrices()`) and the live stream (radar events, liquidations, markets, prices, large trades) with auto-reconnect, `Last-Event-ID` resume and a heartbeat watchdog
- Webhook signature verification (constant time) and a CLI with `listen --forward-to` for local webhook testing

> On npm as `blockmetric` (no dependencies): `npm install blockmetric`. The CLI runs with `npx blockmetric --help`.
>
> Documentation: https://blockmetric.io/docs/api. Paths such as `/account/api` or `/pricing` in this README are pages
> on https://blockmetric.io.

## Quickstart: three lines, no key

```bash
npm install blockmetric
```

```ts
import { Blockmetric } from 'blockmetric'
const client = new Blockmetric()
console.log((await client.liquidationSummary({ hours: 24 })).data.totalUsd)
```

No account and no key: the client calls the API's keyless access (header `X-Blockmetric-Access: public`) and prints one
hint on stderr that says so. The package from npm has the production base URL `https://api.blockmetric.io/v1` built
in. A build from the source tree has none: set `BLOCKMETRIC_BASE_URL` or pass `baseUrl` for it.

CommonJS works too (since 0.6.3): `const { Blockmetric } = require('blockmetric')`, also `require('blockmetric/webhooks')`.
Use one of the two forms inside one program: a class loaded with `import` and the same class loaded with `require` are
two objects, so `instanceof BlockmetricError` holds only for errors of the copy that threw them.

## Get a free key for more

<!-- generated:keyless -->
| | No key | Free key |
|---|---|---|
| Requests | trial of 25 / day, 10 / min per IP address | 60 / min, 1,000 / day |
| History | 24 h | 90 days |
| Licence | keyless (non-commercial) | personal use |

Without a key the API allows a trial of 25 requests a day per IP address, for a first test. The client paces itself in keyless mode: at most 9 requests per minute (further calls wait for a free slot), `pages()` and `paginate()` stop after 5 pages unless you pass `maxPages`, and `follow()` polls every 60 seconds (at least 30), one page per poll. When the trial of the day is used up, calls fail with the error code `key_required` (HTTP 401) until 00:00 UTC: set a free key for anything that runs longer.
<!-- /generated:keyless -->

Create the key on https://blockmetric.io/account/api (free; every account has a personal developer key; the full key is
shown once) and set it. Nothing else changes in your code:

```bash
export BLOCKMETRIC_API_KEY=bm_live_…
```

```ts
const client = new Blockmetric() // reads BLOCKMETRIC_API_KEY / BLOCKMETRIC_BASE_URL

const { data, meta } = await client.liquidationSummary({ hours: 24 })
console.log(`24h liquidations: $${Math.round(data.totalUsd).toLocaleString()} (longs ${data.longUsd}, shorts ${data.shortUsd})`)
console.log(meta.attribution.text, meta.updatedAt)
```

| `publicAccess` | Without a key |
|---|---|
| not set (default) | keyless access, one hint on stderr |
| `true` | keyless access, no hint |
| `false` | a key is required: every call throws `unauthorized` before any request (use it in production services, so a missing variable fails loudly) |

A key always wins. `client.keyless` and `res.lastResponse.keyless` say which mode a call used. When the API cut a
request to the keyless history window, the answer says so in `meta.warnings` (also on `res.lastResponse.warnings`,
with `res.lastResponse.historyDays`), and the client prints one hint. An error that a key would solve
(`plan_required`, `rate_limited`, `daily_limit_exceeded`) has `keyless: true` and names the free key in its message.
The live stream needs a key of Desk (events and liquidations) or Business (every channel); keep keys on servers, a browser can use keyless access.

Every method resolves to the API envelope `{ data, meta }`. HTTP details are on the non-enumerable `lastResponse`:

```ts
const res = await client.markets({ venue: 'hyperliquid' })
res.lastResponse.rateLimit // example values: { limit: 120, remaining: 118, reset: 1792720440, limitDay: 50000, remainingDay: 49120, resetDay: …, overage: false }
res.lastResponse.requestId // "req_…": quote it when contacting support
```

The daily fields are `null` when the server does not send them. Units everywhere: money in USD, times ISO 8601 UTC,
funding rates, distances and changes as fractions (0.01 = 1 %).

## Endpoints

<!-- generated:endpoints -->
| Method | API | |
|---|---|---|
| `markets({ venue, coin, limit, type, deployer, fields, format })` | `GET /markets` | Market state of a venue |
| `marketHistory(coin, { venue, tf, from, to, limit, fields, format })` | `GET /markets/{coin}/history` | Market history: oracle, premium, impact prices |
| `funding({ coin, limit, fields, format })` | `GET /funding` | Cross-venue funding board |
| `fundingHeatmap({ venue, days, coin })` | `GET /funding/heatmap` | Funding heatmap of a venue |
| `openInterest(coin, { tf, from, to, limit })` | `GET /open-interest/{coin}` | Open interest by exchange |
| `coins({ coin, limit, fields, format })` | `GET /coins` | Hyperliquid coins |
| `longShort({ coin, limit, fields, format })` | `GET /long-short` | Long/short positioning |
| `longShortHistory(coin, { tf, from, to, limit, fields, format })` | `GET /long-short/{coin}/history` | Long/short history of a coin |
| `liquidations({ coin, venue, side, type, minUsd, sinceMinutes, from, to, after, limit, suspect, fields, format })` | `GET /liquidations` (paginated) | Liquidations feed |
| `liquidationSummary({ coin, hours, type, from })` | `GET /liquidations/summary` | Liquidation totals |
| `liquidationsByPrice(coin, { hours, from, venue, step })` | `GET /liquidations/by-price` | Liquidations by price |
| `liqmap(coin, { leverage })` | `GET /liqmap/{coin}` | Liquidation map (current) |
| `liquidationPressure({ coin, band, sort, minUsd, limit })` | `GET /liquidation-pressure` | Liquidation pressure (all coins) |
| `candles(coin, { tf, from, to, limit, price, market, volume, fields, format })` | `GET /candles/{coin}` | Price candles (OHLC) |
| `spotPairs({ limit, fields, format })` | `GET /candles/spot-pairs` | Hyperliquid USDC spot pairs |
| `spotPairHistory(pair, { from, to, limit })` | `GET /spot-pairs/{pair}/history` | Hyperliquid spot pair history |
| `heatmap(coin, { tf, hours, from, to, cells, columns, levels, clusters, venue })` | `GET /heatmap/{coin}` | Liquidation heatmap over time |
| `heatmapOpenInterest(coin, { hours, from, to, venue, bandPct })` | `GET /heatmap/{coin}/open-interest` | Open interest added per price band |
| `heatmapWallets(coin, { lo, hi, price, clusters, side, minUsd, limit })` | `GET /heatmap/{coin}/wallets` | Wallets with their liquidation price in a band |
| `marketStress(coin, { move, limit })` | `GET /markets/{coin}/stress` | Liquidation stress test of a coin |
| `marketConcentration(coin)` | `GET /markets/{coin}/concentration` | Position concentration of a coin |
| `vaults({ sort, minTvl, closed, q, limit })` | `GET /vaults` | Vault leaderboard |
| `hyperliquidProtocol({ days, recent })` | `GET /hyperliquid/protocol` | Hyperliquid protocol state |
| `contextWindows({ coin, from, to, limit })` | `GET /hyperliquid/context-windows` | Market context around large events |
| `correlation({ coins, limit })` | `GET /correlation` | Correlation and beta to BTC |
| `scoreboard({ coin, limit })` | `GET /scoreboard` | Cluster hit rates (scoreboard) |
| `clusterObservations({ coin, side, outcome, horizon, from, to, limit, fields, format })` | `GET /scoreboard/observations` | Cluster observations with outcome |
| `topPositions({ coin, side, minUsd, limit, venue, fields, format })` | `GET /positions/top` (paginated) | Largest positions |
| `whales({ sort, coin, labelled, limit, venue, fields, format })` | `GET /whales` | Whale leaderboard |
| `whaleFeed({ coin, minUsd, from, to, limit, fields, format })` | `GET /whales/feed` (paginated) | Whale position changes |
| `wallet(address, { limit, venue })` | `GET /wallets/{address}` | Wallet detail |
| `walletActivity(address, { limit })` | `GET /wallets/{address}/activity` | Wallet activity |
| `walletHistory(address, { from, to, positions, venue })` | `GET /wallets/{address}/history` | Wallet history |
| `whaleStops({ coin })` | `GET /whales/stops` | Whale stop / TP map |
| `whaleStopsHistory(coin, { from, to, limit })` | `GET /whales/stops/history` | Whale stop / TP map over time |
| `whaleOrderHistory(coin, { address, kind, from, to, limit })` | `GET /whales/orders/history` | Whale order history |
| `traders({ sort, q, style, minAccountValue, limit, fields, format })` | `GET /traders` (paginated) | Trader leaderboard |
| `traderHistory(address, { from, to })` | `GET /traders/{address}/history` | Trader history on the leaderboard |
| `cohorts({ coin, dim, cohort, limit })` | `GET /cohorts` | Cohort positioning |
| `smartMoney({ coin, limit })` | `GET /smart-money` | Smart-money convergence |
| `orderbook(coin, { venue, hours, from, to, bboMinutes })` | `GET /orderbook/{coin}` | Order book liquidity and walls |
| `orderbookDepth(coin, { venue, hours, from, to, stepMinutes, fields, format })` | `GET /orderbook/{coin}/depth` | Order book depth history (±0.5 / 1 / 2 %) |
| `flow(coin, { venue, hours, from, to, stepMinutes })` | `GET /flow/{coin}` | Taker flow (CVD) and volume profile |
| `tape({ coin, venue, side, minUsd, sinceMinutes, from, to, after, limit, fields, format })` | `GET /tape` (paginated) | Large-trade tape |
| `trades(coin, { venue, side, minUsd, address, from, to, after, limit, fields, format })` | `GET /trades/{coin}` (paginated) | Tick trades (Hyperliquid) |
| `tradeCandles(coin, { tf, from, to, limit, fields, format })` | `GET /trades/{coin}/candles` | Second candles and VWAP (Hyperliquid) |
| `screener({ coin, sort, dir, minOiUsd, byVenue, limit, fields, format })` | `GET /screener` | Screener (every coin) |
| `predictedFunding({ coin, limit, fields, format })` | `GET /funding/predicted` | Predicted next funding |
| `predictedFundingHistory(coin, { venue, from, to, limit, fields, format })` | `GET /funding/predicted/{coin}/history` | Predicted funding history of a coin |
| `fundingIntervalChanges({ coin, venue, from, to, limit, fields, format })` | `GET /funding/interval-changes` | Changes of funding intervals |
| `fundingSpreads({ coin, basis, minOiUsd, limit, fields, format })` | `GET /funding/spreads` | Cross-venue funding spreads |
| `sentiment({ days })` | `GET /sentiment` | Blockmetric Sentiment index |
| `radarEvents({ kinds, minSeverity, coin, from, to, limit, fields, format })` | `GET /radar/events` (paginated) | Risk radar events |
| `securityIncidents({ origin, type, chain, minSeverity, limit, fields, format })` | `GET /security/incidents` (paginated) | Security incidents |
| `securityWallets({ category, network, source, q, movedDays, limit, fields, format })` | `GET /security/wallets` (paginated) | Listed wallets |
| `reports({ from, to, coin, limit })` | `GET /reports` (paginated) | Daily reports |
| `report(date)` | `GET /reports/{date}` | Daily report of one day |
| `securityWallet(address, { limit })` | `GET /security/wallets/{address}` | Listed wallet detail |
| `movements({ type, chain, asset, minUsd, labelled, address, from, to, limit, fields, format })` | `GET /movements` (paginated) | Whale movements (on-chain + Hyperliquid) |
| `exchangeFlows({ hours, from, exchange, asset })` | `GET /exchange-flows` | Exchange on-chain flows |
| `stats()` | `GET /stats` (deprecated) | Coverage and freshness |
| `me()` | `GET /me` | The calling key: plan, limits, usage |
| `prices({ coin, fields, format })` | `GET /prices` | Live prices (latest trade) |
| `spotPerpFlow(coin, { hours, from, stepMinutes })` | `GET /flow/{coin}/spot-perp` | CVD spot vs perp |
| `basis(coin, { hours, from, to, tf })` | `GET /markets/{coin}/basis` | Basis (perp vs index and spot) |
| `whalesVsCrowd(coin, { hours, from, to })` | `GET /cohorts/{coin}/whales-vs-crowd` | Whales vs crowd |
| `freshWallets({ hours, from, withinHours, minUsd, limit })` | `GET /wallets/fresh` | Freshly funded accounts |
| `dailyPositions(venue, { coin, days, limit })` | `GET /positions/daily` | Daily positions on Lighter, dYdX and GMX |
| `insuranceFund(venue, { asset, from, to, limit })` | `GET /insurance-fund/{venue}` | Insurance fund of an exchange |
| `dexMarkets(venue, { coin, hours })` | `GET /dex-markets/{venue}` | dYdX and GMX market series |
| `spreads({ coin, venue, minGapBps, minSizeUsd, quote, sort, check, limit })` | `GET /spreads` | Price spreads between venues |
| `adl({ venue, coin, side, minUsd, from, to, limit, fields, format })` | `GET /adl` (paginated) | Auto-deleveraging fills |
| `adlRisk({ venue, coin, symbol, from, to, limit })` | `GET /adl/risk` | ADL state per market |
| `spreadHistory(coin, { a, b, hours, from, to, fields, format })` | `GET /spreads/{coin}/history` | Price spread history of a venue pair |
| `status()` | `GET /status` (public, no key) | API status (public) |
| `stream({ channel, kinds, minSeverity, venue, minUsd, side, provisional, coin, lastEventId })` | `GET /stream` (Desk (events, liquidations) and Business (every channel), Server-Sent Events) | Live event stream (SSE) |
<!-- /generated:endpoints -->

Path parameters come first (`client.heatmap('BTC', { tf: '15m', hours: 24 })`); every method takes request options
`{ signal, timeoutMs, maxRetries }` as the last argument. `client.request('/any/path?x=1')` calls any GET path.

## Liquidation heatmap

```ts
import { Blockmetric, heatmapClusters } from 'blockmetric'

const { data } = await client.heatmap('BTC', { tf: '15m', hours: 24, cells: 'sides' })
const c = heatmapClusters(data, { top: 3 })
for (const x of c?.above ?? []) console.log(`shorts liquidate at ${x.price} (+${(x.distance! * 100).toFixed(1)} %): $${Math.round(x.usd)}`)
for (const x of c?.below ?? []) console.log(`longs liquidate at ${x.price} (${(x.distance! * 100).toFixed(1)} %): $${Math.round(x.usd)}`)
```

Pass `tf` (1m · 5m · 15m · 1h · 4h · 12h · 1d, as your plan allows) for exact columns, `from` / `to` (ISO 8601) for
the window and `cells: 'sides'` for the long and short grids only: every value `heatmapClusters()` needs at about half
the payload (`cells`, their sum, then comes as an empty list).

One word for one thing on every method: `from` / `to` (window), `tf` (interval), `q` (text search), `type` (market
type). The earlier names (`since`, `end`, `search`, `market`, `interval` where `tf` is meant) still work but are marked
`@deprecated`, so your editor strikes them through.

## Live prices

```ts
const { data } = await client.prices({ coin: ['BTC', 'ETH'] }) // every key and keyless
for (const p of data) console.log(p.coin, p.price, p.ts, p.ageSec, p.stale)

// Business: the whole state, updated every second from the stream
for await (const s of client.livePrices({ coin: ['BTC', 'ETH'] })) console.log(s.feed, s.prices.BTC?.price, s.changed.length)
```

`prices()` returns the price of the latest trade of every Hyperliquid market (main dex and builder-deployed markets such
as `xyz:TSLA`) with the trade time; `livePrices()` keeps that state for you: a snapshot replaces it, an update merges the
markets that traded, removed markets are dropped, and each step yields `{ prices, feed, snapshot, changed, removed,
createdAt }`. Other venues: `markets()` and `stream({ channel: 'markets' })` carry their sampled mark price.

## Candles with volume, market history

```ts
const { data: c } = await client.candles('BTC', { tf: '1h', limit: 24 })
for (const k of c.candles) {
  const delta = k.takerBuyUsd != null && k.takerSellUsd != null ? k.takerBuyUsd - k.takerSellUsd : null
  console.log(k.t, k.close, k.volumeUsd, k.trades, delta, k.provisional ? '(provisional)' : '')
}

const { data: h } = await client.marketHistory('BTC', { tf: '1h', limit: 12 }) // tf '5m' too: every interval on every key
for (const p of h.points) console.log(p.t, p.mark, p.oracle, p.premium, p.impactBid, p.impactAsk)

// One venue over time: funding, open interest, long/short (venue: hyperliquid | lighter | binance | bybit).
const bybit = await client.marketHistory('BTC', { venue: 'bybit', tf: '1h', limit: 500 })
for (const p of bybit.data.points) console.log(p.t, p.fundingHourly, p.openInterestUsd, p.openInterestUnit, p.longShortRatio)
const older = bybit.meta.nextCursor ? await client.marketHistory('BTC', { venue: 'bybit', limit: 500, cursor: bybit.meta.nextCursor }) : null

const { data: o } = await client.candles('BTC', { tf: '1h', limit: 24, price: 'oracle' }) // oracle price, no volume
const { data: pairs } = await client.spotPairs() // every Hyperliquid USDC spot pair: key, pair, volume24hUsd, live
const { data: s } = await client.candles(pairs[0]!.key, { tf: '1h', limit: 24, market: 'spot' })
console.log(o.oracle?.setBy, s.spot, s.candles.length)
```

Where the Hyperliquid fill record covers a bucket, the candle is a Hyperliquid trade candle (`price: 'trades'`,
`volumeVenue: 'hyperliquid'`) with `volumeUsd`, `volumeBase`, `trades`, `takerBuyUsd` and `takerSellUsd`. A bucket the
archive does not have yet is built from live trades and marked `provisional: true`; it is replaced from the archive
about 1 to 2 hours later. Every candle also carries `volumeAllUsd`, the volume of every perpetual venue that covers the
whole bucket, summed (`null` where none does; `volumeAllProvisional` when a part is still live); `volume: 'venues'`
adds `volumeByVenue`, the parts per venue. `marketHistory` returns mark, Hyperliquid oracle price, premium, impact bid / ask, hourly
funding and open interest per 5-minute or hourly bucket (`oracleSetBy: 'deployer'` on HIP-3 markets); oracle, premium
and the impact prices are `null` on buckets from before they were recorded. On the other venues `oracle` is the
exchange's index price and `premium` its premium, from the day we store them for the venue. `price: 'oracle'` returns Hyperliquid
oracle price candles of the perp market (volume fields `null`); `market: 'spot'` returns trade candles of a Hyperliquid
spot pair quoted in USDC, where the coin is a perp coin (`BTC`), a spot token name (`PURR`) or a pair key from
`spotPairs()` (`@142`).

## Pagination

```ts
for await (const liq of client.paginate('liquidations', { from: new Date(Date.now() - 86_400_000).toISOString(), coin: 'BTC', limit: 1000 })) {
  console.log(liq.ts, liq.venue, liq.side, liq.usd)
}
for await (const page of client.pages('radarEvents', { minSeverity: 3 }, { maxPages: 2 })) console.log(page.data.length, page.lastResponse.rateLimit.remaining)
```

## New items as they arrive (any key)

```ts
const ctrl = new AbortController()
for await (const liq of client.follow('liquidations', { coin: 'BTC', limit: 200 }, { intervalMs: 15_000, signal: ctrl.signal })) {
  if ((liq.usd ?? 0) >= 100_000) console.log('big liquidation', liq.side, liq.usd, liq.price)
}
```

Works without a key too, at the slower keyless pace (see [Get a free key for more](#get-a-free-key-for-more)).
`follow()` polls a feed (`liquidations`, `whaleFeed`, `radarEvents`, `tape`, `movements`), reads back until the newest
item it has already seen and yields every new item once, oldest first. Retryable errors go to `onError` and the loop
continues; `onGap` reports bursts larger than `maxPagesPerPoll` pages. Mind your per-minute limit when choosing the
interval.

## Live stream (Desk, Business)

Desk opens the `events` and `liquidations` channels over one connection, Business every channel over two. Another
channel answers 403 `plan_required` (param `channel`), one connection too many 429 `stream_limit`.

```ts
const ctrl = new AbortController()
for await (const event of client.stream({ kinds: ['big_liquidation', 'liq_cascade'], minSeverity: 2 }, { signal: ctrl.signal })) {
  console.log(event.type, event.data.severity, event.data.title)
}

// Every single liquidation of at least $100k, as it is stored
for await (const f of client.stream({ channel: 'liquidations', minUsd: 100_000 })) console.log(f.data.venue, f.data.coin, f.data.side, f.data.usd, f.data.feed)

// Large taker buys of BTC and ETH (the GET /tape rows, live)
for await (const f of client.stream({ channel: 'tape', coin: ['BTC', 'ETH'], side: 'buy' })) console.log(f.data.coin, f.data.px, f.data.usd, f.data.whale)
```

| `channel` | Frames (typed per channel) | Freshness |
|---|---|---|
| `events` (default) | radar events in the webhook envelope | as soon as a detector stores them |
| `liquidations` | `LiquidationFrame`, one per liquidation (`venue`, `coin`, `minUsd`) | exchanges within seconds (`feed: 'live'`); Hyperliquid with the fill record, about 1 to 2 hours later (`feed: 'archive'`) |
| `markets` | `MarketsFrame`: a snapshot, then the markets whose values changed | each value as new as its sample (`ageSec`) |
| `prices` | `PricesFrame`: a snapshot, then the markets that traded, once a second | about 1 to 3 s after the trade |
| `bbo` | `BboFrame`: a snapshot of the best bid and offer with size of every market and venue (the quotes of `orderbook()` `data.bbo`), then the quotes that changed, once a second (`coin`, `venue`) | each quote with its `receivedAt` and `ageMs` |
| `tape` | `TapeFrame`, one per large taker print (`venue`, `coin`, `side`, `minUsd`) | about 10 to 30 s after the print |

The iterator reconnects after drops, the server's hourly reconnect and silent connections (no heartbeat for
`idleTimeoutMs`, default 45 s). On `events`, `liquidations` and `tape` it resumes with `Last-Event-ID` (`lastEventId`
also takes `"evt_…"`, `"liq_…"` and `"tape_…"`); `onGap` tells you when you were away longer than the resume window:
backfill with `radarEvents()`, `liquidations({ after })` or `tape({ after })`. `markets`, `prices` and `bbo` are a state: every
connection starts with a snapshot. Without a stream plan, `follow()` gives events, liquidations and the tape by polling and
`prices()` the live prices.

## Webhooks

```ts
import { constructEvent } from 'blockmetric/webhooks'

// rawBody: the exact bytes received (Buffer / Uint8Array / string), not re-serialised JSON
const event = await constructEvent(rawBody, req.headers['blockmetric-signature'], process.env.BLOCKMETRIC_WEBHOOK_SECRET!)
// throws BlockmetricError { code: 'invalid_signature' } when the signature or timestamp (±300 s) does not match
```

`verify(body, header, secret, { tolerance })` returns a boolean; `sign(body, secret)` creates a header (tests). Answer
with a 2xx within 10 seconds and deduplicate on `event.id` (deliveries are at-least-once).

## Errors and retries

```ts
import { BlockmetricError, PlanRequiredError, RateLimitError } from 'blockmetric'

try {
  await client.heatmap('SOL', { tf: '15m' })
} catch (e) {
  if (e instanceof RateLimitError) console.error('slow down for', e.retryAfter, 's')
  else if (e instanceof PlanRequiredError) console.error('needs a higher plan:', e.message)
  else if (e instanceof BlockmetricError) console.error(e.code, e.status, e.param, e.message, e.requestId, e.docUrl)
}
```

| Class | `code` |
|---|---|
| `InvalidParamError` | `invalid_param` (and any other 400) |
| `AuthenticationError` | `unauthorized` |
| `PermissionDeniedError` | `scope_required`, `ip_not_allowed`, `origin_not_allowed`, `source_restricted`, `linked_account`, `https_required` |
| `PlanRequiredError` (a `PermissionDeniedError`) | `plan_required` |
| `NotFoundError` | `not_found` |
| `RateLimitError` | `rate_limited`, `daily_limit_exceeded`, `stream_limit` |
| `ServerError` | `internal_error`, `service_busy` (and any other 5xx) |
| `NetworkError` | `timeout`, `network_error` (no HTTP answer) |

Every class is a `BlockmetricError`, and `code` stays the exact reason (the Python SDK has the same classes).

| `code` | What to do |
|---|---|
| `invalid_param` | fix the parameter named in `param` |
| `unauthorized` | check the key (revoked, expired, typo); with `publicAccess: false`: no key is set |
| `plan_required`, `scope_required` | the plan or key does not cover this request (`keyless: true`: the call had no key) |
| `source_restricted` (when the API sends it) | that exchange is withheld at present; use the aggregates |
| `rate_limited`, `daily_limit_exceeded`, `stream_limit` | retried automatically up to `maxRetryDelayMs`; then slow down |
| `timeout`, `network_error`, `internal_error` | retried automatically |

Retries wait for the server's `Retry-After` (429 and 503) plus a little jitter; a 429 without it waits for the reset the
rate-limit headers name, everything else backs off exponentially with jitter (0.5 s to 8 s). A 4xx other than 429 is
never retried. `error.retryAfter` carries the seconds.

| Option | Default | |
|---|---|---|
| `apiKey` | `BLOCKMETRIC_API_KEY` | without one: keyless access |
| `publicAccess` | keyless with a hint | `true` no hint, `false` a key is required |
| `keylessRequestsPerMinute` | `KEYLESS_DEFAULTS.requestsPerMinute` | keyless pace of the client; never above the API's limit |
| `hints`, `onHint` | `true`, stderr | keyless hints, each kind once; `hints: false` switches them off |
| `baseUrl` | `BLOCKMETRIC_BASE_URL`, then the built-in production URL | |
| `timeoutMs` | `30000` | per attempt |
| `maxRetries` | `3` | 429, 5xx, timeouts, network errors; at most 10 |
| `maxRetryDelayMs` | `60000` | a longer `Retry-After` (daily limit) fails immediately |
| `maxRetryTotalMs` | `120000` | longest total wait of all retries of one call |
| `etagCache` | `false` | revalidate with `If-None-Match`, 304s served from memory |
| `userAgent` | - | your app, put in front of `blockmetric-js/<version>` |
| `onRetry`, `onWarning` | - | hooks for logging: every retry, every `meta.warnings` entry |
| `fetch` | `globalThis.fetch` | custom fetch (proxies, tests) |

## CLI

```bash
npx blockmetric liquidations          # works without a key (keyless access)
npx blockmetric login                 # paste the key (hidden); stored in ~/.config/blockmetric/config.json (0600)
npx blockmetric whoami                # key prefix, plan, limits per minute and day
npx blockmetric heatmap BTC --tf 15m --hours 24 --to 2026-11-20T00:00:00Z
npx blockmetric liquidations --hours 24
npx blockmetric liquidations --follow --min-usd 100000
npx blockmetric candles ETH --tf 4h --limit 30
npx blockmetric candles BTC --price oracle       # Hyperliquid oracle price candles
npx blockmetric candles PURR --market spot       # trade candles of a Hyperliquid spot pair
npx blockmetric screener --sort change24h
npx blockmetric whales --sort near_liq
npx blockmetric wallet 0x…
npx blockmetric stream --kinds big_liquidation --json | jq .
npx blockmetric listen --forward-to http://localhost:3000/hook   # forwards live events, signed like real webhooks
npx blockmetric webhooks trigger big_liquidation --forward-to http://localhost:3000/hook
```

Tables by default, `--json` for piping. `listen` prints a local signing secret (`whsec_…`) and signs every forwarded
event exactly like real webhook deliveries; without Desk or Business it polls `/radar/events` instead of streaming.

## Plans and limits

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

The first row is the API's keyless access (header `X-Blockmetric-Access: public`): this SDK, its CLI and the MCP server
`blockmetric-mcp` use it when no key is set. A free key works with every method except `stream()` (Desk: events and liquidations, Business: every channel); `clusterObservations()` reads the newest 200 observations on every key and keyless, older ones with Desk or Business; history
and some parameters depend on the plan.

## Versioning

The SDK follows semantic versioning (`SDK_VERSION`, `package.json`) and is generated against one API contract
(`API_VERSION`, sent in the User-Agent). Within `/api/v1` the API only adds fields and parameters, so an older SDK keeps
working; `lastResponse.apiVersion` shows the contract that answered, `lastResponse.deprecation` / `sunset` announce
removals. Changes: `sdk/CHANGELOG.md` in the source tree and https://blockmetric.io/developers/changelog.

## Licence

The SDK and its CLI is licensed under the [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)). The licence covers the
code, not the name: "Blockmetric" and the logo are not licensed, so forks must be renamed; "works with Blockmetric" is
fine ([`TRADEMARKS.md`](TRADEMARKS.md)). Data you receive from the API is governed by the API terms
(`/terms#api-license` on the site; `meta.license` in every response); market data of third-party exchanges stays subject
to that exchange's terms (`/terms#third-party-data`). The code examples in this README and the snippets in the API docs
are MIT-0 (copy them into your own code without attribution). No warranty for the data.

## Development

```bash
cd packages/typescript
npm install               # TypeScript and the Node types (development only; the package has no dependencies)
npm run build             # tsc writes dist/ (git-ignored)
node dist/bin.js --help
npm pack --dry-run        # what a release contains
```

`src/types.gen.ts`, `src/config.gen.ts` and the endpoint and plan tables of this README are generated from the API's
OpenAPI document (`sdk/openapi.json`): do not edit them by hand. A release build has the production base URL in
`src/config.gen.ts`. Examples: `examples/recipes/` (each with a plain-`fetch` and an SDK version).
