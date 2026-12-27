"""Runs examples/recipes/liquidation-alert-bot/sdk and examples/recipes/python-research-notebook/sdk against the fake API."""

import io
import json
import os
import re
import sys
import tempfile
import threading
import unittest
import urllib.request
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List
from unittest import mock

HERE = os.path.dirname(__file__)
EXAMPLES = os.path.join(HERE, "..", "..", "..", "examples")
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(EXAMPLES, "recipes", "liquidation-alert-bot", "sdk"))
sys.path.insert(0, os.path.join(EXAMPLES, "recipes", "python-research-notebook", "sdk"))

import bot as alert_bot  # noqa: E402
import research  # noqa: E402
from blockmetric import Blockmetric, sign_webhook  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402


def liq(i: int, usd: float, coin: str = "BTC") -> Dict[str, Any]:
    return {"id": i, "ts": "2026-10-27T12:00:00.000Z", "venue": "hyperliquid", "coin": coin, "side": "long", "price": 100.0, "qty": 1.0, "usd": usd}


def heatmap(mark: float = 100.0) -> Dict[str, Any]:
    # One big short cluster 0.5 % above the mark, one small long cluster 5 % below.
    return {"coin": "BTC", "bucketSize": 0.5, "times": ["2026-10-27T12:00:00.000Z"], "prices": [95.0, 100.5], "cells": [[1000, 9e6]], "longCells": [[1000, 0]], "shortCells": [[0, 9e6]], "mark": [mark], "hasSnapshot": [True], "maxUsd": 9e6, "updatedAt": None}


def cfg(**over: Any) -> Dict[str, Any]:
    c = alert_bot.config({})
    c.update({"cluster_minutes": 0, "poll_seconds": 1, "exit_after": 1, "port": 0}, **over)
    return c


def run_bot(b: "alert_bot.Bot", timeout: float = 15.0) -> None:
    t = threading.Thread(target=b.run, daemon=True)
    t.start()
    t.join(timeout)
    if t.is_alive():
        b.stop.set()
        raise AssertionError("bot did not stop")


class Receiver:
    """A tiny HTTP endpoint that records POSTed JSON (the bot's ALERT_WEBHOOK_URL)."""

    def __init__(self) -> None:
        self.bodies: List[Dict[str, Any]] = []
        rec = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *a: Any) -> None:
                pass

            def do_POST(self) -> None:  # noqa: N802
                rec.bodies.append(json.loads(self.rfile.read(int(self.headers["Content-Length"]))))
                self.send_response(204)
                self.end_headers()

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_address[1]}/alerts"

    def close(self) -> None:
        self.server.shutdown()
        self.server.server_close()


class AlertBotTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)
        self.out: List[str] = []

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_poll_mode_alerts_new_big_liquidations_only(self) -> None:
        def route(f, r):  # type: ignore[no-untyped-def]
            if "after" in r.query:  # API with forward polling
                rows = [x for x in (liq(4, 50_000), liq(5, 900_000), liq(6, 2e6, "SOL")) if x["id"] > int(r.query["after"])]
                body = envelope(rows, next_cursor=None)
                body["meta"]["nextAfter"] = rows[-1]["id"] if rows else int(r.query["after"])
                return 200, {}, body
            if f.counters["/liquidations"] == 1:
                return 200, {}, envelope([liq(3, 5e6), liq(2, 1e6)], next_cursor=None)  # head: older, not alerted
            return 200, {}, envelope([liq(6, 2e6, "SOL"), liq(5, 900_000), liq(4, 50_000), liq(3, 5e6)], next_cursor=None)

        self.api.routes["/liquidations"] = route
        receiver = Receiver()
        try:
            b = alert_bot.Bot(cfg(mode="poll", alert_url=receiver.url), client=self.client, out=self.out.append)
            run_bot(b)
        finally:
            receiver.close()
        alerts = [x for x in self.out if x.startswith("[")]
        self.assertEqual(len(alerts), 1)
        self.assertIn("[liquidation] BTC long $900.0k on hyperliquid", alerts[0])
        self.assertEqual(receiver.bodies, [{"text": alerts[0], "content": alerts[0]}])

    def test_stream_mode(self) -> None:
        env = {"id": "evt_9", "type": "big_liquidation", "created": 1, "data": {"id": 9, "ts": "2026-10-27T12:00:00.000Z", "kind": "big_liquidation", "severity": 3, "coin": "BTC", "title": "Liquidation 2.1M BTC long", "body": None, "data": None, "source": "x"}}
        self.api.routes["/stream"] = lambda f, r: r.sse(["retry: 50\n\nevent: ready\ndata: {}\n\n", f"id: 9\ndata: {json.dumps(env)}\n\n"], hold=5.0)
        run_bot(alert_bot.Bot(cfg(mode="stream"), client=self.client, out=self.out.append))
        self.assertIn("[big_liquidation] sev 3 BTC: Liquidation 2.1M BTC long", self.out)
        req = [r for r in self.api.requests if r.path == "/stream"][0]
        self.assertEqual((req.query["kinds"], req.query["coin"], req.query["minSeverity"]), ("big_liquidation,liq_cascade,whale_liquidated", "BTC,ETH", "2"))

    def test_auto_mode_falls_back_to_polling_without_api_pro(self) -> None:
        self.api.routes["/stream"] = lambda f, r: (403, {}, {"error": {"code": "plan_required", "message": "Desk", "doc_url": "d", "request_id": "r"}})
        self.api.routes["/liquidations"] = lambda f, r: (200, {}, envelope([], next_cursor=None))
        b = alert_bot.Bot(cfg(mode="auto"), client=self.client, out=self.out.append)
        threading.Timer(2.5, b.stop.set).start()
        run_bot(b)
        self.assertIn("the live stream needs Desk or Business, falling back to polling", self.out)

    def test_webhook_mode_verifies_signatures(self) -> None:
        secret = "whsec_test"
        b = alert_bot.Bot(cfg(mode="webhook", secret=secret), client=self.client, out=self.out.append)
        t = threading.Thread(target=b.run, daemon=True)
        t.start()
        for _ in range(100):
            if any("listening on" in x for x in self.out):
                break
            threading.Event().wait(0.05)
        port = int(re.search(r"localhost:(\d+)/hook", next(x for x in self.out if "listening on" in x)).group(1))  # type: ignore[union-attr]
        body = json.dumps({"id": "evt_1", "type": "liq_cascade", "created": 1, "data": {"id": 1, "ts": "2026-10-27T12:00:00.000Z", "kind": "liq_cascade", "severity": 3, "coin": "ETH", "title": "Cascade on ETH", "body": None, "data": None, "source": "x"}}).encode()

        def post(header: str) -> int:
            req = urllib.request.Request(f"http://127.0.0.1:{port}/hook", data=body, headers={"Blockmetric-Signature": header, "Content-Type": "application/json"}, method="POST")
            try:
                with urllib.request.urlopen(req, timeout=5) as res:
                    return res.status
            except urllib.error.HTTPError as e:
                return e.code

        self.assertEqual(post(sign_webhook(body, "whsec_wrong")), 400)
        self.assertEqual(post(sign_webhook(body, secret)), 204)
        t.join(10)
        self.assertFalse(t.is_alive())
        self.assertIn("[liq_cascade] sev 3 ETH: Cascade on ETH", self.out)

    def test_cluster_warning_once(self) -> None:
        self.api.routes["/heatmap/BTC"] = lambda f, r: (200, {}, envelope(heatmap()))
        b = alert_bot.Bot(cfg(coins=["BTC"], exit_after=0), client=self.client, out=self.out.append)
        b.check_clusters()
        b.check_clusters()  # same cluster again: no second alert
        self.assertEqual(self.out, ["[cluster] BTC: $9.00M of shorts liquidate at 100.5 (0.50 % from the mark)"])
        self.assertEqual(self.api.requests[-1].query, {"tf": "15m", "hours": "6"})
        self.assertEqual(alert_bot.near_clusters(heatmap(), 1e7, 0.01), [])


