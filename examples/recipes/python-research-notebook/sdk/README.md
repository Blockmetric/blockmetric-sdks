# Research and CSV export with the Python SDK

Two scripts with the official `blockmetric` SDK (Python 3.9+, standard library otherwise). `research.py` is the study of
this recipe as importable functions: it joins the hourly liquidation series of a coin (`GET /liquidations/summary`)
with its 1h candles, computes forward returns after 1, 4 and 24 hours and compares flush hours with all hours.
`export_liquidations.py` writes every liquidation of the last N hours to CSV, following the cursor pages. Needs
`blockmetric` 0.7.0 or later.

```bash
pip install -r requirements.txt
export BLOCKMETRIC_API_KEY=bm_live_...   # optional: keyless access reads the last 24 hours

python research.py --coin BTC --days 30 --percentile 95
python research.py --coin ETH --days 14 --csv eth-liq-research.csv

python export_liquidations.py --hours 24 --out liquidations.csv
python export_liquidations.py --hours 6 --coin BTC --venue hyperliquid     # to stdout
```

`research.py` prints one row per group (all hours, long flush hours, short flush hours) with the mean forward return
and the share of hours that went up. The functions (`fetch`, `forward_returns`, `study`, `render`, `write_csv`) are
importable, so the same code can feed a notebook or a dashboard. Descriptive statistics over a short sample, not a
trading signal.

`export_liquidations.py` writes `ts, venue, coin, side, price, qty, usd`, newest first, times ISO 8601 UTC, `usd` the
notional in USD, `side` the side of the liquidated position. Each page is one request (up to 1,000 rows); the SDK waits
and retries on `429`.

The window is capped by your plan's history (free key: 90 days; keyless access: 24 hours). Exchange totals are what
the venues report and undercount; `meta.sources` names the venues included.
