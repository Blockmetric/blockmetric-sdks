"""Wallet liquidation-risk monitor: watches the open positions of Hyperliquid wallets and warns when the mark comes
within a set distance of a position's liquidation price. Python 3.9+, standard library only. One GET /wallets/{address}
per wallet and poll (each answer has the positions with liqPx and the signed distance liqDistance).

    export BLOCKMETRIC_API_KEY=bm_live_...            # optional: without a key it uses keyless public access
    export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
    export WALLETS=0xabc...,0xdef...                   # the wallets to watch
    python risk_monitor.py

Options: WARN_AT (0.10 = warn within 10 %), DANGER_AT (0.03), POLL_SECONDS (60), ONCE=1 (one check, then exit).
Distance = (liquidation price - mark) / mark, so -0.08 means the price may fall 8 % before a long is liquidated.
"""
import json
import os
import time
import urllib.error
import urllib.request

BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")
WALLETS = [a.strip() for a in os.environ.get("WALLETS", "").split(",") if a.strip()]
WARN_AT = float(os.environ.get("WARN_AT", "0.1"))
DANGER_AT = float(os.environ.get("DANGER_AT", "0.03"))
POLL_SECONDS = int(os.environ.get("POLL_SECONDS", "60"))
ONCE = os.environ.get("ONCE") == "1"


def api(path):
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    req = urllib.request.Request(f"{BASE}{path}", headers=headers)
    for attempt in range(1, 6):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return 200, json.load(res)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 5:
                time.sleep(float(e.headers.get("Retry-After") or 5))
                continue
            return e.code, json.load(e)


def usd(n):
    return f"${n / 1e6:.2f}M" if n >= 1e6 else f"${n / 1e3:.1f}K"


def px(p):
    return f"{p:,.0f}" if p >= 1000 else f"{p:,.2f}" if p >= 1 else f"{p:.6f}"


def level(p):
    """ok | warn | danger for one position (no liquidation price, e.g. fully collateralised: ok)."""
    d = p.get("liqDistance")
    if not isinstance(d, (int, float)):
        return "ok"
    return "danger" if abs(d) <= DANGER_AT else "warn" if abs(d) <= WARN_AT else "ok"


last_level = {}  # (wallet, coin) -> level, so each change alerts once


def check():
    for address in WALLETS:
        status, body = api(f"/wallets/{address}")
        short = f"{address[:6]}...{address[-4:]}"
        if status == 404:
            print(f"{short}: not tracked by the API (404). For a wallet of your own, Guard on the site (Alerts > Guard) watches it live.", flush=True)
            continue
        if status != 200:
            raise SystemExit(f"{status} {body['error']['code']}: {body['error']['message']}")
        positions = body["data"]["positions"]
        if not positions:
            print(f"{short}: no open positions", flush=True)
        for p in positions:
            key = (address, p["coin"])
            now = level(p)
            dist = f"{p['liqDistance'] * 100:.1f} %" if isinstance(p.get("liqDistance"), (int, float)) else "no liquidation price"
            text = f"{short} {p['coin']} {p['side']} {usd(p['positionUsd'])} {p['leverage']}x: mark {px(p['mark'])}, liquidation {px(p['liqPx']) if p.get('liqPx') else '-'} ({dist})"
            if last_level.get(key) != now and now != "ok":
                print(f"{'DANGER' if now == 'danger' else 'WARNING'} {text}", flush=True)
            elif ONCE or key not in last_level:
                print(f"ok      {text}", flush=True)
            last_level[key] = now


if __name__ == "__main__":
    if not BASE or not WALLETS:
        raise SystemExit("Set BLOCKMETRIC_BASE_URL and WALLETS=0x...,0x...")
    while True:
        check()
        if ONCE:
            break
        time.sleep(POLL_SECONDS)
