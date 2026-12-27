"""SDK 0.6.1: to_frame() (pandas, optional), python -m blockmetric, venue / coin / limit on the market methods."""

import io
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import Blockmetric, __version__, to_frame  # noqa: E402
from blockmetric.cli import _names, main  # noqa: E402
from blockmetric.frames import rows_of  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402

try:
    import pandas as pd  # noqa: F401

    HAVE_PANDAS = True
except ImportError:  # pragma: no cover
    HAVE_PANDAS = False

POINTS = [
    {"t": "2026-11-18T10:00:00.000Z", "mark": 100.5, "fundingHourly": 0.0000125, "openInterestUsd": 1e9, "openInterestUnit": "USD", "longShortRatio": 1.2, "closed": True},
    {"t": "2026-11-18T11:00:00.000Z", "mark": None, "fundingHourly": None, "openInterestUsd": 7e8, "openInterestUnit": "USDT", "longShortRatio": None, "closed": True},
]
HISTORY = {"coin": "BTC", "venue": "bybit", "tf": "1h", "dex": None, "oracleSetBy": None, "points": POINTS}
FUNDING = [{"coin": "BTC", "byVenue": {"hyperliquid": {"fundingApr": 0.1, "updatedAt": "2026-11-18T11:00:00.000Z"}, "bybit": {"fundingApr": -0.02, "updatedAt": "2026-11-18T11:00:00.000Z"}}, "aprSpread": 0.12}]


class RowsTest(unittest.TestCase):
    def test_rows_of_finds_the_row_list(self) -> None:
        self.assertEqual(rows_of(envelope([{"a": 1}])), [{"a": 1}])
        self.assertEqual(rows_of(envelope(HISTORY)), POINTS)
        self.assertEqual(rows_of(HISTORY), POINTS)
        self.assertEqual(rows_of([{"a": 1}]), [{"a": 1}])
        self.assertEqual(rows_of({"data": {"x": 1, "hours": [{"h": 1}]}}), [{"h": 1}])
        self.assertEqual(rows_of({"data": {"a": [{"x": 1}], "b": [{"y": 2}]}}, "b"), [{"y": 2}])
        with self.assertRaises(ValueError):
            rows_of({"data": {"a": [{"x": 1}], "b": [{"y": 2}]}})
        with self.assertRaises(ValueError):
            rows_of({"data": {"a": 1}}, "nope")
        with self.assertRaises(ValueError):
            rows_of({"data": 5})


@unittest.skipUnless(HAVE_PANDAS, "pandas is not installed")
class FrameTest(unittest.TestCase):
    def test_time_series_with_parsed_utc_times_and_nulls(self) -> None:
        df = to_frame(envelope(HISTORY))
        self.assertEqual(list(df.columns), ["t", "mark", "fundingHourly", "openInterestUsd", "openInterestUnit", "longShortRatio", "closed"])
        self.assertEqual(len(df), 2)
        self.assertEqual(str(df["t"].dt.tz), "UTC")
        self.assertEqual(df["t"].iloc[1].isoformat(), "2026-11-18T11:00:00+00:00")
        self.assertTrue(pd.isna(df["mark"].iloc[1]))
        self.assertEqual(df["openInterestUnit"].tolist(), ["USD", "USDT"])
        by_time = to_frame(envelope(HISTORY), index="t")
        self.assertEqual(by_time.index.name, "t")
        raw = to_frame(envelope(HISTORY), parse_times=False)
        self.assertEqual(raw["t"].iloc[0], "2026-11-18T10:00:00.000Z")

    def test_nested_objects_become_columns_and_the_client_has_the_method(self) -> None:
        df = Blockmetric.to_frame(envelope(FUNDING))
        self.assertIn("byVenue_hyperliquid_fundingApr", df.columns)
        self.assertEqual(df["byVenue_bybit_fundingApr"].iloc[0], -0.02)
        self.assertEqual(str(df["byVenue_bybit_updatedAt"].dt.tz), "UTC")
        self.assertEqual(len(to_frame(envelope([]))), 0)
        # A column that only shares a time name keeps its values.
        odd = to_frame([{"t": "not a time", "x": 1}])
        self.assertEqual(odd["t"].iloc[0], "not a time")


class ClientParamsTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_venue_cursor_coin_and_limit_reach_the_api(self) -> None:
        self.api.routes["/markets/BTC/history"] = lambda fake, req: (200, {}, envelope(HISTORY, next_cursor="abc"))
        res = self.client.market_history("BTC", venue="bybit", tf="1h", limit=2, cursor="xyz")
        self.assertEqual(self.api.requests[-1].query, {"venue": "bybit", "tf": "1h", "limit": "2", "cursor": "xyz"})
        self.assertEqual(res["meta"]["nextCursor"], "abc")
        self.api.routes["/markets"] = lambda fake, req: (200, {}, envelope([{"coin": "BTC"}]))
        self.client.markets(coin="BTC,ETH", limit=2)
        self.assertEqual(self.api.requests[-1].query, {"coin": "BTC,ETH", "limit": "2"})
        self.api.routes["/coins"] = lambda fake, req: (200, {}, envelope([{"coin": "BTC"}]))
        self.client.coins(coin="BTC")
        self.assertEqual(self.api.requests[-1].query, {"coin": "BTC"})


class CliTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def run_cli(self, *argv: str) -> "tuple[int, str]":
        out = io.StringIO()
        code = main([*argv, "--key", KEY, "--base-url", self.api.base_url], out)
        return code, out.getvalue()

    def test_commands_print_data_and_pass_their_options(self) -> None:
        self.assertEqual(_names(), ["status", "whoami", "liquidations", "summary", "markets", "funding", "long-short", "candles", "history", "coins", "call"])
        self.api.routes["/liquidations"] = lambda fake, req: (200, {}, envelope([{"coin": "BTC", "usd": 5}]))
        code, text = self.run_cli("liquidations", "--coin", "BTC", "--limit", "5", "--since-minutes", "30")
        self.assertEqual(code, 0)
        self.assertEqual(json.loads(text), [{"coin": "BTC", "usd": 5}])
        self.assertEqual(self.api.requests[-1].query, {"coin": "BTC", "limit": "5", "sinceMinutes": "30"})
        self.api.routes["/markets/BTC/history"] = lambda fake, req: (200, {}, envelope(HISTORY))
        code, text = self.run_cli("history", "BTC", "--venue", "bybit", "--meta")
        self.assertEqual(json.loads(text)["data"]["venue"], "bybit")
        self.assertEqual(self.api.requests[-1].query, {"venue": "bybit"})
        self.api.routes["/screener"] = lambda fake, req: (200, {}, envelope([{"coin": "ETH"}]))
        code, text = self.run_cli("call", "screener", "limit=5", "sort=funding")
        self.assertEqual(json.loads(text), [{"coin": "ETH"}])
        self.assertEqual(self.api.requests[-1].query, {"limit": "5", "sort": "funding"})
        self.api.routes["/candles/ETH"] = lambda fake, req: (200, {}, envelope({"candles": []}))
        self.assertEqual(self.run_cli("call", "candles", "coin=ETH", "tf=1h")[0], 0)
        self.assertEqual(self.api.requests[-1].query, {"tf": "1h"})

    def test_csv_output_and_errors(self) -> None:
        self.api.routes["/markets"] = lambda fake, req: (200, {"Content-Type": "text/csv; charset=utf-8"}, "coin,mark\nBTC,1\n")
        code, text = self.run_cli("markets", "--format", "csv", "--fields", "coin,mark")
        self.assertEqual((code, text), (0, "coin,mark\nBTC,1\n"))
        self.assertEqual(self.api.requests[-1].query, {"fields": "coin,mark", "format": "csv"})
        self.api.routes["/funding"] = lambda fake, req: (400, {}, {"error": {"code": "invalid_param", "message": "bad coin", "doc_url": "x", "request_id": "req_1", "param": "coin"}})
        self.assertEqual(self.run_cli("funding", "--coin", "??")[0], 1)
        with self.assertRaises(SystemExit):
            self.run_cli("call", "nope")

    def test_module_entry_point(self) -> None:
        root = os.path.join(os.path.dirname(__file__), "..")
        done = subprocess.run([sys.executable, "-m", "blockmetric", "--version"], cwd=root, capture_output=True, text=True, timeout=60)
        self.assertEqual(done.returncode, 0)
        self.assertEqual(done.stdout.strip(), f"blockmetric {__version__}")
        helped = subprocess.run([sys.executable, "-m", "blockmetric"], cwd=root, capture_output=True, text=True, timeout=60)
        self.assertIn("liquidations", helped.stdout)
        self.assertEqual(__version__, "0.9.0")


if __name__ == "__main__":
    unittest.main()
