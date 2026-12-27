"""SDK 0.7.0: keep-alive, one time vocabulary (DeprecationWarning for the earlier names), typed errors, prices(),
heatmap(cells=), stream channels prices / tape and live_prices()."""

import json
import os
import pickle
import re
import sys
import threading
import time
import unittest
import warnings
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import (  # noqa: E402
    AuthenticationError,
    Blockmetric,
    BlockmetricError,
    InvalidParamError,
    LivePrices,
    NetworkError,
    NotFoundError,
    PermissionDeniedError,
    PlanRequiredError,
    RateLimitError,
    ServerError,
    error_from_code,
)
from blockmetric.client import _ConnectionPool, _proxy_route  # noqa: E402
from fake_api import KEY, SILENT_CLOSE, FakeApi, envelope, error  # noqa: E402

HERE = os.path.abspath(__file__)


def price_frame(ms: int, kind: str, prices: list, removed: list = (), feed: str = "live") -> str:  # type: ignore[assignment]
    data = {"feed": feed, "count": len(prices), "prices": prices}
    if kind == "update":
        data["removed"] = list(removed)
    env = {"id": f"prc_{ms}", "type": f"prices.{kind}", "created": ms // 1000, "createdAt": "2026-11-28T12:00:00.000Z", "data": data}
    return f"id: {ms}\ndata: {json.dumps(env)}\n\n"


def px(coin: str, price: float) -> dict:
    return {"coin": coin, "venue": "hyperliquid", "price": price, "ts": "2026-11-28T12:00:00.000Z", "ageSec": 1}


def tape_frame(i: int, side: str = "buy") -> str:
    env = {"id": f"tape_{i}", "type": "trade", "created": 1795000000, "createdAt": "2026-11-28T12:00:00.000Z", "data": {"id": i, "ts": "2026-11-28T12:00:00.000Z", "coin": "BTC", "venue": "hyperliquid", "market": "perp", "side": side, "px": 1.0, "usd": 300000.0, "fills": 3, "taker": None, "whale": False, "ageSec": 2}}
    return f"id: {i}\ndata: {json.dumps(env)}\n\n"


class Base(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        os.environ.pop("BLOCKMETRIC_API_KEY", None)
        os.environ.pop("BLOCKMETRIC_BASE_URL", None)
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.client.close()
        self.api.__exit__(None)
        self.env.stop()


class KeepAliveTest(Base):
    def test_one_connection_for_many_calls(self) -> None:
        self.api.routes["/markets"] = lambda f, r: (200, {}, envelope([{"coin": "BTC"}]))
        for _ in range(20):
            self.assertEqual(self.client.markets()["data"], [{"coin": "BTC"}])
        self.assertEqual(len(self.api.requests), 20)
        self.assertEqual(self.api.connections, 1)
        self.assertEqual(self.client._pool.open_connections(), 1)

    def test_close_and_context_manager(self) -> None:
        self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([]))
        with Blockmetric(api_key=KEY, base_url=self.api.base_url) as c:
            c.coins()
            c.coins()
            self.assertEqual(c._pool.open_connections(), 1)
        self.assertEqual(c._pool.open_connections(), 0)
        c.coins()  # still usable: a new connection
        self.assertEqual(self.api.connections, 2)
        c.close()

    def test_one_connection_per_thread(self) -> None:
        self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([]))
        threads = [threading.Thread(target=lambda: [self.client.coins() for _ in range(5)]) for _ in range(3)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        self.assertEqual(len(self.api.requests), 15)
        self.assertEqual(self.api.connections, 3)
        self.client.coins()  # a new thread's first call closes what the ended threads left open
        self.assertEqual(self.client._pool.open_connections(), 1)

    def test_a_connection_closed_while_idle_is_reopened_once(self) -> None:
        self.api.routes["/coins"] = lambda f, r: (200, {SILENT_CLOSE: "1"}, envelope([{"n": f.counters["/coins"]}]))
        retries = []
        c = Blockmetric(api_key=KEY, base_url=self.api.base_url, on_retry=retries.append)
        self.assertEqual(c.coins()["data"], [{"n": 1}])
        time.sleep(0.2)  # the server has closed the connection by now
        self.assertEqual(c.coins()["data"], [{"n": 2}])
        self.assertEqual(self.api.counters["/coins"], 2)  # no request was sent twice to the server
        self.assertEqual(self.api.connections, 2)
        self.assertEqual(retries, [])  # not a retry: the request never reached the server on the dead connection
        c.close()

    def test_gzip_and_redirects_on_the_kept_connection(self) -> None:
        with FakeApi() as other:
            other.routes["/markets"] = lambda f, r: (200, {}, envelope([]))
            self.api.routes["/markets"] = lambda f, r: (307, {"Location": other.base_url + "/markets"}, "")
            self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([]))
            with self.assertRaises(BlockmetricError) as cm:
                self.client.markets()
            self.assertEqual((cm.exception.code, cm.exception.status), ("invalid_response", 307))
            self.assertEqual(other.requests, [])
            self.client.coins()  # the connection stays usable after the refused redirect
            self.assertEqual(self.api.connections, 1)
            self.assertEqual(self.api.requests[-1].headers.get("accept-encoding"), "gzip")

    def test_proxy_routes(self) -> None:
        proxies = {"HTTPS_PROXY": "http://user:p%40ss@proxy.example:3128", "HTTP_PROXY": "http://proxy.example:3128", "NO_PROXY": "internal.example"}
        with mock.patch.dict(os.environ, {**proxies, **{k.lower(): v for k, v in proxies.items()}}):
            route = _proxy_route("https", "api.blockmetric.io")
            self.assertEqual(route, ("tunnel", "proxy.example", 3128, {"Proxy-Authorization": "Basic dXNlcjpwQHNz"}))
            self.assertEqual(_proxy_route("https", "internal.example"), ("direct",))
            self.assertIsNone(_proxy_route("http", "api.blockmetric.io"))  # plain http through a proxy: urllib
            pool = _ConnectionPool()
            conn = pool.connection("https", "api.blockmetric.io", 443, route, 5.0)  # type: ignore[arg-type]
            self.assertEqual((conn.host, conn.port, conn._tunnel_host, conn._tunnel_port), ("proxy.example", 3128, "api.blockmetric.io", 443))  # type: ignore[attr-defined]
            pool.close()

    def test_plain_http_through_a_proxy_uses_urllib(self) -> None:
        self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([{"via": "proxy"}]))
        origin = self.api.base_url[: -len("/api/v1")]
        with mock.patch.dict(os.environ, {"HTTP_PROXY": origin, "http_proxy": origin, "NO_PROXY": "", "no_proxy": ""}):
            c = Blockmetric(api_key=KEY, base_url="http://api.blockmetric.invalid/api/v1")
            self.assertEqual(c.coins()["data"], [{"via": "proxy"}])  # the fake answers as the proxy
            self.assertEqual(self.api.requests[-1].headers["authorization"], f"Bearer {KEY}")
            c.close()

    def test_status_is_not_paced_in_keyless_mode(self) -> None:
        self.api.routes["/status"] = lambda f, r: (200, {}, {"data": {"status": "operational"}, "meta": {"updatedAt": None, "source": "blockmetric"}})
        c = Blockmetric(base_url=self.api.base_url, hints=False, keyless_requests_per_minute=1)
        t0 = time.time()
        for _ in range(3):
            c.status()
        self.assertLess(time.time() - t0, 2)
        c.close()


