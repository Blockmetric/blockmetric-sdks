# Heatmap clusters and CSV with the SDK (Node and Python)

`heatmap.mjs` (Node 18+) and `heatmap.py` (Python 3.9+) fetch the liquidation heatmap of a coin with the official
`blockmetric` SDK and print the largest clusters above the mark (short liquidations) and below it (long
liquidations). With `--csv` they write the whole grid as long-form CSV (`time,price,long_usd,short_usd,mark`) for your
own charts or a backtest. Needs `blockmetric` 0.7.0 or later.

```bash
npm install                      # Node: installs blockmetric from npm
pip install -r requirements.txt  # Python: installs blockmetric from PyPI

node heatmap.mjs BTC --tf 15m --hours 24 --top 5          # or: python heatmap.py BTC --tf 15m --hours 24 --top 5
node heatmap.mjs ETH --tf 1h --hours 168 --csv eth-heatmap.csv
node heatmap.mjs BTC --tf 1h --hours 336 --to 2026-10-14T00:00:00Z   # an earlier window
```

| Option | Default | |
|---|---|---|
| `--tf` | `15m` | column interval: 1m, 5m, 15m, 1h, 4h, 12h, 1d (as your plan allows) |
| `--hours` | `24` | window; more than the interval's column cap answers `invalid_param` |
| `--to` | now | end of the window (ISO 8601) |
| `--top` | `5` | clusters per side |
| `--csv` | - | write the grid to this file |

Works without a key (keyless access: the last 24 hours); `BLOCKMETRIC_API_KEY` raises the limits and the history (free
key 90 days on every coin, Pro 1 year, Desk and Business everything stored). Gap columns (no snapshot stored) are skipped in the CSV.
