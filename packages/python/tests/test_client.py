import json
import os
import sys
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import blockmetric  # noqa: E402
from blockmetric import Blockmetric, BlockmetricError  # noqa: E402
from fake_api import KEY, FakeApi, envelope, error  # noqa: E402


class ClientTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        os.environ.pop("BLOCKMETRIC_API_KEY", None)
        os.environ.pop("BLOCKMETRIC_BASE_URL", None)
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)
        self.env.stop()

    def test_config_errors(self) -> None:
        with mock.patch.object(blockmetric.client, "DEFAULT_BASE_URL", None):
            with self.assertRaises(BlockmetricError) as cm:
                Blockmetric(api_key=KEY)
        self.assertEqual(cm.exception.code, "config")
        os.environ["BLOCKMETRIC_BASE_URL"] = self.api.base_url + "/"
        os.environ["BLOCKMETRIC_API_KEY"] = KEY
        c = Blockmetric()
        self.assertEqual(c.base_url, self.api.base_url)
        self.assertEqual(c.api_key, KEY)
        self.assertNotIn(KEY, repr(c))
        os.environ.pop("BLOCKMETRIC_API_KEY")
        with self.assertRaises(BlockmetricError) as cm2:
            Blockmetric(base_url=self.api.base_url, public_access=False).markets()
        self.assertEqual(cm2.exception.code, "unauthorized")
        self.assertIn("public_access=True", cm2.exception.message)
        self.assertEqual(self.api.requests, [])  # no request without a key when a key is required

    def test_envelope_headers_and_response_info(self) -> None:
        self.api.routes["/markets"] = lambda f, r: (200, {"ETag": '"m1"'}, envelope([{"coin": "BTC", "venue": r.query.get("venue")}]))
        res = self.client.markets(venue="okx")
        self.assertIsInstance(res, dict)
        self.assertEqual(res["data"], [{"coin": "BTC", "venue": "okx"}])
        self.assertEqual(json.loads(json.dumps(res))["meta"]["plan"], "api_dev")  # plain dict, serialisable
        info = res.last_response
        self.assertEqual((info.status, info.request_id, info.etag), (200, "req_" + "0" * 24, '"m1"'))
        self.assertEqual((info.rate_limit.limit, info.rate_limit.remaining, info.rate_limit.reset), (60, 59, 1792756860))
        self.assertIs(self.client.last_response, info)
        req = self.api.requests[-1]
        self.assertEqual(req.headers["authorization"], f"Bearer {KEY}")
        self.assertTrue(req.headers["user-agent"].startswith("blockmetric-python/"))

    def test_parameters_snake_camel_lists_bools_paths(self) -> None:
        for p in ["/liquidations", "/whales", "/radar/events", "/liqmap/BTC", "/heatmap/xyz%3ATSLA", "/wallets/0xabc"]:
            self.api.routes[p] = lambda f, r: (200, {}, envelope([]))
        self.client.liquidations(since_minutes=60, limit=5, venue="binance")
        self.assertEqual(self.api.requests[-1].query, {"sinceMinutes": "60", "limit": "5", "venue": "binance"})
        self.client.call("liquidations", sinceMinutes=5)
        self.assertEqual(self.api.requests[-1].query, {"sinceMinutes": "5"})
        self.client.whales(labelled=True, sort="pnl")
        self.assertEqual(self.api.requests[-1].query, {"labelled": "true", "sort": "pnl"})
        self.client.radar_events(kinds=["hack", "depeg"], min_severity=2)
        self.assertEqual(self.api.requests[-1].query, {"kinds": "hack,depeg", "minSeverity": "2"})
        self.client.liqmap("BTC")
        with self.assertWarns(DeprecationWarning):
            self.client.heatmap("xyz:TSLA", hours=24, step_minutes=60)
        self.assertEqual(self.api.requests[-1].query, {"hours": "24", "stepMinutes": "60"})
        self.client.wallet("0xabc", limit=3)
        with self.assertRaises(TypeError):
            self.client.liquidations(nope=1)
        with self.assertRaises(BlockmetricError):
            self.client.liqmap("")

    def test_every_operation_has_a_method(self) -> None:
        for name in blockmetric.OPERATIONS:
            self.assertTrue(callable(getattr(self.client, name, None)), name)

    def test_etag_cache_serves_304_from_memory(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            if r.headers.get("if-none-match") == '"v1"':
                return 304, {"ETag": '"v1"'}, ""
            return 200, {"ETag": '"v1"'}, envelope([{"coin": "BTC"}])

        self.api.routes["/coins"] = route
        c = Blockmetric(api_key=KEY, base_url=self.api.base_url, etag_cache=True)
        first = c.coins()
        second = c.coins()
        self.assertEqual(first, second)
        self.assertFalse(first.last_response.not_modified)
        self.assertTrue(second.last_response.not_modified)
        self.assertEqual(second.last_response.status, 304)
        self.assertEqual(self.api.requests[-1].headers.get("if-none-match"), '"v1"')

    def test_retries_429_with_retry_after(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            if f.counters["/funding"] == 1:
                status, headers, body = error("rate_limited", "Rate limit of 60 requests per minute exceeded.", 429)
                return status, {"Retry-After": "0"}, body
            return 200, {}, envelope({"ok": True})

        self.api.routes["/funding"] = route
        self.assertEqual(self.client.funding()["data"], {"ok": True})
        self.assertEqual(self.api.counters["/funding"], 2)

    def test_long_retry_after_fails_fast(self) -> None:
        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            status, headers, body = error("daily_limit_exceeded", "Daily limit reached.", 429)
            return status, {"Retry-After": "3600"}, body

        self.api.routes["/funding"] = route
        t0 = time.time()
        with self.assertRaises(BlockmetricError) as cm:
            self.client.funding()
        self.assertLess(time.time() - t0, 2)
        e = cm.exception
        self.assertEqual((e.code, e.status, e.retry_after, e.is_rate_limit, e.retryable), ("daily_limit_exceeded", 429, 3600.0, True, True))
        self.assertEqual(self.api.counters["/funding"], 1)

    def test_retries_5xx_with_backoff_then_gives_up(self) -> None:
        self.api.routes["/funding"] = lambda f, r: error("internal_error", "Internal error.", 500)
        with mock.patch.object(blockmetric.client, "_backoff", lambda attempt: 0.0):
            with self.assertRaises(BlockmetricError) as cm:
                Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=2).funding()
        self.assertEqual(cm.exception.code, "internal_error")
        self.assertEqual(self.api.counters["/funding"], 3)

    def test_4xx_is_not_retried_and_carries_details(self) -> None:
        self.api.routes["/markets"] = lambda f, r: error("invalid_param", '"venue" must be one of: hyperliquid, binance, bybit, okx.', 400)
        with self.assertRaises(BlockmetricError) as cm:
            self.client.markets(venue="nope")
        e = cm.exception
        self.assertEqual((e.code, e.status, e.request_id, e.doc_url, e.retryable), ("invalid_param", 400, "req_" + "e" * 24, "http://fake/developers/errors#invalid_param", False))
        self.assertIn("venue", str(e))
        self.assertEqual(self.api.counters["/markets"], 1)
        bad = Blockmetric(api_key="bm_live_" + "B" * 43, base_url=self.api.base_url)
        with self.assertRaises(BlockmetricError) as cm2:
            bad.markets()
        self.assertEqual((cm2.exception.code, cm2.exception.status), ("unauthorized", 401))

    def test_invalid_json_timeout_and_network_errors(self) -> None:
        self.api.routes["/coins"] = lambda f, r: (200, {}, "<html>oops</html>")
        with self.assertRaises(BlockmetricError) as cm:
            self.client.coins()
        self.assertEqual(cm.exception.code, "invalid_response")

        def slow(f: FakeApi, r):  # type: ignore[no-untyped-def]
            time.sleep(1.0)
            return 200, {}, envelope([])

        self.api.routes["/funding"] = slow
        with self.assertRaises(BlockmetricError) as cm2:
            Blockmetric(api_key=KEY, base_url=self.api.base_url, timeout=0.2, max_retries=0).funding()
        self.assertEqual(cm2.exception.code, "timeout")
        self.assertTrue(cm2.exception.retryable)
        with self.assertRaises(BlockmetricError) as cm3:
            Blockmetric(api_key=KEY, base_url="http://127.0.0.1:9/api/v1", max_retries=0, timeout=2).funding()
        self.assertIn(cm3.exception.code, ("network_error", "timeout"))

    def test_paginate_follows_next_cursor(self) -> None:
        pages = {None: ([{"id": 3}, {"id": 2}], "c1"), "c1": ([{"id": 1}], None)}

        def route(f: FakeApi, r):  # type: ignore[no-untyped-def]
            data, nxt = pages[r.query.get("cursor")]
            return 200, {}, envelope(data, next_cursor=nxt)

        self.api.routes["/liquidations"] = route
        items = list(self.client.paginate("liquidations", since_minutes=600, limit=2))
        self.assertEqual([i["id"] for i in items], [3, 2, 1])
        self.assertEqual(self.api.requests[-1].query, {"sinceMinutes": "600", "limit": "2", "cursor": "c1"})
        self.assertEqual(len(list(self.client.paginate("liquidations", max_pages=1))), 2)
        with self.assertRaises(ValueError):
            list(self.client.paginate("markets"))

    def test_paginate_trader_rows(self) -> None:
        pages = {None: ({"rows": [{"rank": 1}, {"rank": 2}], "total": 3}, "o2"), "o2": ({"rows": [{"rank": 3}], "total": 3}, None)}
        self.api.routes["/traders"] = lambda f, r: (200, {}, envelope(pages[r.query.get("cursor")][0], next_cursor=pages[r.query.get("cursor")][1]))
        self.assertEqual([i["rank"] for i in self.client.paginate("traders", limit=2)], [1, 2, 3])

    def test_redirects_are_refused_and_the_key_stays_home(self) -> None:
        """A redirecting base URL must not carry the key to the redirect target."""
        with FakeApi() as other:
            other.routes["/markets"] = lambda f, r: (200, {}, envelope([]))
            self.api.routes["/markets"] = lambda f, r: (302, {"Location": other.base_url + "/markets"}, "")
            with self.assertRaises(BlockmetricError) as cm:
                Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=0).markets()
            self.assertEqual(cm.exception.code, "invalid_response")
            self.assertEqual(cm.exception.status, 302)
            self.assertIn("redirect", cm.exception.message)
            self.assertEqual(other.requests, [])

    def test_status_needs_no_key(self) -> None:
        self.api.routes["/status"] = lambda f, r: (200, {}, {"data": {"status": "operational", "apiVersion": "1.1.0"}, "meta": {"updatedAt": None, "source": "blockmetric"}})
        res = Blockmetric(base_url=self.api.base_url).status()
        self.assertEqual(res["data"]["status"], "operational")
        self.assertNotIn("authorization", self.api.requests[-1].headers)


if __name__ == "__main__":
    unittest.main()
