# blockmetric (Python)

Python client of the Blockmetric API. Blockmetric is a crypto derivatives data platform covering Binance, Bybit,
Hyperliquid, Lighter, dYdX, GMX, Gate, HTX, KuCoin, Aster and Bitget: liquidation heatmaps built from real positions (on Hyperliquid, Lighter, dYdX and
GMX, where positions are readable on-chain), live liquidations, open interest, funding (current and predicted),
long/short ratios and order flow per venue with history, whales and smart money, exchange flows and security incidents. Standard library only, Python 3.9+, fully typed (TypedDicts generated from the OpenAPI
document).

## Quickstart: three lines, no key

```bash
pip install blockmetric
```

```python
from blockmetric import Blockmetric
client = Blockmetric()
print(client.liquidation_summary(hours=24)["data"]["totalUsd"])
```

No account and no key: the client calls the API's keyless access (header `X-Blockmetric-Access: public`) and prints one
hint on stderr that says so. The version on PyPI has the production base URL `https://api.blockmetric.io/v1` built in.
A build from the source tree (`pip install -e packages/python`) has none: set `BLOCKMETRIC_BASE_URL` or pass `base_url=` for
it.

Documentation: https://blockmetric.io/docs/api. Paths such as `/account/api` or `/pricing` in this README are pages on
https://blockmetric.io.

## Get a free key for more

<!-- generated:keyless -->
| | No key | Free key |
|---|---|---|
| Requests | trial of 25 / day, 10 / min per IP address | 60 / min, 1,000 / day |
| History | 24 h | 90 days |
| Licence | keyless (non-commercial) | personal use |

Without a key the API allows a trial of 25 requests a day per IP address, for a first test. The client paces itself in keyless mode: at most 9 requests per minute (further calls wait for a free slot), `pages()` and `paginate()` stop after 5 pages unless you pass `max_pages`, and `follow()` polls every 60 seconds (at least 30), one page per poll. When the trial of the day is used up, calls fail with the error code `key_required` (HTTP 401) until 00:00 UTC: set a free key for anything that runs longer.
<!-- /generated:keyless -->

Create the key on https://blockmetric.io/account/api (free; every account has a personal developer key; the full key is
shown once) and set it. Nothing else changes in your code:

```bash
export BLOCKMETRIC_API_KEY=bm_live_...
```

```python
client = Blockmetric()  # reads BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL
res = client.liquidation_summary(hours=24)
s = res["data"]
print(f"24h liquidations: ${s['totalUsd']:,.0f} (longs ${s['longUsd']:,.0f}, shorts ${s['shortUsd']:,.0f})")
print(res.last_response.rate_limit.remaining, "requests left this minute")
```

| `public_access` | Without a key |
|---|---|
| not set (default) | keyless access, one hint on stderr |
| `True` | keyless access, no hint |
| `False` | a key is required: every call raises `unauthorized` before any request (use it in production services, so a missing variable fails loudly) |

A key always wins. `client.keyless` and `res.last_response.keyless` say which mode a call used. When the API cut a
request to the keyless history window, the answer says so in `meta["warnings"]` (also on `res.last_response.warnings`,
with `res.last_response.history_days`), and the client prints one hint. An error that a key would solve
(`plan_required`, `rate_limited`, `daily_limit_exceeded`) has `keyless == True` and names the free key in its message.
`keyless_requests_per_minute=` lowers the keyless pace, `hints=False` switches the hints off, `on_hint(message, kind)`
receives them instead of stderr. The live stream needs a key of Desk (events and liquidations) or Business (every
channel).

Every method returns the API envelope `{"data": ..., "meta": ...}` as a plain `dict` (JSON-serialisable), typed as the
matching TypedDict (`blockmetric.types.LiquidationSummaryResponse`, …). The HTTP details are attached as
`res.last_response`: `status`, `request_id`, `rate_limit` (`limit`, `remaining`, `reset` per minute; `limit_day`,
`remaining_day`, `reset_day` and `overage` when the server sends them), `etag`, `not_modified`, `deprecation`, `sunset`,
`api_version`, `key_expires_at`, `headers`, `keyless`, `warnings`, `history_days`. `client.last_response` holds those of the most recent request.

## Endpoints