class ResearchTest(unittest.TestCase):
    def test_study_on_synthetic_hours(self) -> None:
        t0 = datetime(2026, 10, 1, tzinfo=timezone.utc)
        rows = []
        for i in range(48):
            t = (t0 + timedelta(hours=i)).strftime("%Y-%m-%dT%H:00:00Z")
            # Every 12th hour a long flush, after which the price rises 1 % per hour for an hour.
            rows.append({"t": t, "longUsd": 5e6 if i % 12 == 0 else 1e4, "shortUsd": 1e4, "close": 100.0 + (1 if i % 12 == 1 else 0)})
        rows = research.forward_returns(rows)
        self.assertAlmostEqual(rows[0]["ret_1h"], 0.01)
        self.assertIsNone(rows[-1]["ret_1h"])
        res = research.study(rows, pct=95)
        flush = next(v for k, v in res.items() if k.startswith("long flush"))
        self.assertEqual(flush["hours"], 4)
        self.assertAlmostEqual(flush["mean_1h"], 0.01)
        self.assertEqual(flush["up_1h"], 1.0)
        self.assertIn("all hours", research.render(res))

    def test_main_against_the_fake_api(self) -> None:
        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        hours = [(now - timedelta(hours=47 - i)).strftime("%Y-%m-%dT%H:00:00.000Z") for i in range(48)]
        series = [{"t": t, "longUsd": 1e6 if i == 10 else 1e3, "shortUsd": 2e3 if i else None} for i, t in enumerate(hours)]
        candles = [{"t": t, "open": 100.0, "high": 101.0, "low": 99.0, "close": 100.0 + i / 10, "volumeUsd": None, "volumeBase": None, "volumeVenue": "hyperliquid", "price": "mark", "complete": True} for i, t in enumerate(hours)]
        with FakeApi() as api:
            api.routes["/liquidations/summary"] = lambda f, r: (200, {}, envelope({"hours": 48, "series": series}))
            api.routes["/candles/BTC"] = lambda f, r: (200, {}, envelope({"coin": "BTC", "tf": "1h", "candles": candles}))
            with tempfile.TemporaryDirectory() as d:
                out_csv = os.path.join(d, "r.csv")
                with mock.patch("sys.stdout", new=io.StringIO()) as out:
                    code = research.main(["--coin", "BTC", "--days", "2", "--csv", out_csv], client=Blockmetric(api_key=KEY, base_url=api.base_url))
                with open(out_csv, encoding="utf-8") as f:
                    lines = f.read().splitlines()
            summary_q = next(r.query for r in api.requests if r.path == "/liquidations/summary")
            candle_q = next(r.query for r in api.requests if r.path == "/candles/BTC")
        self.assertEqual(code, 0)
        self.assertIn("BTC: 47 hours", out.getvalue())  # the first hour has no short value (not covered) and is left out
        self.assertIn("long flush", out.getvalue())
        self.assertEqual(lines[0], "t,longUsd,shortUsd,close,ret_1h,ret_4h,ret_24h")
        self.assertEqual(len(lines), 48)
        self.assertEqual(summary_q, {"coin": "BTC", "hours": "48"})
        self.assertEqual((candle_q["tf"], candle_q["limit"]), ("1h", "73"))


if __name__ == "__main__":
    unittest.main()