class VocabularyTest(Base):
    CASES = [
        # method, args, old keyword, canonical keyword, route, API name sent
        ("whale_feed", (), "since", "from_", "/whales/feed", "from"),
        ("radar_events", (), "since", "from_", "/radar/events", "from"),
        ("movements", (), "since", "from_", "/movements", "from"),
        ("heatmap", ("BTC",), "end", "to", "/heatmap/BTC", "to"),
        ("heatmap_open_interest", ("BTC",), "end", "to", "/heatmap/BTC/open-interest", "to"),
        ("traders", (), "search", "q", "/traders", "q"),
        ("liquidations", (), "market", "type", "/liquidations", "type"),
        ("liquidation_summary", (), "market", "type", "/liquidations/summary", "type"),
        ("market_history", ("BTC",), "interval", "tf", "/markets/BTC/history", "tf"),
        ("long_short_history", ("BTC",), "interval", "tf", "/long-short/BTC/history", "tf"),
    ]

    def test_earlier_names_warn_point_at_the_caller_and_go_out_canonical(self) -> None:
        for method, args, old, new, route, api in self.CASES:
            with self.subTest(method=method):
                self.api.routes[route] = lambda f, r: (200, {}, envelope([]))
                fn = getattr(self.client, method)
                with self.assertWarns(DeprecationWarning) as cm:
                    fn(*args, **{old: "x1"})
                self.assertIn(f"{old}= is deprecated", str(cm.warning))
                self.assertIn(f"{new}=", str(cm.warning))
                self.assertEqual(os.path.abspath(cm.filename), HERE)  # stacklevel: the warning names this line
                self.assertEqual(self.api.requests[-1].query, {api: "x1"})
                with warnings.catch_warnings():
                    warnings.simplefilter("error")  # the canonical keyword never warns
                    fn(*args, **{new: "x2"})
                self.assertEqual(self.api.requests[-1].query, {api: "x2"})
                with self.assertRaises(TypeError):
                    fn(*args, **{new: "a", old: "b"})

    def test_deprecated_parameters_warn_and_still_work(self) -> None:
        for route in ("/heatmap/BTC", "/liquidations", "/tape", "/long-short", "/stats"):
            self.api.routes[route] = lambda f, r: (200, {}, envelope([]))
        cases = [
            (lambda: self.client.heatmap("BTC", step_minutes=60), "step_minutes", {"stepMinutes": "60"}),
            (lambda: self.client.heatmap("BTC", stepMinutes=15), "step_minutes", {"stepMinutes": "15"}),
            (lambda: self.client.heatmap("BTC", layer="real"), "layer", {"layer": "real"}),
            (lambda: self.client.long_short(coin="BTC", from_="2026-11-01T00:00:00Z"), "long_short_history", {"coin": "BTC", "from": "2026-11-01T00:00:00Z"}),
            (lambda: self.client.long_short(coin="BTC", tf="1h"), "long_short_history", {"coin": "BTC", "interval": "1h"}),
            (lambda: self.client.stats(), "status()", {}),
        ]
        for call, word, query in cases:
            with self.subTest(word=word, query=query):
                with warnings.catch_warnings(record=True) as caught:
                    warnings.simplefilter("always")
                    call()
                self.assertEqual(len(caught), 1, [str(w.message) for w in caught])
                self.assertIs(caught[0].category, DeprecationWarning)
                self.assertIn(word, str(caught[0].message))
                self.assertEqual(self.api.requests[-1].query, query)
        with warnings.catch_warnings():
            warnings.simplefilter("error")
            self.client.long_short(coin="BTC", limit=5)  # the current view never warns
        with self.assertRaises(TypeError):
            self.client.long_short(coin="BTC", interval="1h", tf="1h")

    def test_signatures_show_only_the_canonical_names(self) -> None:
        import inspect

        for method, _args, old, new, _route, _api in self.CASES:
            params = inspect.signature(getattr(Blockmetric, method)).parameters
            self.assertIn(new, params, method)
            self.assertNotIn(old, params, method)