<!-- generated:endpoints -->
| Method | API | |
|---|---|---|
| `markets(venue=, coin=, limit=, type=, deployer=, fields=, format=)` | `GET /markets` | Market state of a venue |
| `market_history(coin, venue=, tf=, from_=, to=, limit=, fields=, format=)` | `GET /markets/{coin}/history` | Market history: oracle, premium, impact prices |
| `funding(coin=, limit=, fields=, format=)` | `GET /funding` | Cross-venue funding board |
| `funding_heatmap(venue=, days=, coin=)` | `GET /funding/heatmap` | Funding heatmap of a venue |
| `open_interest(coin, tf=, from_=, to=, limit=)` | `GET /open-interest/{coin}` | Open interest by exchange |
| `coins(coin=, limit=, fields=, format=)` | `GET /coins` | Hyperliquid coins |
| `long_short(coin=, limit=, fields=, format=)` | `GET /long-short` | Long/short positioning |
| `long_short_history(coin, tf=, from_=, to=, limit=, fields=, format=)` | `GET /long-short/{coin}/history` | Long/short history of a coin |
| `liquidations(coin=, venue=, side=, type=, min_usd=, since_minutes=, from_=, to=, after=, limit=, suspect=, fields=, format=)` | `GET /liquidations` (paginated) | Liquidations feed |
| `liquidation_summary(coin=, hours=, type=, from_=)` | `GET /liquidations/summary` | Liquidation totals |
| `liquidations_by_price(coin, hours=, from_=, venue=, step=)` | `GET /liquidations/by-price` | Liquidations by price |
| `liqmap(coin, leverage=)` | `GET /liqmap/{coin}` | Liquidation map (current) |
| `liquidation_pressure(coin=, band=, sort=, min_usd=, limit=)` | `GET /liquidation-pressure` | Liquidation pressure (all coins) |
| `candles(coin, tf=, from_=, to=, limit=, price=, market=, volume=, fields=, format=)` | `GET /candles/{coin}` | Price candles (OHLC) |
| `spot_pairs(limit=, fields=, format=)` | `GET /candles/spot-pairs` | Hyperliquid USDC spot pairs |
| `spot_pair_history(pair, from_=, to=, limit=)` | `GET /spot-pairs/{pair}/history` | Hyperliquid spot pair history |
| `heatmap(coin, tf=, hours=, from_=, to=, cells=, columns=, levels=, clusters=, venue=)` | `GET /heatmap/{coin}` | Liquidation heatmap over time |
| `heatmap_open_interest(coin, hours=, from_=, to=, venue=, band_pct=)` | `GET /heatmap/{coin}/open-interest` | Open interest added per price band |
| `heatmap_wallets(coin, lo=, hi=, price=, clusters=, side=, min_usd=, limit=)` | `GET /heatmap/{coin}/wallets` | Wallets with their liquidation price in a band |
| `market_stress(coin, move=, limit=)` | `GET /markets/{coin}/stress` | Liquidation stress test of a coin |
| `market_concentration(coin)` | `GET /markets/{coin}/concentration` | Position concentration of a coin |
| `vaults(sort=, min_tvl=, closed=, q=, limit=)` | `GET /vaults` | Vault leaderboard |
| `hyperliquid_protocol(days=, recent=)` | `GET /hyperliquid/protocol` | Hyperliquid protocol state |
| `context_windows(coin=, from_=, to=, limit=)` | `GET /hyperliquid/context-windows` | Market context around large events |
| `correlation(coins=, limit=)` | `GET /correlation` | Correlation and beta to BTC |
| `scoreboard(coin=, limit=)` | `GET /scoreboard` | Cluster hit rates (scoreboard) |
| `cluster_observations(coin=, side=, outcome=, horizon=, from_=, to=, limit=, fields=, format=)` | `GET /scoreboard/observations` | Cluster observations with outcome |
| `top_positions(coin=, side=, min_usd=, limit=, venue=, fields=, format=)` | `GET /positions/top` (paginated) | Largest positions |
| `whales(sort=, coin=, labelled=, limit=, venue=, fields=, format=)` | `GET /whales` | Whale leaderboard |
| `whale_feed(coin=, min_usd=, from_=, to=, limit=, fields=, format=)` | `GET /whales/feed` (paginated) | Whale position changes |
| `wallet(address, limit=, venue=)` | `GET /wallets/{address}` | Wallet detail |
| `wallet_activity(address, limit=)` | `GET /wallets/{address}/activity` | Wallet activity |
| `wallet_history(address, from_=, to=, positions=, venue=)` | `GET /wallets/{address}/history` | Wallet history |
| `whale_stops(coin=)` | `GET /whales/stops` | Whale stop / TP map |
| `whale_stops_history(coin, from_=, to=, limit=)` | `GET /whales/stops/history` | Whale stop / TP map over time |
| `whale_order_history(coin, address=, kind=, from_=, to=, limit=)` | `GET /whales/orders/history` | Whale order history |
| `traders(sort=, q=, style=, min_account_value=, limit=, fields=, format=)` | `GET /traders` (paginated) | Trader leaderboard |
| `trader_history(address, from_=, to=)` | `GET /traders/{address}/history` | Trader history on the leaderboard |
| `cohorts(coin=, dim=, cohort=, limit=)` | `GET /cohorts` | Cohort positioning |
| `smart_money(coin=, limit=)` | `GET /smart-money` | Smart-money convergence |
| `orderbook(coin, venue=, hours=, from_=, to=, bbo_minutes=)` | `GET /orderbook/{coin}` | Order book liquidity and walls |
| `orderbook_depth(coin, venue=, hours=, from_=, to=, step_minutes=, fields=, format=)` | `GET /orderbook/{coin}/depth` | Order book depth history (±0.5 / 1 / 2 %) |
| `flow(coin, venue=, hours=, from_=, to=, step_minutes=)` | `GET /flow/{coin}` | Taker flow (CVD) and volume profile |
| `tape(coin=, venue=, side=, min_usd=, since_minutes=, from_=, to=, after=, limit=, fields=, format=)` | `GET /tape` (paginated) | Large-trade tape |
| `trades(coin, venue=, side=, min_usd=, address=, from_=, to=, after=, limit=, fields=, format=)` | `GET /trades/{coin}` (paginated) | Tick trades (Hyperliquid) |
| `trade_candles(coin, tf=, from_=, to=, limit=, fields=, format=)` | `GET /trades/{coin}/candles` | Second candles and VWAP (Hyperliquid) |
| `screener(coin=, sort=, dir=, min_oi_usd=, by_venue=, limit=, fields=, format=)` | `GET /screener` | Screener (every coin) |
| `predicted_funding(coin=, limit=, fields=, format=)` | `GET /funding/predicted` | Predicted next funding |
| `predicted_funding_history(coin, venue=, from_=, to=, limit=, fields=, format=)` | `GET /funding/predicted/{coin}/history` | Predicted funding history of a coin |
| `funding_interval_changes(coin=, venue=, from_=, to=, limit=, fields=, format=)` | `GET /funding/interval-changes` | Changes of funding intervals |
| `funding_spreads(coin=, basis=, min_oi_usd=, limit=, fields=, format=)` | `GET /funding/spreads` | Cross-venue funding spreads |
| `sentiment(days=)` | `GET /sentiment` | Blockmetric Sentiment index |
| `radar_events(kinds=, min_severity=, coin=, from_=, to=, limit=, fields=, format=)` | `GET /radar/events` (paginated) | Risk radar events |
| `security_incidents(origin=, type=, chain=, min_severity=, limit=, fields=, format=)` | `GET /security/incidents` (paginated) | Security incidents |
| `security_wallets(category=, network=, source=, q=, moved_days=, limit=, fields=, format=)` | `GET /security/wallets` (paginated) | Listed wallets |
| `reports(from_=, to=, coin=, limit=)` | `GET /reports` (paginated) | Daily reports |
| `report(date)` | `GET /reports/{date}` | Daily report of one day |
| `security_wallet(address, limit=)` | `GET /security/wallets/{address}` | Listed wallet detail |
| `movements(type=, chain=, asset=, min_usd=, labelled=, address=, from_=, to=, limit=, fields=, format=)` | `GET /movements` (paginated) | Whale movements (on-chain + Hyperliquid) |
| `exchange_flows(hours=, from_=, exchange=, asset=)` | `GET /exchange-flows` | Exchange on-chain flows |
| `stats()` | `GET /stats` (deprecated) | Coverage and freshness |
| `me()` | `GET /me` | The calling key: plan, limits, usage |
| `prices(coin=, fields=, format=)` | `GET /prices` | Live prices (latest trade) |
| `spot_perp_flow(coin, hours=, from_=, step_minutes=)` | `GET /flow/{coin}/spot-perp` | CVD spot vs perp |
| `basis(coin, hours=, from_=, to=, tf=)` | `GET /markets/{coin}/basis` | Basis (perp vs index and spot) |
| `whales_vs_crowd(coin, hours=, from_=, to=)` | `GET /cohorts/{coin}/whales-vs-crowd` | Whales vs crowd |
| `fresh_wallets(hours=, from_=, within_hours=, min_usd=, limit=)` | `GET /wallets/fresh` | Freshly funded accounts |
| `daily_positions(venue, coin=, days=, limit=)` | `GET /positions/daily` | Daily positions on Lighter, dYdX and GMX |
| `insurance_fund(venue, asset=, from_=, to=, limit=)` | `GET /insurance-fund/{venue}` | Insurance fund of an exchange |
| `dex_markets(venue, coin=, hours=)` | `GET /dex-markets/{venue}` | dYdX and GMX market series |
| `spreads(coin=, venue=, min_gap_bps=, min_size_usd=, quote=, sort=, check=, limit=)` | `GET /spreads` | Price spreads between venues |
| `adl(venue=, coin=, side=, min_usd=, from_=, to=, limit=, fields=, format=)` | `GET /adl` (paginated) | Auto-deleveraging fills |
| `adl_risk(venue=, coin=, symbol=, from_=, to=, limit=)` | `GET /adl/risk` | ADL state per market |
| `spread_history(coin, a=, b=, hours=, from_=, to=, fields=, format=)` | `GET /spreads/{coin}/history` | Price spread history of a venue pair |
| `status()` | `GET /status` (public, no key) | API status (public) |
| `stream(channel=, kinds=, min_severity=, venue=, min_usd=, side=, provisional=, coin=, last_event_id=)` | `GET /stream` (Desk (events, liquidations) and Business (every channel), Server-Sent Events) | Live event stream (SSE) |
<!-- /generated:endpoints -->

