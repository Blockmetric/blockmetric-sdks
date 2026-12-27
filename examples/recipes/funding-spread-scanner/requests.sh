#!/bin/sh
# The requests behind the funding scanner. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. Spreads between the highest and the lowest funding per coin, widest first (current rates).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/funding/spreads?basis=current&minOiUsd=1000000&limit=20"

# 2. The same on the predicted next rates (useful a few minutes before a funding time).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/funding/spreads?basis=predicted&limit=20"

# 3. Funding of every venue side by side for one coin (Hyperliquid, Lighter and the venues the licence allows).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/funding?coin=ETH"

# 4. Lighter markets on their own: mark, funding, open interest.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/markets?venue=lighter"