class ErrorTest(Base):
    def test_subclass_per_code_then_status(self) -> None:
        cases = [
            ("invalid_param", 400, InvalidParamError),
            ("unauthorized", 401, AuthenticationError),
            ("scope_required", 403, PermissionDeniedError),
            ("ip_not_allowed", 403, PermissionDeniedError),
            ("origin_not_allowed", 403, PermissionDeniedError),
            ("source_restricted", 403, PermissionDeniedError),
            ("linked_account", 403, PermissionDeniedError),
            ("https_required", 403, PermissionDeniedError),
            ("plan_required", 403, PlanRequiredError),
            ("not_found", 404, NotFoundError),
            ("rate_limited", 429, RateLimitError),
            ("daily_limit_exceeded", 429, RateLimitError),
            ("stream_limit", 429, RateLimitError),
            ("internal_error", 500, ServerError),
            ("service_busy", 503, ServerError),
            ("some_new_400", 400, InvalidParamError),
            ("some_new_403", 403, PermissionDeniedError),
            ("some_new_5xx", 502, ServerError),
            ("teapot", 418, BlockmetricError),
        ]
        c = Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=0)
        for code, status, cls in cases:
            with self.subTest(code=code):
                self.api.routes["/coins"] = lambda f, r, code=code, status=status: error(code, "x", status)
                with self.assertRaises(BlockmetricError) as cm:
                    c.coins()
                self.assertIs(type(cm.exception), cls)
                self.assertEqual((cm.exception.code, cm.exception.status), (code, status))
        self.assertTrue(issubclass(PlanRequiredError, PermissionDeniedError))
        c.close()

    def test_client_side_errors_are_typed_too(self) -> None:
        with self.assertRaises(AuthenticationError):
            Blockmetric(base_url=self.api.base_url, public_access=False).markets()
        with self.assertRaises(InvalidParamError):
            self.client.liqmap("")
        with self.assertRaises(NetworkError) as cm:
            Blockmetric(api_key=KEY, base_url="http://127.0.0.1:9/api/v1", max_retries=0, timeout=2).coins()
        self.assertIn(cm.exception.code, ("network_error", "timeout"))
        with self.assertRaises(PlanRequiredError):
            next(Blockmetric(base_url=self.api.base_url, hints=False).stream())

    def test_pickle_and_repr(self) -> None:
        e = error_from_code("rate_limited", "slow down", status=429, request_id="req_1", retry_after=3.0, keyless=True)
        self.assertIsInstance(e, RateLimitError)
        back = pickle.loads(pickle.dumps(e))
        self.assertIs(type(back), RateLimitError)
        self.assertEqual((back.code, back.message, back.status, back.request_id, back.retry_after, back.keyless, back.retryable), ("rate_limited", "slow down", 429, "req_1", 3.0, True, True))
        self.assertEqual(str(back), str(e))
        self.assertEqual(repr(e), "RateLimitError(code='rate_limited', status=429, message='slow down', request_id='req_1')")
        base = pickle.loads(pickle.dumps(BlockmetricError("config", "no base URL")))
        self.assertEqual((type(base), base.code, base.message), (BlockmetricError, "config", "no base URL"))