Parameters are keyword-only; snake_case (`min_usd`) and the API's camelCase (`minUsd`) both work, an unknown one
raises `TypeError` before any request. Lists become comma-separated values (`kinds=["hack", "depeg"]`), booleans
`true` / `false`. Units: times ISO 8601 UTC, money in USD, funding rates, distances and changes as fractions
(0.01 = 1 %).

One time vocabulary on every method: `from_` (start, ISO 8601; `from` is a Python keyword), `to` (end), `tf`
(interval), `q` (text search) and `type` (market type, e.g. `type="hip3"`). The earlier names (`since=`, `end=`,
`search=`, `market=`, `interval=` where `tf` is meant) still work, emit a `DeprecationWarning` that points at your line
and are sent under the new name; passing both names raises `TypeError`. Also deprecated (they warn and still work):
`step_minutes` and `layer` on `heatmap()`, the history mode of `long_short()` (use `long_short_history()`), and
`stats()` (use `status()`, whose `data["coverage"]` carries
the same figures, and `me()`). `call()` and `paginate()` pass parameters to the API as they are.

## Liquidation heatmap

```python
from blockmetric import Blockmetric, heatmap_clusters

hm = client.heatmap("BTC", tf="15m", hours=24, cells="sides")["data"]
c = heatmap_clusters(hm, top=3)
for x in c["above"]:
    print(f"shorts liquidate at {x['price']:,.0f} (+{x['distance']:.1%}): ${x['usd']:,.0f}")
for x in c["below"]:
    print(f"longs liquidate at {x['price']:,.0f} ({x['distance']:.1%}): ${x['usd']:,.0f}")
```

