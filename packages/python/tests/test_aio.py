"""SDK 0.7.0: AsyncBlockmetric (threads under the hood) against the local fake API."""

import asyncio
import inspect
import json
import os
import sys
import threading
import time
import unittest
import warnings
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import blockmetric  # noqa: E402
from blockmetric import AsyncBlockmetric, Blockmetric, LivePrices, NotFoundError, RateLimitError  # noqa: E402
from fake_api import KEY, FakeApi, envelope, error  # noqa: E402

HERE = os.path.abspath(__file__)


def ev(i: int) -> str:
    env = {"id": f"evt_{i}", "type": "big_liquidation", "created": 1792756800 + i, "data": {"id": i, "title": f"Event {i}"}}
    return f"id: {i}\ndata: {json.dumps(env)}\n\n"


def aio_threads() -> int:
    return sum(1 for t in threading.enumerate() if t.name.startswith("blockmetric-aio") and t.is_alive())


async def wait_for(check, timeout: float = 3.0) -> bool:  # type: ignore[no-untyped-def]
    end = time.monotonic() + timeout
    while time.monotonic() < end:
        if check():
            return True
        await asyncio.sleep(0.02)
    return check()


class ParityTest(unittest.TestCase):
    def test_every_public_method_with_the_same_signature(self) -> None:
        sync_names = [n for n, v in inspect.getmembers(Blockmetric) if not n.startswith("_") and callable(v) and n != "close"]
        self.assertIn("live_prices", sync_names)
        self.assertIn("prices", sync_names)
        for name in sync_names + ["__init__"]:
            with self.subTest(name=name):
                a = getattr(AsyncBlockmetric, name, None)
                self.assertIsNotNone(a, f"AsyncBlockmetric.{name} is missing")
                self.assertEqual(list(inspect.signature(getattr(Blockmetric, name)).parameters.values()), list(inspect.signature(a).parameters.values()))
                if name != "__init__":  # documented on the class
                    self.assertTrue((a.__doc__ or "").strip(), f"AsyncBlockmetric.{name} has no docstring")
        for name in blockmetric.OPERATIONS:
            with self.subTest(op=name):
                fn = getattr(AsyncBlockmetric, name)
                self.assertTrue(inspect.iscoroutinefunction(fn), name)
                self.assertEqual(fn.__doc__, getattr(Blockmetric, name).__doc__)  # the same documentation in the editor
        for name in ("pages", "paginate", "follow", "stream", "live_prices"):
            self.assertFalse(inspect.iscoroutinefunction(getattr(AsyncBlockmetric, name)), name)  # async iterators
        self.assertIs(AsyncBlockmetric.webhooks, blockmetric.webhooks)


class AsyncClientTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        os.environ.pop("BLOCKMETRIC_API_KEY", None)
        os.environ.pop("BLOCKMETRIC_BASE_URL", None)
        self.api = FakeApi().__enter__()

    def tearDown(self) -> None:
        self.api.__exit__(None)
        self.env.stop()

    async def test_calls_in_parallel_with_typed_errors(self) -> None:
        def slow(f, r):  # type: ignore[no-untyped-def]
            time.sleep(0.3)
            return 200, {}, envelope([{"coin": r.query.get("coin")}])

        self.api.routes["/markets"] = slow
        self.api.routes["/prices"] = lambda f, r: (200, {}, envelope([{"coin": "BTC", "venue": "hyperliquid", "price": 1.0, "ts": "t", "ageSec": 0, "stale": False}]))
        self.api.routes["/status"] = lambda f, r: (200, {}, {"data": {"status": "operational"}, "meta": {"updatedAt": None, "source": "blockmetric"}})
        async with AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=0) as bm:
            t0 = time.monotonic()
            results = await asyncio.gather(*(bm.markets(coin=c) for c in ("BTC", "ETH", "SOL", "HYPE")))
            self.assertLess(time.monotonic() - t0, 1.0)  # four 0.3 s calls at once, not one after the other
            self.assertEqual([r["data"][0]["coin"] for r in results], ["BTC", "ETH", "SOL", "HYPE"])
            self.assertEqual(results[0].last_response.status, 200)
            self.assertEqual((await bm.prices(coin="BTC"))["data"][0]["price"], 1.0)
            self.assertEqual((await bm.status())["data"]["status"], "operational")
            self.assertEqual((await bm.call("markets", coin="X"))["data"], [{"coin": "X"}])
            self.assertIsNotNone(bm.last_response)
            self.api.routes["/coins"] = lambda f, r: error("not_found", "Unknown coin.", 404)
            with self.assertRaises(NotFoundError):
                await bm.coins(coin="NOPE")
            self.api.routes["/funding"] = lambda f, r: (429, {"Retry-After": "3600"}, error("daily_limit_exceeded", "Daily limit.", 429)[2])
            with self.assertRaises(RateLimitError):
                await bm.funding()
            self.api.routes["/markets"] = lambda f, r: (200, {"Content-Type": "text/csv"}, "coin\nBTC\n")
            self.assertEqual(await bm.text("markets", fields=["coin"]), "coin\nBTC\n")
        self.assertEqual(bm.client._pool.open_connections(), 0)

    async def test_deprecations_point_at_the_awaiting_line(self) -> None:
        self.api.routes["/whales/feed"] = lambda f, r: (200, {}, envelope([]))
        self.api.routes["/heatmap/BTC"] = lambda f, r: (200, {}, envelope({}))
        bm = AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url)
        with self.assertWarns(DeprecationWarning) as cm:
            await bm.whale_feed(since="2026-11-01T00:00:00Z")
        self.assertEqual(os.path.abspath(cm.filename), HERE)
        self.assertEqual(self.api.requests[-1].query, {"from": "2026-11-01T00:00:00Z"})
        with warnings.catch_warnings(record=True) as caught:
            warnings.simplefilter("always")
            await bm.heatmap("BTC", tf="1h", step_minutes=60)
        self.assertEqual([os.path.abspath(w.filename) for w in caught], [HERE])  # once, from here, not from the thread
        with self.assertRaises(TypeError):
            await bm.whale_feed(since="a", from_="b")
        await bm.aclose()

    async def test_paginate_fetches_only_what_is_asked(self) -> None:
        pages = {None: ([{"id": 3}, {"id": 2}], "c1"), "c1": ([{"id": 1}], "c2"), "c2": ([{"id": 0}], None)}
        self.api.routes["/liquidations"] = lambda f, r: (200, {}, envelope(pages[r.query.get("cursor")][0], next_cursor=pages[r.query.get("cursor")][1]))
        bm = AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url)
        seen = []
        agen = bm.paginate("liquidations", coin="BTC", limit=2)
        async for item in agen:
            seen.append(item["id"])
            if len(seen) == 3:
                break
        await agen.aclose()  # type: ignore[attr-defined]
        self.assertEqual(seen, [3, 2, 1])
        self.assertEqual(self.api.counters["/liquidations"], 2)  # the third page was never requested
        full = [p["meta"]["nextCursor"] async for p in bm.pages("liquidations")]
        self.assertEqual(full, ["c1", "c2", None])
        self.assertTrue(await wait_for(lambda: aio_threads() == 0))
        await bm.aclose()

    async def test_stream_stops_promptly_and_leaves_no_thread(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse([ev(1)], hold=10.0)  # then only heartbeats for 10 s
        bm = AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url)
        agen = bm.stream(kinds="big_liquidation")
        async for env in agen:
            self.assertEqual(env["id"], "evt_1")
            break
        t0 = time.monotonic()
        await agen.aclose()  # type: ignore[attr-defined]
        self.assertTrue(await wait_for(lambda: aio_threads() == 0))
        self.assertLess(time.monotonic() - t0, 2.0)

        # A task cancelled while it waits for the next event: the blocking read is interrupted at once.
        got: list = []

        async def consume() -> None:
            async for env in bm.stream():
                got.append(env["id"])

        task = asyncio.ensure_future(consume())
        self.assertTrue(await wait_for(lambda: len(got) == 1))
        t0 = time.monotonic()
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertTrue(await wait_for(lambda: aio_threads() == 0))
        self.assertLess(time.monotonic() - t0, 2.0)
        await bm.aclose()

    async def test_aclose_and_stop_event_end_open_iterators(self) -> None:
        self.api.routes["/stream"] = lambda f, r: r.sse([ev(1)], hold=10.0)
        stop = threading.Event()
        bm = AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url)
        items: list = []

        async def consume() -> None:
            async for env in bm.stream(stop_event=stop):
                items.append(env)

        task = asyncio.ensure_future(consume())
        self.assertTrue(await wait_for(lambda: len(items) == 1))
        stop.set()  # the caller's own event ends the loop
        await asyncio.wait_for(task, 3.0)
        task = asyncio.ensure_future(consume())
        await asyncio.sleep(0.1)
        self.assertTrue(task.done())  # the event is still set: ends at once
        stop.clear()
        task = asyncio.ensure_future(consume())
        self.assertTrue(await wait_for(lambda: len(items) == 2))
        await bm.aclose()  # stops it as well
        await asyncio.wait_for(task, 3.0)
        self.assertFalse(stop.is_set())  # the client never sets the caller's event
        self.assertTrue(await wait_for(lambda: aio_threads() == 0))

    async def test_live_prices(self) -> None:
        def frame(ms: int, kind: str, prices: list) -> str:
            env = {"id": f"prc_{ms}", "type": f"prices.{kind}", "created": 1, "createdAt": "2026-11-28T12:00:00.000Z", "data": {"feed": "live", "count": len(prices), "prices": prices, "removed": []}}
            return f"id: {ms}\ndata: {json.dumps(env)}\n\n"

        row = lambda c, p: {"coin": c, "venue": "hyperliquid", "price": p, "ts": "2026-11-28T12:00:00.000Z", "ageSec": 0}  # noqa: E731
        self.api.routes["/stream"] = lambda f, r: r.sse([frame(1, "snapshot", [row("BTC", 1.0)]), frame(2, "update", [row("ETH", 2.0)])], hold=5.0)
        async with AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url) as bm:
            states = []
            async for state in bm.live_prices("BTC,ETH"):
                states.append(state)
                if len(states) == 2:
                    break
        self.assertIsInstance(states[0], LivePrices)
        self.assertEqual(sorted(states[1].prices), ["BTC", "ETH"])
        self.assertEqual(self.api.requests[-1].query, {"channel": "prices", "coin": "BTC,ETH"})


if __name__ == "__main__":
    unittest.main()
