#!/bin/sh
# The requests behind the market backend. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. Market state of one venue, largest open interest first. meta.attribution is the credit line to show.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/markets?venue=hyperliquid"

# 2. Liquidation totals of the last 24 hours (every venue we collect, as our own aggregate).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/liquidations/summary?hours=24"

# 3. Revalidate instead of downloading again: note the ETag, send it back, get 304 while nothing changed.
curl -si -H "$AUTH" "$BLOCKMETRIC_BASE_URL/markets?venue=hyperliquid" | grep -i '^etag'
curl -si -H "$AUTH" -H 'If-None-Match: "<etag from above>"' "$BLOCKMETRIC_BASE_URL/markets?venue=hyperliquid" | head -1

# 4. Which licence your key has: meta.license.id is "display" with Business.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/me"