`tf` is the column interval (1m · 5m · 15m · 1h · 4h · 12h · 1d, as your plan allows), `to=` (ISO 8601) pages back in
time, `from_=` starts the window at a time instead of `hours`. `cells="sides"` (recommended) sends the long and short
grids (`longCells`, `shortCells`) without their sum, about half the size with every value kept; `heatmap_clusters`
reads those two. `cells="total"` sends only the summed `cells`, the default `"all"` all three.

## Candles with volume, market history

```python
for k in client.candles("BTC", tf="1h", limit=24)["data"]["candles"]:
    buy, sell = k["takerBuyUsd"], k["takerSellUsd"]
    delta = buy - sell if buy is not None and sell is not None else None
    print(k["t"], k["close"], k["volumeUsd"], k["trades"], delta, "(provisional)" if k["provisional"] else "")

for p in client.market_history("BTC", tf="1h", limit=12)["data"]["points"]:  # tf="5m" too: every interval on every key
    print(p["t"], p["mark"], p["oracle"], p["premium"], p["impactBid"], p["impactAsk"])

bybit = client.market_history("BTC", venue="bybit", tf="1h", limit=500)  # venue: also lighter, binance, gate, htx, kucoin, aster, bitget
for p in bybit["data"]["points"]:
    print(p["t"], p["fundingHourly"], p["openInterestUsd"], p["openInterestUnit"], p["longShortRatio"])
older = client.market_history("BTC", venue="bybit", limit=500, cursor=bybit["meta"]["nextCursor"]) if bybit["meta"].get("nextCursor") else None

oracle = client.candles("BTC", tf="1h", limit=24, price="oracle")["data"]  # oracle price, no volume
pairs = client.spot_pairs()["data"]  # every Hyperliquid USDC spot pair: key, pair, volume24hUsd, live
spot = client.candles(pairs[0]["key"], tf="1h", limit=24, market="spot")["data"]
print(oracle.get("oracle", {}).get("setBy"), spot.get("spot"), len(spot["candles"]))
```

