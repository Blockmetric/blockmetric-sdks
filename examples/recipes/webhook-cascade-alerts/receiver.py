"""Cascade and cluster alerts: receives signed Blockmetric webhooks (liquidation cascades, big liquidations) and warns
when the price comes close to a large liquidation cluster of the heatmap. Python 3.9+, standard library only.

    export BLOCKMETRIC_WEBHOOK_SECRET=whsec_...       # the endpoint's signing secret from Account > API keys
    export BLOCKMETRIC_API_KEY=bm_live_...  BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1   # for the cluster check
    export ALERT_WEBHOOK_URL=https://hooks.slack.com/...   # optional: Slack incoming webhook
    python receiver.py                                  # listens on http://localhost:3000/hooks/blockmetric

Options: PORT (3000), COINS (BTC,ETH), CLUSTER_MIN_USD (5000000), CLUSTER_DISTANCE (0.02 = 2 %), CLUSTER_MINUTES (5),
ONCE=1 (one cluster check, then exit).
"""
import hashlib
import hmac
import json
import os
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

SECRET = os.environ.get("BLOCKMETRIC_WEBHOOK_SECRET", "")
BASE = os.environ.get("BLOCKMETRIC_BASE_URL", "").rstrip("/")
KEY = os.environ.get("BLOCKMETRIC_API_KEY")
PORT = int(os.environ.get("PORT", "3000"))
COINS = [c.strip() for c in os.environ.get("COINS", "BTC,ETH").split(",") if c.strip()]
CLUSTER_MIN_USD = float(os.environ.get("CLUSTER_MIN_USD", "5000000"))
CLUSTER_DISTANCE = float(os.environ.get("CLUSTER_DISTANCE", "0.02"))
CLUSTER_MINUTES = float(os.environ.get("CLUSTER_MINUTES", "5"))
sent = set()  # event ids and cluster keys already alerted (use your database in production)
lock = threading.Lock()


def verify(raw_body: bytes, header: str, secret: str, now: float = None) -> bool:
    """Blockmetric-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret, t + "." + raw body)>[,v1=...]."""
    t, sigs = None, []
    for part in (header or "").split(","):
        k, _, v = part.strip().partition("=")
        if k == "t" and v.isdigit():
            t = int(v)
        elif k == "v1" and v:
            sigs.append(v)
    if t is None or abs((now or time.time()) - t) > 300:  # replay protection: 5 minutes
        return False
    expected = hmac.new(secret.encode(), f"{t}.".encode() + raw_body, hashlib.sha256).hexdigest()
    return any(hmac.compare_digest(expected, s) for s in sigs)


def usd(n):
    return f"${n / 1e9:.2f}B" if n >= 1e9 else f"${n / 1e6:.1f}M" if n >= 1e6 else f"${n / 1e3:.0f}K"


def alert(key, text):
    with lock:
        if key in sent:
            return
        sent.add(key)
    print(text, flush=True)
    url = os.environ.get("ALERT_WEBHOOK_URL")
    if url:
        req = urllib.request.Request(url, data=json.dumps({"text": text, "content": text}).encode(), headers={"Content-Type": "application/json"}, method="POST")
        try:
            urllib.request.urlopen(req, timeout=10).close()
        except urllib.error.URLError as e:
            print(f"alert failed: {e}", flush=True)


class Hook(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/hooks/blockmetric":
            self.send_response(404)
            self.end_headers()
            return
        raw = self.rfile.read(int(self.headers.get("Content-Length", "0")))  # the exact bytes
        if not verify(raw, self.headers.get("Blockmetric-Signature", ""), SECRET):
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"invalid signature")
            return
        self.send_response(204)  # answer within 10 s, work afterwards
        self.end_headers()
        ev = json.loads(raw)
        e = ev["data"]
        alert(ev["id"], f"[{ev['type']}] severity {e['severity']}{' ' + e['coin'] if e.get('coin') else ''}: {e['title']}")

    def log_message(self, *args):  # keep the console for alerts
        pass


def check_clusters():
    """Large clusters of the newest heatmap column that the mark is close to (data.clusters)."""
    headers = {"Authorization": f"Bearer {KEY}"} if KEY else {"X-Blockmetric-Access": "public"}
    for coin in COINS:
        url = f"{BASE}/heatmap/{urllib.parse.quote(coin)}?tf=15m&hours=1&clusters=10"
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as res:
                c = json.load(res)["data"].get("clusters")
        except urllib.error.HTTPError as e:
            err = json.load(e).get("error", {})
            print(f"heatmap {coin}: {err.get('code')} {err.get('message')}", flush=True)
            continue
        if not c:
            continue
        big = [x for x in c["above"] + c["below"] if x["usd"] >= CLUSTER_MIN_USD]
        near = [x for x in big if abs(x["distance"]) <= CLUSTER_DISTANCE]
        for x in near:
            side = "shorts" if x["shortUsd"] > x["longUsd"] else "longs"
            alert(f"cluster:{coin}:{x['price']}", f"[cluster] {coin}: {usd(x['usd'])} of {side} liquidate at {x['price']:,} ({x['distance'] * 100:.2f} % from the mark {c['mark']:,})")
        if not near:
            nearest = min(big, key=lambda x: abs(x["distance"]), default=None)
            tail = f", nearest {usd(nearest['usd'])} at {nearest['price']:,} ({nearest['distance'] * 100:.1f} %)" if nearest else ""
            print(f"[cluster] {coin}: no large cluster within {CLUSTER_DISTANCE * 100:g} %{tail}", flush=True)


def cluster_loop():
    while True:
        check_clusters()
        time.sleep(CLUSTER_MINUTES * 60)


if __name__ == "__main__":
    if os.environ.get("ONCE") == "1":
        check_clusters()
    else:
        if not SECRET.startswith("whsec_"):
            raise SystemExit("Set BLOCKMETRIC_WEBHOOK_SECRET (whsec_...), the signing secret of your endpoint.")
        if BASE and CLUSTER_MINUTES > 0:
            threading.Thread(target=cluster_loop, daemon=True).start()
        print(f"Listening on http://localhost:{PORT}/hooks/blockmetric", flush=True)
        ThreadingHTTPServer(("", PORT), Hook).serve_forever()
