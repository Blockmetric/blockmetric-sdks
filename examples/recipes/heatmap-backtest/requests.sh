#!/bin/sh
# The requests behind the backtest. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. The heatmap over time: 14 days of hourly columns (times, prices, longCells, shortCells, mark per column).
#    cells=sides leaves out the summed grid (cells), about half the payload.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/heatmap/BTC?tf=1h&hours=336&cells=sides"

# 2. An earlier window: page back in time with to (tf is required for to).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/heatmap/BTC?tf=1h&hours=336&cells=sides&to=2026-10-14T00:00:00Z"

# 3. Hourly candles of the same window, to see whether the price reached a cluster.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/candles/BTC?tf=1h&from=2026-10-14T00:00:00Z&limit=5000"