Where the Hyperliquid fill record covers a bucket, the candle is a Hyperliquid trade candle (`price` `"trades"`,
`volumeVenue` `"hyperliquid"`) with `volumeUsd`, `volumeBase`, `trades`, `takerBuyUsd` and `takerSellUsd`. A bucket the
archive does not have yet is built from live trades and marked `provisional`; it is replaced from the archive about 1 to
2 hours later. Every candle also carries `volumeAllUsd`, the volume of every perpetual venue that covers the whole
bucket, summed (`None` where none does; `volumeAllProvisional` when a part is still live); `volume="venues"` adds
`volumeByVenue`, the parts per venue. `market_history` returns mark, Hyperliquid oracle price, premium, impact bid / ask, hourly funding and
open interest per 5-minute or hourly bucket (`oracleSetBy` `"deployer"` on HIP-3 markets); oracle, premium and the
impact prices are `None` on buckets from before they were recorded. On the other venues `oracle` is the exchange's index
price and `premium` its premium, from the day we store them for the venue. `price="oracle"` returns Hyperliquid oracle price
candles of the perp market (volume fields `None`); `market="spot"` returns trade candles of a Hyperliquid spot pair
quoted in USDC, where the coin is a perp coin (`BTC`), a spot token name (`PURR`) or a pair key from `spot_pairs()`
(`@142`).

## pandas

```python
from blockmetric import Blockmetric, to_frame

client = Blockmetric()
candles = to_frame(client.candles("BTC", tf="1h", limit=500), index="t")      # data.candles, t as UTC timestamps
funding = to_frame(client.market_history("BTC", venue="bybit", limit=720))    # funding, open interest, long/short
board = to_frame(client.funding())                                            # byVenue_hyperliquid_fundingApr, ...
print(candles["close"].pct_change().describe())
```

`to_frame(res)` (also `client.to_frame(res)`) turns a response into a `pandas.DataFrame`: one line per row, nested
objects as columns joined with `_`, ISO times as timezone-aware UTC timestamps. `rows="points"` names the list inside
`data` when there are several, `index="t"` sets the index, `parse_times=False` keeps the time strings. pandas is
optional: `pip install "blockmetric[pandas]"`; the client itself needs nothing but the standard library. For large
pulls, `client.text("liquidations", format="csv", ...)` with `pandas.read_csv(io.StringIO(text))` skips the JSON step.

## Command line

```bash
python -m blockmetric status                               # API status, no key, not counted
python -m blockmetric whoami                               # key or keyless access, plan, limits, usage today
python -m blockmetric liquidations --coin BTC --limit 5
python -m blockmetric history BTC --venue bybit --limit 24 --format csv > btc-bybit.csv
python -m blockmetric call screener limit=5 sort=funding   # any operation by its SDK name
```

Commands: `status`, `whoami`, `liquidations`, `summary`, `markets`, `funding`, `long-short`, `candles`, `history`,
`coins` and `call <operation> key=value ...`. `--format csv|ndjson` prints the rows of a row list, `--fields a,b` keeps
those fields, `--meta` prints the whole envelope. Works without a key; `BLOCKMETRIC_API_KEY` or `--key` uses yours.
`--format csv|ndjson` (and `client.text(...)`) need a plan that downloads files on the website (Pro, Desk,
Business): keyless access and free keys get 403 `plan_required` (param `format`) and keep JSON.

