#!/bin/sh
# The three requests behind the alert bot. Set BLOCKMETRIC_API_KEY and BLOCKMETRIC_BASE_URL first.
AUTH="Authorization: Bearer $BLOCKMETRIC_API_KEY"

# 1. Your limits (free, never rate-limited): pick a poll interval that fits limits.perDay.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/me"

# 2. Big liquidations since a point in time, oldest first. Remember meta.nextAfter.
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/liquidations?minUsd=250000&from=2026-10-28T08:00:00Z&after=0&limit=200"

# 3. The next poll: only liquidations after the last id you saw (meta.nextAfter of the previous answer).
curl -s -H "$AUTH" "$BLOCKMETRIC_BASE_URL/liquidations?minUsd=250000&from=2026-10-28T08:00:00Z&after=304070&limit=200"

# Send one line to Telegram (bot token from @BotFather, chat id of your chat or channel).
curl -s "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/sendMessage" \
  -d chat_id="$TELEGRAM_CHAT_ID" --data-urlencode text="BTC short liquidated: \$566.0K at 81,800.2 on Hyperliquid"
