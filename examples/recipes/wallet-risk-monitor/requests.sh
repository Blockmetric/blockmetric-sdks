#!/bin/sh
# The requests behind the risk monitor. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. One wallet: open positions with mark, liquidation price (liqPx) and the signed distance (liqDistance).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/wallets/0xbc1bc64be47052fbab69d12fe5da1c3327788d1b"

# 2. The tracked wallets whose positions are closest to liquidation right now (positions of at least $100K).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/whales?sort=near_liq&limit=20"

# 3. The largest positions of one coin with their distance to liquidation.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/positions/top?coin=ETH&limit=20"
