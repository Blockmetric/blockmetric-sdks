import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import blockmetric.client  # noqa: E402
from unittest import mock  # noqa: E402
from blockmetric import Blockmetric, BlockmetricError, SseParser  # noqa: E402
from fake_api import KEY, FakeApi, error  # noqa: E402


def ev(i: int, kind: str = "big_liquidation") -> str:
    env = {"id": f"evt_{i}", "type": kind, "created": 1792756800 + i, "data": {"id": i, "ts": "2026-10-23T12:00:00.000Z", "kind": kind, "severity": 2, "coin": "BTC", "title": f"Event {i}", "body": None, "data": None, "source": "radar"}}
    return f"id: {i}\ndata: {json.dumps(env)}\n\n"


READY = 'event: ready\ndata: {"plan":"api_pro","filter":{"kinds":null,"minSeverity":1,"coins":null},"resumedFrom":null,"backlog":0,"heartbeatSec":15,"maxDurationSec":3600}\n\n'


class SseParserTest(unittest.TestCase):
    def test_frames_comments_multiline_crlf(self) -> None:
        p = SseParser()
        frames = p.feed("retry: 3000\r\n: connected\r\n\r\nevent: ready\ndata: {}\n\nid: 7\ndata: a\ndata: b\n\n: ping\n\n")
        self.assertEqual([(f.event, f.data, f.id, f.retry) for f in frames], [("message", "", None, 3000), ("ready", "{}", None, None), ("message", "a\nb", "7", None)])


class StreamTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_reconnects_with_last_event_id(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            n = f.counters["/stream"]
            if n == 1:
                r.sse(["retry: 50\n: connected\n\n", READY, ev(1), ev(2)])  # then the connection drops
            else:
                r.sse(["retry: 50\n\n", READY, ev(3)], hold=3.0)
            return None

        self.api.routes["/stream"] = route
        ready, reconnects, got = [], [], []
        for e in self.client.stream(kinds=["big_liquidation", "liq_cascade"], coin="BTC", min_severity=2, on_ready=ready.append, on_reconnect=reconnects.append):
            got.append(e["id"])
            if len(got) == 3:
                break
        self.assertEqual(got, ["evt_1", "evt_2", "evt_3"])
        self.assertEqual(len(ready), 2)
        self.assertEqual(ready[0]["plan"], "api_pro")
        self.assertEqual(len(reconnects), 1)
        # The server's `retry:` (50 ms) times 1 to 2, never less.
        self.assertGreaterEqual(reconnects[0]["delay"], 0.05)
        self.assertLessEqual(reconnects[0]["delay"], 0.1 + 1e-9)
        first, second = [r for r in self.api.requests if r.path == "/stream"]
        self.assertNotIn("last-event-id", first.headers)
        self.assertEqual(second.headers["last-event-id"], "2")
        self.assertEqual(first.query, {"kinds": "big_liquidation,liq_cascade", "coin": "BTC", "minSeverity": "2"})
        self.assertEqual(first.headers["accept"], "text/event-stream")

    def test_reconnect_delay_is_spread_and_never_shorter_than_the_server_asked(self) -> None:
        # Every connection drops after one event; the server asks for 40 ms between connections.
        self.api.routes["/stream"] = lambda f, r: r.sse(["retry: 40\n\n", ev(f.counters["/stream"])])
        for rnd, want in ((0.0, 0.04), (0.5, 0.06), (1.0, 0.08)):
            delays = []
            with mock.patch.object(blockmetric.client.random, "random", return_value=rnd):
                for _ in self.client.stream(on_reconnect=lambda info: delays.append(info["delay"])):
                    if len(delays) == 2:
                        break
            # A drop after data is the first failure each time: the server's retry, times 1 to 2.
            self.assertEqual(len(delays), 2)
            for d in delays:
                self.assertAlmostEqual(d, want)

    def test_resume_from_given_id_and_gap(self) -> None:
        gaps = []

        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            r.sse([READY, 'event: gap\ndata: {"lastEventId":5,"message":"outside the resume window"}\n\n', ev(9)], hold=3.0)

        self.api.routes["/stream"] = route
        for e in self.client.stream(last_event_id="evt_5", on_gap=gaps.append):
            self.assertEqual(e["id"], "evt_9")
            break
        self.assertEqual(self.api.requests[-1].headers["last-event-id"], "5")
        self.assertEqual(gaps[0]["lastEventId"], 5)

    def test_bye_without_reconnect_raises(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse([READY, 'event: bye\ndata: {"reason":"key_revoked","reconnect":false}\n\n'])
        with self.assertRaises(BlockmetricError) as cm:
            list(self.client.stream())
        self.assertEqual(cm.exception.code, "stream_closed")
        self.assertIn("key_revoked", cm.exception.message)

    def test_plan_required_is_not_retried(self) -> None:
        self.api.routes["/stream"] = lambda f, r: error("plan_required", "The live stream is part of Desk (events and liquidations, 1 connection) or Business (every channel, 2 connections).", 403)
        with self.assertRaises(BlockmetricError) as cm:
            next(self.client.stream())
        self.assertEqual((cm.exception.code, cm.exception.status), ("plan_required", 403))
        self.assertEqual(self.api.counters["/stream"], 1)

    def test_stream_limit_waits_and_retries(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            if f.counters["/stream"] == 1:
                status, _, body = error("stream_limit", "At most 2 live streams.", 429)
                return status, {"Retry-After": "0"}, body
            r.sse(["retry: 10\n\n", ev(4)], hold=3.0)
            return None

        self.api.routes["/stream"] = route
        with mock.patch.object(blockmetric.client, "STREAM_DEFAULT_RETRY", 0.05):
            for e in self.client.stream():
                self.assertEqual(e["id"], "evt_4")
                break
        self.assertEqual(self.api.counters["/stream"], 2)

    def test_no_reconnect_returns_after_drop(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse([ev(1)])
        self.assertEqual([e["id"] for e in self.client.stream(reconnect=False)], ["evt_1"])


if __name__ == "__main__":
    unittest.main()
