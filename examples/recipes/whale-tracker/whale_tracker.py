"""Whale position tracker: every time a large tracked Hyperliquid wallet opens, adds to, cuts, flips or closes a
position, or gets liquidated. Python 3.9+, standard library only. Polls GET /whales/feed with ?from=.

    export BLOCKMETRIC_API_KEY=bm_live_...            # optional: without a key it uses keyless public access
    export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
    python whale_tracker.py

Options: MIN_USD (1000000), COIN (all), WATCH (only these addresses, comma-separated), POLL_SECONDS (60),
SINCE_MINUTES (60 = start with the last hour), ONCE=1 (one poll, then exit).
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")
MIN_USD = float(os.environ.get("MIN_USD", "1000000"))
COIN = os.environ.get("COIN") or None
WATCH = {a.strip().lower() for a in os.environ.get("WATCH", "").split(",") if a.strip()}
POLL_SECONDS = int(os.environ.get("POLL_SECONDS", "60"))
SINCE_MINUTES = int(os.environ.get("SINCE_MINUTES", "60"))
ONCE = os.environ.get("ONCE") == "1"
VERB = {"open": "opened", "increase": "added to", "decrease": "cut", "close": "closed", "flip": "flipped to", "liquidated": "was liquidated on"}


def api(path, **params):
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v not in (None, "")})
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    req = urllib.request.Request(f"{BASE}{path}?{query}", headers=headers)
    for attempt in range(1, 6):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 5:
                time.sleep(float(e.headers.get("Retry-After") or 5))
                continue
            err = json.load(e).get("error", {})
            raise SystemExit(f"{e.code} {err.get('code')}: {err.get('message')}")


def usd(n):
    n = abs(n)
    return f"${n / 1e6:.2f}M" if n >= 1e6 else f"${n / 1e3:.0f}K"


def px(p):
    return f"{p:,.0f}" if p >= 1000 else f"{p:,.2f}" if p >= 1 else f"{p:.6f}"


def line(e):
    """One line per position change; the leverage and liquidation price come from the position poll."""
    who = e.get("label") or f"{e['address'][:6]}...{e['address'][-4:]}"
    d = e.get("data") or {}
    after = ""
    if d.get("positionUsd"):
        after = f" (now {usd(d['positionUsd'])}" + (f", {d['leverage']}x" if d.get("leverage") else "") + (f", liq. {px(d['liqPx'])}" if d.get("liqPx") else "") + ")"
    return f"{e['ts'][11:16]} UTC  {who} {VERB.get(e['kind'], e['kind'])} {e['coin']} {e['side']}: {usd(e['usdDelta'])} at {px(e['price'])}{after}"


def main():
    start = (datetime.now(timezone.utc) - timedelta(minutes=SINCE_MINUTES)).isoformat().replace("+00:00", "Z")
    seen = set()
    print(f"Whale position changes of at least {usd(MIN_USD)}" + (f" in {COIN}" if COIN else "") + ".", flush=True)
    while True:
        batch, cursor = [], None
        while True:  # newest first: collect every page back to `start`, then print oldest first
            body = api("/whales/feed", minUsd=MIN_USD, coin=COIN, limit=200, cursor=cursor, **{"from": start})
            batch.extend(body["data"])
            cursor = body["meta"].get("nextCursor")
            if not cursor:
                break
        for e in reversed(batch):
            if e["id"] in seen or (WATCH and e["address"].lower() not in WATCH):
                continue
            seen.add(e["id"])
            print(line(e), flush=True)
            start = max(start, e["ts"])
        if ONCE:
            break
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
