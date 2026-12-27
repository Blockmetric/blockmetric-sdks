"""SDK 0.6.0: keyless mode (no key), the client-side limiter, Retry-After and retry caps, error texts."""

import io
import os
import sys
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import blockmetric  # noqa: E402
from blockmetric import (  # noqa: E402
    KEY_URL,
    KEYLESS_FOLLOW_INTERVAL,
    KEYLESS_FOLLOW_MIN_INTERVAL,
    KEYLESS_MAX_PAGES,
    KEYLESS_REQUESTS_PER_MINUTE,
    MAX_RETRIES_CAP,
    PUBLIC_PER_DAY,
    PUBLIC_PER_MINUTE,
    Blockmetric,
    BlockmetricError,
    RollingLimiter,
    __version__,
    wait_seconds,
)
from blockmetric.client import reset_hints  # noqa: E402
from fake_api import KEY, FakeApi, envelope, error  # noqa: E402


class KeylessTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        os.environ.pop("BLOCKMETRIC_API_KEY", None)
        os.environ.pop("BLOCKMETRIC_BASE_URL", None)
        reset_hints()
        self.api = FakeApi().__enter__()
        self.api.routes["/markets"] = lambda f, r: (200, {}, envelope([]))
        self.sleeps: list = []
        self.sleep = mock.patch.object(blockmetric.client.time, "sleep", side_effect=self.sleeps.append)

    def tearDown(self) -> None:
        self.api.__exit__(None)
        self.env.stop()

    def client(self, **kw):  # type: ignore[no-untyped-def]
        kw.setdefault("hints", False)
        return Blockmetric(base_url=self.api.base_url, **kw)

    # ---- headers and modes -------------------------------------------------------------------------------------------

    def test_numbers_and_version(self) -> None:
        self.assertEqual(__version__, "0.9.0")
        self.assertEqual(KEYLESS_REQUESTS_PER_MINUTE, PUBLIC_PER_MINUTE - 1)
        self.assertLessEqual(KEYLESS_FOLLOW_MIN_INTERVAL, KEYLESS_FOLLOW_INTERVAL)

    def test_keyless_headers_and_one_hint(self) -> None:
        hints = []
        c = Blockmetric(base_url=self.api.base_url, on_hint=lambda m, kind: hints.append((kind, m)))
        self.assertTrue(c.keyless)
        self.assertIn("keyless", repr(c))
        res = c.markets()
        c.markets()
        req = self.api.requests[0]
        self.assertEqual(req.headers["x-blockmetric-access"], "public")
        self.assertNotIn("authorization", req.headers)
        self.assertTrue(req.headers["user-agent"].startswith(f"blockmetric-python/{__version__} (keyless; api "))
        self.assertTrue(res.last_response.keyless)
        self.assertEqual([k for k, _ in hints], ["keyless"])
        self.assertIn(f"{PUBLIC_PER_MINUTE} requests per minute, {PUBLIC_PER_DAY} per day per IP address, 24 h of history", hints[0][1])
        self.assertIn(KEY_URL, hints[0][1])

    def test_default_hint_on_stderr_once_and_silent_modes(self) -> None:
        with mock.patch("sys.stderr", new=io.StringIO()) as err:
            Blockmetric(base_url=self.api.base_url, public_access=True).markets()
            Blockmetric(base_url=self.api.base_url, hints=False).markets()
            self.assertEqual(err.getvalue(), "")
            Blockmetric(base_url=self.api.base_url).markets()
            Blockmetric(base_url=self.api.base_url).markets()
        self.assertEqual(err.getvalue().count("[blockmetric] No API key: using keyless access"), 1)

    def test_a_key_always_wins(self) -> None:
        c = Blockmetric(api_key=KEY, base_url=self.api.base_url, public_access=True)
        res = c.markets()
        req = self.api.requests[0]
        self.assertFalse(c.keyless)
        self.assertEqual(req.headers["authorization"], f"Bearer {KEY}")
        self.assertNotIn("x-blockmetric-access", req.headers)
        self.assertNotIn("keyless", req.headers["user-agent"])
        self.assertFalse(res.last_response.keyless)

    def test_stream_needs_a_key(self) -> None:
        with self.assertRaises(BlockmetricError) as cm:
            next(self.client().stream())
        self.assertEqual((cm.exception.code, cm.exception.keyless), ("plan_required", True))
        self.assertIn(KEY_URL, cm.exception.message)
        self.assertEqual(self.api.requests, [])

    # ---- limiter -----------------------------------------------------------------------------------------------------

    def test_rolling_limiter(self) -> None:
        now = [1_000_000.0]
        lim = RollingLimiter(3, 60.0, now=lambda: now[0])
        self.assertEqual([lim.reserve(), lim.reserve(), lim.reserve()], [0, 0, 0])
        self.assertEqual(lim.reserve(), 60.0)
        self.assertEqual(lim.reserve(), 60.0)
        now[0] += 30.0
        self.assertEqual(lim.reserve(), 30.0)
        self.assertEqual(lim.reserve(), 90.0)
        held = RollingLimiter(3, 60.0, now=lambda: now[0])
        held.hold(now[0] + 5.0)
        self.assertEqual(held.reserve(), 5.0)

    def test_a_loop_is_paced_under_the_minute_limit(self) -> None:
        hints = []
        c = Blockmetric(base_url=self.api.base_url, on_hint=lambda m, kind: hints.append(kind))
        with self.sleep:
            for _ in range(KEYLESS_REQUESTS_PER_MINUTE + 2):
                c.markets()
        # The first calls go out at once; each call beyond them waits for the window (time does not pass in this test).
        self.assertEqual(len(self.sleeps), 2)
        self.assertTrue(all(55.0 < s <= 60.0 for s in self.sleeps), self.sleeps)
        self.assertLess(KEYLESS_REQUESTS_PER_MINUTE, PUBLIC_PER_MINUTE)
        self.assertEqual(hints, ["keyless", "pacing"])

    def test_pace_option_is_capped_and_keys_are_not_paced(self) -> None:
        greedy = self.client(keyless_requests_per_minute=1000)
        self.assertEqual(greedy._limiter.max, PUBLIC_PER_MINUTE)  # type: ignore[union-attr]
        self.assertEqual(self.client(keyless_requests_per_minute=2)._limiter.max, 2)  # type: ignore[union-attr]
        keyed = Blockmetric(api_key=KEY, base_url=self.api.base_url)
        with self.sleep:
            for _ in range(25):
                keyed.markets()
        self.assertEqual(self.sleeps, [])

    def test_remaining_zero_holds_the_next_call(self) -> None:
        reset = int(time.time()) + 20
        self.api.routes["/markets"] = lambda f, r: (200, {"X-RateLimit-Remaining": "0", "X-RateLimit-Reset": str(reset)}, envelope([]))
        c = self.client()
        with self.sleep:
            c.markets()
            c.markets()
        self.assertEqual(len(self.sleeps), 1)
        self.assertTrue(17.0 < self.sleeps[0] <= 20.0, self.sleeps)

    # ---- retries -----------------------------------------------------------------------------------------------------

    def test_wait_seconds(self) -> None:
        now = 1_800_000_000.0
        self.assertEqual(wait_seconds(429, {"retry-after": "7", "x-ratelimit-remaining": "0", "x-ratelimit-reset": str(int(now) + 30)}, now), 7.0)
        self.assertEqual(wait_seconds(503, {"retry-after": "3"}, now), 3.0)
        self.assertEqual(wait_seconds(429, {"x-ratelimit-remaining": "0", "x-ratelimit-reset": str(int(now) + 30)}, now), 30.0)
        self.assertEqual(wait_seconds(429, {"ratelimit": '"minute";r=0;t=12, "day";r=250;t=43200'}, now), 12.0)
        self.assertEqual(wait_seconds(429, {"ratelimit": '"minute";r=4;t=12, "day";r=0;t=43200'}, now), 43200.0)
        self.assertIsNone(wait_seconds(429, {}, now))
        self.assertIsNone(wait_seconds(503, {"x-ratelimit-remaining": "0", "x-ratelimit-reset": str(int(now) + 30)}, now))

    def test_retry_after_is_honoured_on_429_and_503(self) -> None:
        def flaky(f, r):  # type: ignore[no-untyped-def]
            n = f.counters["/markets"]
            if n == 1:
                return 429, {"Retry-After": "5"}, error("rate_limited", "slow down", 429)[2]
            if n == 2:
                return 503, {"Retry-After": "2"}, error("service_busy", "busy", 503)[2]
            return 200, {}, envelope([])

        self.api.routes["/markets"] = flaky
        with self.sleep:
            Blockmetric(api_key=KEY, base_url=self.api.base_url).markets()
        self.assertEqual(self.api.counters["/markets"], 3)
        self.assertTrue(5.0 <= self.sleeps[0] <= 5.25 and 2.0 <= self.sleeps[1] <= 2.25, self.sleeps)

    def test_ratelimit_header_sets_the_wait_without_retry_after(self) -> None:
        def flaky(f, r):  # type: ignore[no-untyped-def]
            if f.counters["/markets"] == 1:
                return 429, {"RateLimit": '"minute";r=0;t=9', "X-RateLimit-Remaining": "0", "X-RateLimit-Reset": ""}, error("rate_limited", "slow down", 429)[2]
            return 200, {}, envelope([])

        self.api.routes["/markets"] = flaky
        with self.sleep:
            Blockmetric(api_key=KEY, base_url=self.api.base_url).markets()
        self.assertTrue(9.0 <= self.sleeps[0] <= 9.25, self.sleeps)

    def test_hard_cap_on_retries_and_backoff_with_jitter(self) -> None:
        self.api.routes["/markets"] = lambda f, r: error("internal_error", "x", 500)
        c = Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=50, max_retry_total=600.0)
        self.assertEqual(c.max_retries, MAX_RETRIES_CAP)
        with self.sleep, self.assertRaises(BlockmetricError):
            c.markets()
        self.assertEqual(self.api.counters["/markets"], 1 + MAX_RETRIES_CAP)
        base = [0.5, 1, 2, 4, 8, 8, 8, 8, 8, 8]
        for got, want in zip(self.sleeps, base):
            self.assertTrue(want * 0.75 <= got <= want * 1.25, (got, want))

    def test_cap_on_the_total_wait(self) -> None:
        self.api.routes["/markets"] = lambda f, r: (429, {"Retry-After": "1"}, error("rate_limited", "slow down", 429)[2])
        with self.sleep, self.assertRaises(BlockmetricError) as cm:
            Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=8, max_retry_total=2.6).markets()
        self.assertEqual(cm.exception.code, "rate_limited")
        self.assertEqual(self.api.counters["/markets"], 3)  # two waits of 1 s fit into 2.6 s, the third does not

    def test_other_4xx_are_never_retried(self) -> None:
        for status in (400, 401, 403, 404, 409, 422):
            self.api.counters.clear()
            self.api.routes["/markets"] = lambda f, r, s=status: (s, {"Retry-After": "1"}, {"error": {"code": "invalid_param", "message": "no", "doc_url": "d", "request_id": "r", "retryable": True}})
            with self.sleep, self.assertRaises(BlockmetricError) as cm:
                Blockmetric(api_key=KEY, base_url=self.api.base_url).markets()
            self.assertEqual((cm.exception.status, cm.exception.retryable, self.api.counters["/markets"]), (status, False, 1))
        self.assertEqual(self.sleeps, [])

    # ---- errors, warnings, pages, follow -----------------------------------------------------------------------------

    def test_plan_required_names_the_free_key(self) -> None:
        self.api.routes["/heatmap/ETH"] = lambda f, r: error("plan_required", "tf=5m needs Pro or an API plan.", 403)
        with self.assertRaises(BlockmetricError) as cm:
            self.client().heatmap("ETH", tf="5m")
        e = cm.exception
        self.assertEqual((e.code, e.status, e.keyless, e.retryable), ("plan_required", 403, True, False))
        self.assertTrue(e.message.startswith("tf=5m needs Pro or an API plan. This data needs a paid plan "))
        self.assertIn("a free key does not open it. This call was made without an API key (keyless access: free-tier data, 24 h of history)", e.message)
        self.assertNotIn("Create a free key", e.message)
        with self.assertRaises(BlockmetricError) as keyed:
            Blockmetric(api_key=KEY, base_url=self.api.base_url).heatmap("ETH", tf="5m")
        self.assertEqual((keyed.exception.message, keyed.exception.keyless), ("tf=5m needs Pro or an API plan.", False))

    def test_daily_limit_is_not_asked_again(self) -> None:
        self.api.routes["/markets"] = lambda f, r: (429, {"Retry-After": "40000"}, error("daily_limit_exceeded", "Daily public limit reached.", 429)[2])
        self.api.routes["/funding"] = lambda f, r: (200, {}, envelope([]))
        c = self.client()
        with self.sleep, self.assertRaises(BlockmetricError) as cm:
            c.markets()
        e = cm.exception
        self.assertEqual((e.code, e.status, e.retry_after, e.keyless), ("daily_limit_exceeded", 429, 40000.0, True))
        self.assertIn(f"keyless access: {PUBLIC_PER_MINUTE} requests per minute, {PUBLIC_PER_DAY} per day per IP address, 24 h of history", e.message)
        self.assertIn(KEY_URL, e.message)
        with self.assertRaises(BlockmetricError) as again:
            c.funding()
        self.assertEqual(again.exception.code, "daily_limit_exceeded")
        self.assertIn("not sent again", again.exception.message)
        self.assertEqual(len(self.api.requests), 1)
        self.assertEqual(self.sleeps, [])

    def test_warnings_and_history_on_last_response(self) -> None:
        cut = {"code": "history", "param": "from", "message": "from was moved to the start of the 24 h history window."}
        meta = {**envelope([])["meta"], "access": {"historyDays": 1, "historyFrom": "2026-11-17T12:00:00Z"}, "warnings": [cut]}
        self.api.routes["/liquidations"] = lambda f, r: (200, {}, {"data": [], "meta": meta})
        hints = []
        c = Blockmetric(base_url=self.api.base_url, public_access=True, on_hint=lambda m, kind: hints.append((kind, m)))
        res = c.liquidations(**{"from": "2026-10-01T00:00:00Z"})
        c.liquidations(**{"from": "2026-10-01T00:00:00Z"})
        self.assertEqual((res.last_response.warnings, res.last_response.history_days), ([cut], 1))
        self.assertEqual([k for k, _ in hints], ["history"])
        self.assertTrue(hints[0][1].startswith("Keyless mode reads 24 h of history: a request was cut to it (from was moved"))
        plain = c.markets()
        self.assertEqual((plain.last_response.warnings, plain.last_response.history_days), ([], None))

    def test_page_cap(self) -> None:
        self.api.routes["/liquidations"] = lambda f, r: (200, {}, envelope([{"id": f.counters["/liquidations"]}], next_cursor="more"))
        hints = []
        c = Blockmetric(base_url=self.api.base_url, public_access=True, keyless_requests_per_minute=PUBLIC_PER_MINUTE, on_hint=lambda m, kind: hints.append(kind))
        self.assertEqual(len(list(c.paginate("liquidations"))), KEYLESS_MAX_PAGES)
        self.assertEqual(self.api.counters["/liquidations"], KEYLESS_MAX_PAGES)
        self.assertEqual(hints, ["pages"])
        self.api.counters.clear()
        with self.sleep:
            self.assertEqual(len(list(self.client().pages("liquidations", max_pages=7))), 7)
        self.api.counters.clear()
        keyed = Blockmetric(api_key=KEY, base_url=self.api.base_url)
        for n, _ in enumerate(keyed.pages("liquidations"), 1):
            if n == 25:
                break
        self.assertEqual(self.api.counters["/liquidations"], 25)

    def test_follow_polls_slowly_and_ends_when_the_day_is_used_up(self) -> None:
        def feed(f, r):  # type: ignore[no-untyped-def]
            n = f.counters["/liquidations"]
            if n == 1:
                return 200, {}, envelope([{"id": 5}], next_cursor="more")
            if n == 2:
                return 200, {}, {"data": [{"id": 6}], "meta": {**envelope([])["meta"], "nextAfter": 6}}
            return 429, {"Retry-After": "30000"}, error("daily_limit_exceeded", "Daily public limit reached.", 429)[2]

        self.api.routes["/liquidations"] = feed
        seen, errors = [], []
        with self.sleep, self.assertRaises(BlockmetricError) as cm:
            for item in self.client().follow("liquidations", interval=1, on_error=errors.append):
                seen.append(item)
        self.assertEqual((cm.exception.code, seen, errors), ("daily_limit_exceeded", [{"id": 6}], []))
        self.assertEqual(self.api.counters["/liquidations"], 3)
        # An interval below the keyless minimum is raised to it; one page per poll.
        self.assertEqual(self.sleeps, [float(KEYLESS_FOLLOW_MIN_INTERVAL)] * 2)

    def test_keyed_follow_pauses_until_the_reset_after_the_daily_limit(self) -> None:
        """With a key the loop waits for the reset the server gave instead of a 429 every interval."""

        def feed(f, r):  # type: ignore[no-untyped-def]
            n = f.counters["/radar/events"]
            if n == 1:
                return 200, {}, envelope([{"id": 1}], next_cursor=None)
            if n == 2:
                return 429, {"Retry-After": "7200"}, {"error": {**error("daily_limit_exceeded", "Daily limit reached.", 429)[2]["error"], "retryable": True}}
            return 200, {}, envelope([{"id": 2}, {"id": 1}], next_cursor=None)

        self.api.routes["/radar/events"] = feed
        seen, errors = [], []
        with self.sleep, mock.patch.object(blockmetric.client.random, "random", return_value=0.0):
            for item in self.client(api_key=KEY, max_retries=0).follow("radar_events", interval=1, on_error=errors.append):
                seen.append(item)
                break
        self.assertEqual(([e.code for e in errors], seen), (["daily_limit_exceeded"], [{"id": 2}]))
        # Before: [1.0, 1.0] (the next 429 one interval later). Now the second pause is the server's reset.
        self.assertEqual(self.sleeps, [1.0, 7200.0])

    def test_keyless_follow_ends_on_key_required_and_sends_nothing_more_today(self) -> None:
        """401 key_required ends a keyless follow(); the same client sends no request again that UTC day."""
        self.api.routes["/radar/events"] = lambda f, r: error("key_required", "An API key is required.", 401)
        c = self.client()
        with self.sleep, self.assertRaises(BlockmetricError) as cm:
            for _ in c.follow("radar_events", interval=60):
                pass
        self.assertEqual(cm.exception.code, "key_required")
        with self.assertRaises(BlockmetricError) as local:
            c.radar_events()
        self.assertEqual(local.exception.code, "key_required")
        self.assertEqual(self.api.counters["/radar/events"], 1)


if __name__ == "__main__":
    unittest.main()
