# Liquidation alert bot with the SDK (Node and Python)

The same bot in `bot.mjs` (Node 18+) and `bot.py` (Python 3.9+) with the official `blockmetric` SDK: big liquidations
and liquidation cascades as they happen, plus one warning per cluster when the price comes close to a large liquidation
cluster of the heatmap. Alerts go to the console, a Telegram chat and any JSON webhook (a Slack incoming webhook, for
example). Needs `blockmetric` 0.7.0 or later.

How events arrive depends on your plan. The same bot covers all three:

| `BOT_MODE` | Plan | How |
|---|---|---|
| `stream` | Desk, Business | live stream `GET /stream`, reconnects with `Last-Event-ID` |
| `webhook` | Desk, Business | signed webhooks pushed to this process; verifies `Blockmetric-Signature` |
| `poll` | every key, also without one | `follow('liquidations')`: new liquidations of at least `BOT_MIN_USD` |
| `auto` (default) | | `stream`, falling back to `poll` without Desk or Business |

## Run

```bash
npm install                      # Node: installs blockmetric from npm
pip install -r requirements.txt  # Python: installs blockmetric from PyPI

export BLOCKMETRIC_API_KEY=bm_live_...   # needed for polling: keyless access is a trial of 25 requests a day
node bot.mjs                             # or: python bot.py

# Telegram: create a bot with @BotFather, add it to your chat
TELEGRAM_BOT_TOKEN=123456:ABC... TELEGRAM_CHAT_ID=-1001234567890 node bot.mjs

# webhooks (Desk / Business): add an endpoint on /account/webhooks pointing at https://<your host>/hook
BOT_MODE=webhook BLOCKMETRIC_WEBHOOK_SECRET=whsec_... PORT=3000 node bot.mjs
# local test without a public URL: npx blockmetric listen --forward-to http://localhost:3000/hook
```

| Variable | Default | |
|---|---|---|
| `BOT_COINS` | `BTC,ETH` | coins to watch (events and heatmap clusters) |
| `BOT_KINDS` | `big_liquidation,liq_cascade,whale_liquidated` | radar event kinds (stream, webhook) |
| `BOT_MIN_SEVERITY` | `2` | 1 info to 4 critical (stream, webhook) |
| `BOT_MIN_USD` | `250000` | smallest single liquidation to alert on (poll) |
| `BOT_CLUSTER_MIN_USD` | `5000000` | smallest heatmap cluster to warn about |
| `BOT_CLUSTER_DISTANCE` | `0.01` | warn when the mark is within this fraction of a cluster (0.01 = 1 %) |
| `BOT_CLUSTER_MINUTES` | `5` | how often to check the heatmap; `0` turns the cluster check off |
| `POLL_SECONDS` | `15` | polling interval (mind your per-minute limit) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | - | post every alert to this chat (at most one message a second, Telegram's 429 honoured) |
| `ALERT_WEBHOOK_URL` | - | POSTs `{"text": ..., "content": ...}` for every alert |
| `PORT`, `HOOK_PATH` | `3000`, `/hook` | the webhook receiver (`BOT_MODE=webhook`) |
| `BOT_EXIT_AFTER` | `0` | stop after this many alerts (demos, tests); `0` = run until Ctrl+C |

Each alert is sent once (webhook deliveries are at-least-once and deduplicated on the event id). A cluster comes from
the newest 15-minute heatmap column. Telegram messages end with the credit line; keep it when you show the data to
others (showing the data to others needs Business, which carries the display rights).

`bot.mjs` exports `run`, `config`, `nearClusters`, `sendTelegram` and the formatters; `bot.py` has `Bot`, `config`,
`near_clusters` and `send_telegram`, so you can reuse them in your own code.