class PricesHeatmapTest(Base):
    def test_prices_and_heatmap_cells(self) -> None:
        self.api.routes["/prices"] = lambda f, r: (200, {}, envelope([px("BTC", 91000.5), px("ETH", 3000.0)]))
        res = self.client.prices(coin=["BTC", "ETH"], fields=["coin", "price"])
        self.assertEqual([p["coin"] for p in res["data"]], ["BTC", "ETH"])
        self.assertEqual(self.api.requests[-1].path, "/prices")
        self.assertEqual(self.api.requests[-1].query, {"coin": "BTC,ETH", "fields": "coin,price"})
        self.client.prices()
        self.assertEqual(self.api.requests[-1].query, {})
        self.api.routes["/heatmap/BTC"] = lambda f, r: (200, {}, envelope({"coin": "BTC"}))
        self.client.heatmap("BTC", tf="15m", cells="sides", from_="2026-11-27T00:00:00Z")
        self.assertEqual(self.api.requests[-1].query, {"tf": "15m", "cells": "sides", "from": "2026-11-27T00:00:00Z"})


class StreamChannelsTest(Base):
    def test_tape_filters_resume_ids_and_gap(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            if f.counters["/stream"] == 1:
                r.sse(["retry: 20\n\n", 'event: gap\ndata: {"lastEventId":42,"message":"more than 500 missed"}\n\n', tape_frame(43), tape_frame(44)])
            else:
                r.sse([tape_frame(45)], hold=3.0)
            return None

        self.api.routes["/stream"] = route
        gaps, got = [], []
        for env in self.client.stream(channel="tape", coin="BTC", venue="hyperliquid", side="buy", min_usd=500000, last_event_id="tape_42", on_gap=gaps.append):
            got.append(env["id"])
            if len(got) == 3:
                break
        self.assertEqual(got, ["tape_43", "tape_44", "tape_45"])
        self.assertEqual(gaps, [{"lastEventId": 42, "message": "more than 500 missed"}])
        first, second = [r for r in self.api.requests if r.path == "/stream"]
        self.assertEqual(first.query, {"channel": "tape", "coin": "BTC", "venue": "hyperliquid", "minUsd": "500000", "side": "buy"})
        self.assertEqual(first.headers["last-event-id"], "42")
        self.assertEqual(second.headers["last-event-id"], "44")

    def test_liquidation_ids_resume_as_numbers(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse([], hold=0.0)
        list(self.client.stream(channel="liquidations", last_event_id="liq_7", reconnect=False))
        self.assertEqual(self.api.requests[-1].headers["last-event-id"], "7")

    def test_live_prices_state_machine(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            if f.counters["/stream"] == 1:
                r.sse([
                    "retry: 20\n\n",
                    price_frame(1000, "snapshot", [px("BTC", 100.0), px("ETH", 10.0), px("SOL", 1.0)]),
                    price_frame(2000, "update", [px("BTC", 101.0)]),
                    price_frame(3000, "update", [], removed=[{"venue": "hyperliquid", "coin": "SOL"}], feed="stale"),
                ])
            else:
                r.sse([price_frame(9000, "snapshot", [px("ETH", 11.0)])], hold=3.0)
            return None

        self.api.routes["/stream"] = route
        steps = []
        for state in self.client.live_prices(coin=["BTC", "ETH", "SOL"]):
            steps.append(state)
            if len(steps) == 4:
                break
        self.assertTrue(all(isinstance(s, LivePrices) for s in steps))
        snap, upd, gone, again = steps
        self.assertEqual((snap.snapshot, sorted(snap.prices), snap.feed), (True, ["BTC", "ETH", "SOL"], "live"))
        self.assertEqual((upd.snapshot, upd.prices["BTC"]["price"], upd.prices["ETH"]["price"], upd.changed), (False, 101.0, 10.0, ["BTC"]))
        self.assertEqual((sorted(gone.prices), gone.removed, gone.feed), (["BTC", "ETH"], ["SOL"], "stale"))
        self.assertEqual((again.snapshot, list(again.prices), again.feed), (True, ["ETH"], "live"))  # a reconnect replaces the state
        self.assertEqual(snap.prices["BTC"]["price"], 100.0)  # every step has its own copy
        first, second = [r for r in self.api.requests if r.path == "/stream"]
        self.assertEqual(first.query, {"channel": "prices", "coin": "BTC,ETH,SOL"})
        self.assertNotIn("last-event-id", second.headers)  # a state channel does not resume


class ReadmeTest(unittest.TestCase):
    def test_python_blocks_compile_and_use_the_one_vocabulary(self) -> None:
        with open(os.path.join(os.path.dirname(__file__), "..", "README.md"), encoding="utf-8") as f:
            text = f.read()
        blocks = re.findall(r"```python\n(.*?)```", text, re.S)
        self.assertGreaterEqual(len(blocks), 8)
        for block in blocks:
            compile(block, "README.md", "exec")
            for old in ("since=", "end=", "search=", "step_minutes=", ".stats("):
                self.assertNotIn(old, block)


if __name__ == "__main__":
    unittest.main()
