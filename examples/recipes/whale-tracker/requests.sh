#!/bin/sh
# The requests behind the whale tracker. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. Who are the whales? The largest tracked wallets by open notional, with public labels where a source names them.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/whales?sort=size&limit=20"

# 2. Their position changes of at least $1M since a point in time, newest first (page with meta.nextCursor).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/whales/feed?minUsd=1000000&from=2026-10-28T09:00:00Z&limit=200"

# 3. The largest open positions right now, with leverage and the distance to their liquidation price.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/positions/top?coin=BTC&limit=10"

# 4. One wallet in full: account value, every open position and its latest changes.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/wallets/0xbc1bc64be47052fbab69d12fe5da1c3327788d1b"
