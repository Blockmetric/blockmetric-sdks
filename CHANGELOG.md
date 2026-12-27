# Changelog

The TypeScript SDK, the Python SDK and the MCP server share one version number and follow
[semantic versioning](https://semver.org).

## 0.9.0 (2026-12-27)

Nothing changes for code written against 0.8.1.

### Added

- Trader history per day: `traderHistory()` / `trader_history()`.
- Stop and take-profit map of a coin every 15 minutes: `whaleStopsHistory()` / `whale_stops_history()`.
- The life of every large whale order: `whaleOrderHistory()` / `whale_order_history()`.
- Hyperliquid spot pairs every 5 minutes: `spotPairHistory()` / `spot_pair_history()`.
- Market context second by second around large events: `contextWindows()` / `context_windows()`.
- `openInterestOneSideUsd`, which counts every contract once and can be compared across exchanges.
- `data.gaps` in the order book history: periods without data are named and never filled in.
- `receivedAt` and `origin` on every liquidation.
- 16 new MCP tools, 54 in total.

### Changed

- `flow()` returns everything stored with a Desk, API Dev or Business key.
- The MCP server waits for `Retry-After` before it repeats a request.
- Python dataset downloads resume where they stopped.

### Deprecated

- The MCP tool `query_api` is no longer listed. It still answers in this version.

## 0.8.1 (2026-12-09)

### Added

- Hyperliquid trades, price gaps between exchanges, liquidations by price, basis and insurance funds.
- Asynchronous Python client.
- Dataset downloads in Python with a check of every file.

Changes to the API itself are in the [API changelog](https://blockmetric.io/developers/changelog).
