"""Liquidation alert bot: posts every big liquidation to Telegram as it happens.

Python 3.9+, standard library only. Polls GET /liquidations forward with ?after= (oldest first, nothing missed, nothing
twice) and adapts its interval to the daily quota of your key (GET /me is free and never rate-limited).

    export BLOCKMETRIC_API_KEY=bm_live_...            # needed for polling: keyless access is a trial of 25 requests a day
    export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
    export TELEGRAM_BOT_TOKEN=123456:ABC...  TELEGRAM_CHAT_ID=-1001234567890   # optional
    python alert_bot.py

Options (environment): MIN_USD (250000), COINS (all, e.g. BTC,ETH), POLL_SECONDS (auto from your quota),
SINCE_MINUTES (0 = only new liquidations), ONCE=1 (one poll, then exit).
Licence: Free, Pro and Desk keys are for personal use (your own chat). Posting to a public channel needs Business.
"""
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone

BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")
MIN_USD = float(os.environ.get("MIN_USD", "250000"))
COINS = {c.strip().upper() for c in os.environ.get("COINS", "").split(",") if c.strip()}
SINCE_MINUTES = int(os.environ.get("SINCE_MINUTES", "0"))
ONCE = os.environ.get("ONCE") == "1"
# origin values of GET /liquidations for rows that were not received live.
STORED_LATER = {"backfill", "history"}
VENUE = {"hyperliquid": "Hyperliquid", "lighter": "Lighter", "binance": "Binance", "bybit": "Bybit"}


def api(path, **params):
    """GET an API path; retries 429 and 5xx with the server's Retry-After."""
    query = urllib.parse.urlencode({k: v for k, v in params.items() if v not in (None, "")})
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    req = urllib.request.Request(f"{BASE}{path}?{query}", headers=headers)
    for attempt in range(1, 6):
        try:
            with urllib.request.urlopen(req, timeout=30) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            if (e.code == 429 or e.code >= 500) and attempt < 5:
                time.sleep(float(e.headers.get("Retry-After") or 2**attempt))
                continue
            err = json.load(e).get("error", {})
            raise SystemExit(f"{e.code} {err.get('code')}: {err.get('message')}")


def usd(n):
    return f"${n / 1e6:.2f}M" if n >= 1e6 else f"${n / 1e3:.1f}K"


def message(l):
    """One message per liquidation. `side` is the side of the liquidated position."""
    price = f"{l['price']:,.1f}" if l["price"] >= 100 else f"{l['price']:,.5f}"
    return f"{l['coin']} {l['side']} liquidated: {usd(l['usd'])} at {price} on {VENUE.get(l['venue'], l['venue'])} ({l['ts'][11:16]} UTC)"


def post(url, body):
    data = json.dumps(body).encode()
    for _ in range(3):
        req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=10):
                return True
        except urllib.error.HTTPError as e:
            if e.code != 429:
                return False
            j = json.load(e)
            time.sleep(float(j.get("parameters", {}).get("retry_after") or j.get("retry_after") or 2) + 0.5)
    return False


def deliver(text):
    print(text, flush=True)
    tg, chat = os.environ.get("TELEGRAM_BOT_TOKEN"), os.environ.get("TELEGRAM_CHAT_ID")
    if tg and chat:
        post(f"https://api.telegram.org/bot{tg}/sendMessage", {"chat_id": chat, "text": text, "disable_web_page_preview": True})


def poll_seconds():
    """Poll interval that keeps a 20 % reserve of the daily quota for everything else you run."""
    if os.environ.get("POLL_SECONDS"):
        return int(os.environ["POLL_SECONDS"])
    # Without limits in the answer: the free key's 1,000 a day, keyless access 25.
    per_day = (api("/me")["data"].get("limits") or {}).get("perDay") or (1000 if KEY else 25)
    return max(10, math.ceil(86400 / (per_day * 0.8)))


def main():
    if not BASE:
        sys.exit("Set BLOCKMETRIC_BASE_URL, e.g. https://api.blockmetric.io/v1")
    every = 0 if ONCE else poll_seconds()
    start = (datetime.now(timezone.utc) - timedelta(minutes=SINCE_MINUTES)).isoformat().replace("+00:00", "Z")
    after = 0
    print(f"Watching liquidations of at least {usd(MIN_USD)}" + (f", every {every} s." if every else "."), flush=True)
    while True:
        body = api("/liquidations", after=after, **{"from": start}, minUsd=MIN_USD, limit=200)
        for l in body["data"]:
            # A row stored later (origin backfill: a gap repair; history: a venue's own history or an import) is no live alert.
            if l.get("origin") in STORED_LATER:
                continue
            if not COINS or l["coin"].upper() in COINS:
                deliver(message(l))
        after = body["meta"].get("nextAfter") or after
        if ONCE:
            break
        if len(body["data"]) < 200:  # a full page: fetch the rest right away
            time.sleep(every)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        pass
