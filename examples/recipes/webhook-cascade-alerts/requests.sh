#!/bin/sh
# Cascades, clusters and a signed test delivery. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. The latest liquidation cascades and big liquidations (the same events the webhooks push).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/radar/events?kinds=liq_cascade,big_liquidation&minSeverity=2&limit=20"

# 2. The largest liquidation clusters above and below the mark right now (newest heatmap column).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/heatmap/BTC?tf=15m&hours=1&clusters=5"

# 3. Test your receiver locally with a delivery signed exactly like ours (needs openssl).
BODY='{"id":"evt_test_1","type":"test","created":1793180000,"data":{"severity":1,"coin":null,"title":"Test event"}}'
T=$(date +%s)
SIG=$(printf '%s.%s' "$T" "$BODY" | openssl dgst -sha256 -hmac "$BLOCKMETRIC_WEBHOOK_SECRET" | sed 's/^.* //')
curl -s -i -X POST "http://localhost:3000/hooks/blockmetric" \
  -H "Content-Type: application/json" -H "Blockmetric-Signature: t=$T,v1=$SIG" --data "$BODY"