## Dataset licence files

```python
from blockmetric.datasets import download_licence

summary = download_licence("DS-XXXXXXXX", format="parquet")   # token from BLOCKMETRIC_DATASET_TOKEN
print(summary)   # {'files': 812, 'downloaded': 3, 'skipped': 809, 'bytes': 1234567, 'dir': 'blockmetric-DS-XXXXXXXX'}
```

`download_licence(reference, token=, dest=, format=, datasets=, on_file=)` fetches every file of a dataset licence (the
archive files on /account/datasets) into `dest` (default `blockmetric-<reference>`): `format` is `csv`, `ndjson`,
`parquet` or `all`, `datasets=["liquidations", ...]` keeps some datasets only. Files already there with the listed size
and SHA-256 are skipped, a cut download resumes with an HTTP Range request, and every written file is checked against
its SHA-256 (a mismatch raises `ValueError`). Run it again to fetch new days. Day files keep the paths of the server:
`<dir>/YYYY/MM/DD/<dataset>.<format>` and `<dir>/history/YYYY/MM/DD/...` for the reconstructed history.
`licence_files(reference, format=)` returns the file list (path, url, dataset, day, bytes, sha256). The download token is
created next to the licence on /account/datasets (shown once); it is not an API key.

## Pagination

```python
from datetime import datetime, timedelta, timezone

start = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
for liq in client.paginate("liquidations", from_=start, coin="BTC", limit=1000):
    print(liq["ts"], liq["venue"], liq["side"], liq["usd"])
```

`paginate` follows `meta.nextCursor` until the last page (every operation marked "paginated" above); `max_pages=`
stops earlier. `pages()` yields the full envelope of each page instead of the items.

## New items as they arrive (any key)

```python
import threading

stop = threading.Event()  # stop.set() from another thread ends the loop
for liq in client.follow("liquidations", coin="BTC", limit=200, interval=15, stop_event=stop):
    if (liq["usd"] or 0) >= 100_000:
        print("big liquidation", liq["side"], liq["usd"], liq["price"])
```

