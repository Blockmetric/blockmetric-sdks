"""SDK 0.2.0: daily limits, error details, Retry-After dates, hooks, follow(), pages(), heatmap parameters and
clusters, stream stop / duration / idle timeout."""

import json
import os
import sys
import threading
import time
import unittest
from email.utils import formatdate
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import OPERATIONS, Blockmetric, BlockmetricError, __version__, heatmap_clusters, retry_after_seconds  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402


def event(i: int) -> dict:
    return {"id": i, "ts": "2026-10-27T12:00:00.000Z", "kind": "hack", "severity": 2, "coin": None, "title": f"E{i}", "body": None, "data": None, "source": "x"}


def sse_event(i: int) -> str:
    env = {"id": f"evt_{i}", "type": "hack", "created": 1, "data": event(i)}
    return f"id: {i}\ndata: {json.dumps(env)}\n\n"


class ClientV02Test(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_daily_limit_overage_version_expiry(self) -> None:
        headers = {
            "X-RateLimit-Limit-Day": "1000",
            "X-RateLimit-Remaining-Day": "12",
            "X-RateLimit-Reset-Day": "1792800000",
            "X-Blockmetric-Overage": "billed",
            "X-Blockmetric-Api-Version": "1.14.0",
            "X-Blockmetric-Key-Expires": "2026-11-03T00:00:00.000Z",
        }
        self.api.routes["/coins"] = lambda f, r: (200, headers, envelope([]))
        info = self.client.coins().last_response
        rl = info.rate_limit
        self.assertEqual((rl.limit, rl.remaining, rl.limit_day, rl.remaining_day, rl.reset_day, rl.overage), (60, 59, 1000, 12, 1792800000, True))
        self.assertEqual((info.api_version, info.key_expires_at), ("1.14.0", "2026-11-03T00:00:00.000Z"))
        # Older servers: nothing breaks, the daily fields stay None.
        self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([]))
        rl2 = self.client.coins().last_response.rate_limit
        self.assertEqual((rl2.limit_day, rl2.overage), (None, False))

    def test_error_param_and_retry_hint(self) -> None:
        body = {"error": {"code": "invalid_param", "message": '"limt" is not a parameter', "doc_url": "d", "request_id": "r", "retryable": False, "param": "limt"}}
        self.api.routes["/coins"] = lambda f, r: (400, {}, body)
        with self.assertRaises(BlockmetricError) as cm:
            self.client.coins()
        self.assertEqual((cm.exception.code, cm.exception.param, cm.exception.retryable), ("invalid_param", "limt", False))
        # A 503 the API marks as not retryable is not retried.
        self.api.routes["/stats"] = lambda f, r: (503, {}, {"error": {"code": "internal_error", "message": "x", "doc_url": "d", "request_id": "r", "retryable": False}})
        with self.assertRaises(BlockmetricError):
            with self.assertWarns(DeprecationWarning):
                self.client.stats()
        self.assertEqual(self.api.counters["/stats"], 1)

    def test_retry_after_http_date_and_on_retry_hook(self) -> None:
        now = 1_800_000_000.0
        self.assertEqual(retry_after_seconds(formatdate(now + 30, usegmt=True), now=now), 30.0)
        self.assertEqual(retry_after_seconds("2"), 2.0)
        self.assertIsNone(retry_after_seconds("soon"))
        retries = []
        client = Blockmetric(api_key=KEY, base_url=self.api.base_url, on_retry=retries.append, user_agent="liq-bot/1.0")

        def flaky(f, r):  # type: ignore[no-untyped-def]
            if f.counters["/coins"] == 1:
                return 502, {"Content-Type": "text/html", "Retry-After": "0"}, "<html>Bad gateway</html>"
            return 200, {}, envelope([])

        self.api.routes["/coins"] = flaky
        client.coins()
        self.assertEqual([(r["attempt"], r["error"].code) for r in retries], [(1, "internal_error")])
        self.assertTrue(self.api.requests[-1].headers["user-agent"].startswith(f"liq-bot/1.0 blockmetric-python/{__version__}"))

    def test_on_warning(self) -> None:
        warning = {"code": "clamped", "param": "limit", "requested": 5000, "applied": 500, "message": "limit clamped"}
        self.api.routes["/funding"] = lambda f, r: (200, {}, {**envelope([]), "meta": {**envelope([])["meta"], "warnings": [warning]}})
        seen = []
        Blockmetric(api_key=KEY, base_url=self.api.base_url, on_warning=lambda w, info: seen.append((w, info["request_id"]))).funding(limit=5000)
        self.assertEqual(seen, [(warning, "req_" + "0" * 24)])

    def test_heatmap_tf_end_layer_and_liqmap_extra(self) -> None:
        self.api.routes["/heatmap/BTC"] = lambda f, r: (200, {}, envelope({"coin": "BTC"}))
        self.client.heatmap("BTC", tf="15m", hours=6, to="2026-10-26T00:00:00Z", cells="sides")
        self.assertEqual(self.api.requests[-1].query, {"tf": "15m", "hours": "6", "to": "2026-10-26T00:00:00Z", "cells": "sides"})
        with self.assertWarns(DeprecationWarning):  # SDK 0.7.0: the earlier names still work and go out as the canonical one
            self.client.heatmap("BTC", tf="15m", hours=6, end="2026-10-26T00:00:00Z", layer="real")
        self.assertEqual(self.api.requests[-1].query, {"tf": "15m", "hours": "6", "to": "2026-10-26T00:00:00Z", "layer": "real"})
        with self.assertRaises(TypeError):
            self.client.liqmap("BTC", nope=1)  # unknown parameters fail before any request

    def test_me(self) -> None:
        self.api.routes["/me"] = lambda f, r: (200, {}, envelope({"plan": "free", "limits": {"perMinute": 10, "perDay": 1000}}))
        res = self.client.me()
        self.assertEqual(res["data"]["limits"]["perDay"], 1000)
        self.assertEqual(self.api.requests[-1].path, "/me")

    def test_pages(self) -> None:
        def route(f, r):  # type: ignore[no-untyped-def]
            return (200, {}, envelope([event(2)], next_cursor="c2")) if "cursor" not in r.query else (200, {}, envelope([event(1)], next_cursor=None))

        self.api.routes["/radar/events"] = route
        pages = list(self.client.pages("radar_events", min_severity=2))
        self.assertEqual([p["data"][0]["id"] for p in pages], [2, 1])
        self.assertEqual(pages[0].last_response.status, 200)

    def test_follow_backward(self) -> None:
        polls = [
            envelope([event(10), event(9)], next_cursor="old"),  # head, not yielded
            envelope([event(13), event(12)], next_cursor="p2"),
            envelope([event(11), event(10)], next_cursor="p3"),
        ]
        self.api.routes["/radar/events"] = lambda f, r: (200, {}, polls.pop(0) if polls else envelope([event(13)], next_cursor=None))
        stop = threading.Event()
        got = []
        for e in self.client.follow("radar_events", interval=1, stop_event=stop, kinds="hack"):
            got.append(e["id"])
            if len(got) == 3:
                stop.set()
        self.assertEqual(got, [11, 12, 13])
        reqs = [r for r in self.api.requests if r.path == "/radar/events"]
        self.assertEqual([r.query.get("cursor") for r in reqs], [None, None, "p2"])
        self.assertTrue(all(r.query["kinds"] == "hack" for r in reqs))
        with self.assertRaises(ValueError):
            next(self.client.follow("whales"))

    def test_follow_forward_with_after(self) -> None:
        # Forward polling is used when the generated operation table knows ?after= (API 1.14.0); force it for the test.
        query = OPERATIONS["liquidations"]["query"]
        patched = mock.patch.dict(OPERATIONS["liquidations"], {"query": query if "after" in query else [*query, "after"]})
        patched.start()
        self.addCleanup(patched.stop)

        def liq(i: int) -> dict:
            return {"id": i, "ts": "2026-10-27T12:00:00.000Z", "venue": "hyperliquid", "coin": "BTC", "side": "long", "price": 1.0, "qty": 1.0, "usd": 1000.0 * i}

        def route(f, r):  # type: ignore[no-untyped-def]
            if "after" not in r.query:
                return 200, {}, envelope([liq(7), liq(6)], next_cursor="c")
            after = int(r.query["after"])
            rows = [liq(i) for i in (8, 9) if i > after]
            body = envelope(rows, next_cursor=None)
            body["meta"]["nextAfter"] = rows[-1]["id"] if rows else after
            return 200, {}, body

        self.api.routes["/liquidations"] = route
        stop = threading.Event()
        got = []
        for liq_row in self.client.follow("liquidations", interval=1, stop_event=stop, coin="BTC", limit=50):
            got.append(liq_row["id"])
            if len(got) == 2:
                stop.set()
        self.assertEqual(got, [8, 9])
        afters = [r.query.get("after") for r in self.api.requests if r.path == "/liquidations"]
        self.assertEqual(afters, [None, "7"])

    def test_heatmap_clusters(self) -> None:
        h = {
            "times": ["t0", "t1", "t2"],
            "prices": [90, 95, 100, 105, 110],
            "longCells": [[1, 0, 0, 0, 0], [500, 300, 0, 0, 0], [0, 0, 0, 0, 0]],
            "shortCells": [[0, 0, 0, 0, 1], [0, 0, 0, 50, 2000], [0, 0, 0, 0, 0]],
            "mark": [99, 100, None],
            "hasSnapshot": [True, True, False],
        }
        c = heatmap_clusters(h, top=2)
        assert c is not None
        self.assertEqual((c["time"], c["mark"], c["longUsd"], c["shortUsd"]), ("t1", 100, 800.0, 2050.0))
        self.assertEqual([(x["price"], x["usd"], x["side"]) for x in c["above"]], [(110, 2000.0, "short"), (105, 50.0, "short")])
        self.assertEqual([(x["price"], x["distance"]) for x in c["below"]], [(90, -0.1), (95, -0.05)])
        self.assertIsNone(heatmap_clusters({"times": [], "prices": [], "longCells": [], "shortCells": [], "mark": []}))


class StreamStopTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_stop_event_from_another_thread_ends_a_blocked_read(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse(["retry: 50\n\n", sse_event(1)], hold=10.0)
        stop = threading.Event()
        got = []
        t0 = time.monotonic()
        threading.Timer(0.5, stop.set).start()
        for e in self.client.stream(stop_event=stop):
            got.append(e["id"])
        self.assertEqual(got, ["evt_1"])
        self.assertLess(time.monotonic() - t0, 3.0)  # not the 10 s the server would keep the connection open

    def test_max_duration(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse(["retry: 50\n\n", sse_event(1)], hold=10.0)
        t0 = time.monotonic()
        got = [e["id"] for e in self.client.stream(max_duration=0.6)]
        self.assertEqual(got, ["evt_1"])
        self.assertLess(time.monotonic() - t0, 3.0)

    def test_idle_timeout_reconnects(self) -> None:
        def route(f, r):  # type: ignore[no-untyped-def]
            if f.counters["/stream"] == 1:
                # One event, then silence without heartbeats (the fake writes nothing more while it holds).
                h = r.handler
                h.send_response(200)
                h.send_header("Content-Type", "text/event-stream")
                h.send_header("Transfer-Encoding", "chunked")
                h.end_headers()
                payload = ("retry: 50\n\n" + sse_event(1)).encode()
                h.wfile.write(f"{len(payload):x}\r\n".encode() + payload + b"\r\n")
                h.wfile.flush()
                time.sleep(3.0)
                h.close_connection = True
                return None
            r.sse(["retry: 50\n\n", sse_event(2)], hold=5.0)
            return None

        self.api.routes["/stream"] = route
        reasons = []
        got = []
        for e in self.client.stream(idle_timeout=1.0, on_reconnect=reasons.append):
            got.append(e["id"])
            if len(got) == 2:
                break
        self.assertEqual(got, ["evt_1", "evt_2"])
        self.assertTrue(reasons[0]["reason"].startswith("idle timeout"))
        second = [r for r in self.api.requests if r.path == "/stream"][1]
        self.assertEqual(second.headers["last-event-id"], "1")


if __name__ == "__main__":
    unittest.main()
