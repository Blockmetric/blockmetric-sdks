#!/bin/sh
# The requests behind the study. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. Hourly long and short liquidations of one coin over 30 days (data.series), plus totals per venue.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/liquidations/summary?coin=BTC&hours=720"

# 2. Hourly candles of the same window.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/candles/BTC?tf=1h&from=2026-10-01T00:00:00Z&limit=5000"

# 3. Single liquidations for your own table: page back with meta.nextCursor until it is null.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/liquidations?coin=BTC&sinceMinutes=1440&limit=1000"