`follow` polls a feed (`liquidations`, `whale_feed`, `radar_events`, `tape`, `movements`), reads back until the newest
item it has already seen and yields every new item once, oldest first. Retryable errors go to `on_error` and the loop
continues. Mind your per-minute limit when choosing `interval`. Without a key it runs at the slower keyless pace (see
[Get a free key for more](#get-a-free-key-for-more)).

## Live prices

```python
for p in client.prices(coin="BTC,ETH,xyz:TSLA")["data"]:  # every key and keyless
    print(p["coin"], p["price"], p["ts"], p["ageSec"], "stale" if p["stale"] else "")

for state in client.live_prices(coin=["BTC", "ETH"], max_duration=600):  # Business: pushed every second
    btc = state.prices.get("BTC")
    print(state.feed, btc["price"] if btc else None, "changed:", state.changed, "removed:", state.removed)
```

`prices()` returns the price of the latest trade of every Hyperliquid perpetual market (main dex and builder-deployed
markets such as `xyz:TSLA`) with the trade time, largest open interest first. `live_prices()` reads the stream's
`channel="prices"` and yields a `LivePrices` after every frame: `prices` is the whole current state (coin to row; a
snapshot replaces it, an update merges the markets that traded and deletes the ones in `removed`), `feed` is `"live"`
or `"stale"` (the server's live hand-over was not refreshed for 20 seconds), `snapshot` says the state was replaced (on
connect and after every reconnect). Every yield carries its own copy of the state.

## Live stream (Desk, Business)

Desk opens the `events` and `liquidations` channels over one connection, Business every channel over two. Another
channel answers 403 `plan_required` (param `channel`), one connection too many 429 `stream_limit`.

```python
for event in client.stream(kinds=["big_liquidation", "liq_cascade"], min_severity=2, max_duration=3600):
    print(event["type"], event["data"]["severity"], event["data"]["title"])

for trade in client.stream(channel="tape", coin="BTC", side="buy", min_usd=1_000_000):
    t = trade["data"]
    print(trade["id"], t["venue"], t["side"], t["px"], t["usd"], "whale" if t["whale"] else "")
```

| `channel` | Items | Filters | Resume |
|---|---|---|---|
| `events` (default) | radar events, the webhook envelope `{"id": "evt_…", "type", "created", "data"}` | `kinds`, `min_severity`, `coin` | 15 minutes, at most 500 |
| `liquidations` | every single liquidation, `"liq_<id>"` | `venue`, `coin`, `min_usd` | the newest 500 |
| `tape` | every large taker print (the row of `tape()` plus `ageSec`), `"tape_<id>"` | `venue`, `coin`, `min_usd`, `side` | the newest 500 |
| `markets` | `markets.snapshot`, then `markets.update` (changed and removed markets) | `venue`, `coin` | a new snapshot |
| `prices` | `prices.snapshot`, then `prices.update` every second (see `live_prices()`) | `coin` | a new snapshot |
| `bbo` | `bbo.snapshot`, then `bbo.update` every second: the best bid and offer with size of every market and venue (the quotes of `orderbook()["data"]["bbo"]`) | `coin`, `venue` | a new snapshot |

The client reconnects on its own (honouring the server's `retry:`, also after `idle_timeout` seconds without the 15 s
heartbeat) and resumes with `Last-Event-ID`; `last_event_id=` starts after an id you stored (`"evt_…"`, `"liq_…"`,
`"tape_…"` or the number). `markets`, `prices` and `bbo` are a state, not a list: every connection starts with a snapshot.
When more was missed than the server replays, `on_gap` receives the gap frame: backfill with `radar_events()`,
`liquidations(after=<id>)` or `tape(after=<id>)`. The stream stops on `break`, after `max_duration` seconds or when
`stop_event` (a `threading.Event`) is set (also from another thread); the open connection is closed right away.
`on_ready` and `on_reconnect` are optional callbacks. Without a stream plan, `follow()` gives the same data by polling.

## Async client

```python
import asyncio

from blockmetric import AsyncBlockmetric


async def main():
    async with AsyncBlockmetric() as bm:
        summary, heatmap = await asyncio.gather(bm.liquidation_summary(hours=24), bm.heatmap("BTC", tf="15m", cells="sides"))
        print(summary["data"]["totalUsd"], len(heatmap["data"]["times"]))
        async for liq in bm.paginate("liquidations", coin="BTC", limit=500, max_pages=2):
            print(liq["usd"])


asyncio.run(main())
```

`AsyncBlockmetric` takes the same arguments and has every method of `Blockmetric` with the same keywords: endpoints,
`call()`, `text()` and `request()` are coroutines; `pages()`, `paginate()`, `follow()`, `stream()` and `live_prices()`
are async iterators. Honest note: it runs the blocking client in threads (`asyncio.to_thread`, each iterator on a
thread of its own), with no dependency. That suits bots and dashboards with tens of calls in flight; for thousands of
parallel requests use an async HTTP client of your own against the same API. Leaving an `async for`, cancelling its
task or `aclose()` stops a stream at once and leaves no thread behind. Hooks and callbacks (`on_retry`, `on_error`, ...)
run in the worker threads.

## Webhooks (Desk, Business)

Verify the raw body exactly as received, never re-serialised JSON:

```python
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

from blockmetric import construct_event, BlockmetricError

SECRET = os.environ["BLOCKMETRIC_WEBHOOK_SECRET"]  # whsec_..., shown once when you create the endpoint


class Hook(BaseHTTPRequestHandler):
    def do_POST(self):
        raw = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        try:
            event = construct_event(raw, self.headers.get("Blockmetric-Signature"), SECRET)
        except BlockmetricError:
            self.send_response(400)
            self.end_headers()
            return
        self.send_response(204)  # answer within 10 s, then work
        self.end_headers()
        print(event["id"], event["type"], event["data"]["title"])  # deduplicate on event["id"] (retries reuse it)


HTTPServer(("", 8080), Hook).serve_forever()
```

`verify_webhook(body, header, secret, tolerance=300)` returns a bool instead (constant-time comparison, any `v1`
matches: during a secret rotation the old secret keeps working for 24 h). `sign_webhook(body, secret)` produces a
header for your own tests.

## Errors and retries

Every failure raises `blockmetric.BlockmetricError` with `code` (see the error catalogue at `doc_url`), `status`,
`param` (the parameter it is about, when the API names one), `request_id` (quote it to support), `retry_after`,
`retryable` and `message`. Since 0.7.0 it is raised as the subclass that fits; `code` stays the exact reason:

| Class | Codes | Status |
|---|---|---|
| `InvalidParamError` | `invalid_param` | 400 |
| `AuthenticationError` | `unauthorized` | 401 |
| `PermissionDeniedError` | `scope_required`, `ip_not_allowed`, `origin_not_allowed`, `source_restricted`, `linked_account`, `https_required` | 403 |
| `PlanRequiredError` (a `PermissionDeniedError`) | `plan_required` | 403 |
| `NotFoundError` | `not_found` | 404 |
| `RateLimitError` | `rate_limited`, `daily_limit_exceeded`, `stream_limit` | 429 |
| `ServerError` | `internal_error`, `service_busy` | 5xx |
| `NetworkError` | `timeout`, `network_error` | 0 (no response) |

```python
from blockmetric import Blockmetric, PermissionDeniedError, PlanRequiredError, RateLimitError

try:
    Blockmetric().heatmap("SOL", tf="15m", cells="sides")
except PlanRequiredError as e:
    print("needs a higher plan:", e.message)
except PermissionDeniedError as e:  # e.code says why, e.g. source_restricted
    print(e.code, e.message)
except RateLimitError as e:
    print("limit reached, retry in", e.retry_after, "s")
```

`429`, `5xx`, timeouts and network errors are retried (`max_retries=3`, at most 10) with exponential backoff and jitter
(0.5 s to 8 s), honouring `Retry-After` (seconds or an HTTP date, on 429 and 503) up to `max_retry_delay=60` seconds; a
longer wait (the daily limit) raises immediately. A 429 without `Retry-After` waits for the reset the rate-limit headers
name. All retries of one call wait at most `max_retry_total=120` seconds together. A 4xx other than 429 is never
retried. `etag_cache=True` keeps the last body per URL and revalidates with `If-None-Match` (a `304` still counts
against the limit but transfers no body). `user_agent="my-app/1.0"` names your app in front of the SDK's User-Agent,
`on_retry` and `on_warning` (every `meta.warnings` entry) are hooks for logging.

## Connections

Each thread keeps one open connection per host (HTTP keep-alive) and reuses it for every call, so a call after the
first skips the TCP and TLS handshake. When the server has closed an idle connection, the request is sent once more on
a new one before any byte of an answer arrived; nothing else changes the retry rules above. Redirects are never
followed (the key never reaches another host). Behind a proxy (`HTTPS_PROXY`, `HTTP_PROXY`, `NO_PROXY` or the system
settings) https goes through a CONNECT tunnel on the kept connection; plain http through a proxy uses one connection
per call. `client.close()` or `with Blockmetric() as client:` closes the connections (the client stays usable); the live
stream has a connection of its own.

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

The first row is the API's keyless access (header `X-Blockmetric-Access: public`): this client and the MCP server
`blockmetric-mcp` use it when no key is set. A free key works with every method except `stream()` (Desk: events and liquidations, Business: every channel); `cluster_observations()` reads the newest 200 observations on every key and keyless, older ones with Desk or Business; history
and some parameters depend on the plan.

## Versioning

The package follows semantic versioning (`blockmetric.__version__`) and is generated against one API contract
(`blockmetric.API_VERSION`, sent in the User-Agent). Within `/api/v1` the API only adds fields and parameters, so an
older SDK keeps working; `last_response.api_version` shows the contract that answered. Deprecated parameters and
methods keep working until v2 and emit a `DeprecationWarning`. Changes: `sdk/CHANGELOG.md` in
the source tree and https://blockmetric.io/developers/changelog.

## Licence

The package is licensed under the [Apache License 2.0](LICENSE) (see also [`NOTICE`](NOTICE)). The licence covers the
code, not the name: "Blockmetric" and the logo are not licensed, so forks must be renamed; "works with Blockmetric" is
fine ([`TRADEMARKS.md`](TRADEMARKS.md)). Data you receive from the API is governed by the API terms
(`/terms#api-license` on the site; `meta.license` in every response); market data of third-party exchanges stays subject
to that exchange's terms (`/terms#third-party-data`). The examples in `examples/` and the code snippets in the API docs
are MIT-0 (copy them into your own code without attribution). No warranty for the data.

## Development

```bash
python -m unittest discover -s packages/python/tests -v   # local fake API, no network
```

`blockmetric/types.py`, `blockmetric/_config.py` and the endpoint and plan tables of this README are generated from the
API's OpenAPI document (`sdk/openapi.json`): do not edit them by hand. A release build has the production base URL in
`blockmetric/_config.py`. Examples: `examples/`.
