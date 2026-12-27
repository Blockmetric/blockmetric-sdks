# Blockmetric API examples

Runnable programs against the Blockmetric API, one folder per recipe on [blockmetric.io/developers/recipes](https://blockmetric.io/developers/recipes). None of them contains a
key or secret; everything comes from environment variables.

Each recipe folder holds `requests.sh` (cURL), a Node 18+ program (`.mjs`, plain `fetch`) and a Python 3.9+ program
(standard library only): nothing to install. Where it helps, `sdk/` holds the same build with the official SDKs
(`npm install blockmetric`, `pip install blockmetric`). The RPC recipe (`recipes/multichain-dapp-backend`) uses ethers,
viem or web3.py.

| Recipe | What it does | With the SDK |
|---|---|---|
| [liquidation-alert-bot](recipes/liquidation-alert-bot/) | Big liquidations to Telegram, polling forward with `?after=` | [sdk/](recipes/liquidation-alert-bot/sdk/): stream, webhooks or polling, heatmap cluster warnings, Telegram (Node, Python) |
| [webhook-cascade-alerts](recipes/webhook-cascade-alerts/) | Signed webhook receiver (signature check, dedupe) plus heatmap cluster warnings | [sdk/](recipes/webhook-cascade-alerts/sdk/): receiver with the SDK's signature check (Node, Python) |
| [funding-spread-scanner](recipes/funding-spread-scanner/) | Widest funding spreads between venues, current and predicted | |
| [whale-tracker](recipes/whale-tracker/) | Position changes of large tracked wallets | |
| [wallet-risk-monitor](recipes/wallet-risk-monitor/) | Warns when a position nears its liquidation price | |
| [heatmap-backtest](recipes/heatmap-backtest/) | Hit rates of liquidation clusters from the heatmap history and candles | [sdk/](recipes/heatmap-backtest/sdk/): largest clusters and the grid as CSV (Node, Python) |
| [python-research-notebook](recipes/python-research-notebook/) | Forward returns after liquidation flushes, notebook cells | [sdk/](recipes/python-research-notebook/sdk/): the study as functions, CSV export of liquidations (Python) |
| [market-data-in-your-app](recipes/market-data-in-your-app/) | Cached backend that serves market data with the credit line | |
| [multichain-dapp-backend](recipes/multichain-dapp-backend/) | Balances, blocks and logs on eight chains with Blockmetric RPC | |
| [ai-agent-mcp](recipes/ai-agent-mcp/) | Tool definitions for an LLM agent | |

## Setup

No key is needed for a first run: without `BLOCKMETRIC_API_KEY` the programs use keyless access, a trial of 25 requests
a day per IP address (10 a minute, the last 24 hours of history); after it the API answers 401 `key_required`. Programs
that poll need a free key (https://blockmetric.io/account/api), which also raises the limits and the history; streams and webhooks need Desk or Business. The recipe programs read the API address from
`BLOCKMETRIC_BASE_URL`:

```bash
export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
export BLOCKMETRIC_API_KEY=bm_live_...   # optional
```

The SDKs default to that address. The RPC recipe reads `BLOCKMETRIC_RPC_URL` and `BLOCKMETRIC_RPC_TOKEN`.

The `sdk/` folders need `blockmetric` 0.9.0 or later: `npm install` (package.json) or `pip install -r
requirements.txt` inside the folder. The version on npm and PyPI today is 0.9.0.

The live stream and webhooks are part of Desk and Business (Desk streams events and liquidations, Business every channel). With any other key, or without one, the bots fall
back to polling, so they work with the free key too. Which exchanges appear in the data depends on the API's data
licence (`meta.sources`); show the credit from `meta.attribution` when you display the data to others.

Licence: every example in this folder is MIT-0 ([`LICENSE`](LICENSE)): copy, change and use it in your own code, also
commercially, without attribution. The SDKs they use are Apache-2.0; the data from the API stays under the API terms
(https://blockmetric.io/terms#api-license).
