"""Funding spread scanner: where do two venues pay very different funding for the same coin?

Python 3.9+, standard library only. Reads the cross-venue spreads (GET /funding/spreads, current and predicted) and the
funding board per venue (GET /funding, Hyperliquid next to Lighter) and prints the widest spreads.

    export BLOCKMETRIC_API_KEY=bm_live_...            # optional: without a key the scanner uses keyless public access
    export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
    python scanner.py

Options: MIN_SPREAD_APR (0.10 = 10 % a year), MIN_OI_USD (1000000), TOP (10), EVERY_MINUTES (0 = run once).
A spread between two venues' rates is not an executable return: fees, price moves and different funding times count.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")
MIN_SPREAD_APR = float(os.environ.get("MIN_SPREAD_APR", "0.1"))
MIN_OI_USD = float(os.environ.get("MIN_OI_USD", "1000000"))
TOP = int(os.environ.get("TOP", "10"))
EVERY_MINUTES = float(os.environ.get("EVERY_MINUTES", "0"))
NAME = {"hyperliquid": "Hyperliquid", "lighter": "Lighter", "binance": "Binance", "bybit": "Bybit", "gate": "Gate", "htx": "HTX", "kucoin": "KuCoin", "aster": "Aster", "bitget": "Bitget"}


def api(path, **params):
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v not in (None, "")})
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    try:
        with urllib.request.urlopen(urllib.request.Request(f"{BASE}{path}?{query}", headers=headers), timeout=30) as res:
            return json.load(res)
    except urllib.error.HTTPError as e:
        err = json.load(e).get("error", {})
        raise SystemExit(f"{e.code} {err.get('code')}: {err.get('message')}")


def pct(x):
    return "rate withheld" if x is None else f"{x * 100:.1f} %"


def usd(n):
    return "-" if n is None else f"${n / 1e9:.2f}B" if n >= 1e9 else f"${n / 1e6:.1f}M"


def board_spreads(rows):
    """Spreads computed from the funding board: every coin with at least two venues that have a rate."""
    out = []
    for r in rows:
        legs = sorted(((v, c) for v, c in r["byVenue"].items() if c and isinstance(c.get("fundingApr"), (int, float))), key=lambda x: -x[1]["fundingApr"])
        if len(legs) < 2:
            continue
        (hv, hc), (lv, lc) = legs[0], legs[-1]
        out.append({"coin": r["coin"], "high": hv, "high_apr": hc["fundingApr"], "low": lv, "low_apr": lc["fundingApr"], "spread": hc["fundingApr"] - lc["fundingApr"], "min_oi": min(hc.get("openInterestUsd") or 0, lc.get("openInterestUsd") or 0)})
    return sorted(out, key=lambda s: -s["spread"])


def scan():
    current = api("/funding/spreads", basis="current", limit=100)
    predicted = api("/funding/spreads", basis="predicted", limit=100)
    board = api("/funding", limit=500)

    def big(s):
        return s["spreadApr"] >= MIN_SPREAD_APR and (s["minOpenInterestUsd"] is None or s["minOpenInterestUsd"] >= MIN_OI_USD)

    print(f"Widest funding spreads now (at least {pct(MIN_SPREAD_APR)} a year, thinner leg at least {usd(MIN_OI_USD)} open interest)")
    for s in [s for s in current["data"] if big(s)][:TOP]:
        hi, lo = s["high"], s["low"]
        print(f"  {s['coin']:<10} {pct(s['spreadApr']):>9} a year  ({s['spreadDaily'] * 100:.3f} % a day)  short on {NAME.get(hi['venue'], hi['venue'])} ({pct(hi['fundingApr'])}), long on {NAME.get(lo['venue'], lo['venue'])} ({pct(lo['fundingApr'])}), OI {usd(s['minOpenInterestUsd'])}")

    print("\nNext funding (predicted): the same view on the rates venues expect to charge next")
    for s in [s for s in predicted["data"] if big(s)][:TOP]:
        print(f"  {s['coin']:<10} {pct(s['spreadApr']):>9} a year  {NAME.get(s['high']['venue'], s['high']['venue'])} over {NAME.get(s['low']['venue'], s['low']['venue'])}")

    dex = [s for s in board_spreads(board["data"]) if s["spread"] >= MIN_SPREAD_APR and s["min_oi"] >= MIN_OI_USD]
    print(f"\nDEX pairs from the funding board ({', '.join(NAME.get(v, v) for v in board['meta']['sources'])})")
    if not dex:
        print("  no coin with two venue rates above the thresholds right now")
    for s in dex[:TOP]:
        print(f"  {s['coin']:<10} {pct(s['spread']):>9} a year  short on {NAME.get(s['high'], s['high'])} ({pct(s['high_apr'])}), long on {NAME.get(s['low'], s['low'])} ({pct(s['low_apr'])}), OI {usd(s['min_oi'])}")

    restricted = current["meta"].get("restricted") or []
    if restricted:
        print(f"\nRates of {' and '.join(NAME.get(v, v) for v in restricted)} are withheld: their legs show the venue, not the rate.")
    print(f"{current['meta']['attribution']['text']} · {current['meta']['updatedAt']}")


if __name__ == "__main__":
    while True:
        scan()
        if not EVERY_MINUTES:
            break
        time.sleep(EVERY_MINUTES * 60)
        print()
