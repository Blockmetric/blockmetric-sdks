"""Runs examples/recipes/python-research-notebook/sdk/export_liquidations.py against the fake API."""

import csv
import io
import os
import sys
import tempfile
import unittest
from unittest import mock

HERE = os.path.dirname(__file__)
sys.path.insert(0, os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, "..", "..", "..", "examples", "recipes", "python-research-notebook", "sdk"))

import export_liquidations  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402

ROWS = [
    {"id": 3, "ts": "2026-10-23T11:59:00.000Z", "venue": "binance", "coin": "BTC", "side": "long", "price": 100.5, "qty": 2, "usd": 201},
    {"id": 2, "ts": "2026-10-23T11:58:00.000Z", "venue": "bybit", "coin": "ETH", "side": "short", "price": 10, "qty": 1, "usd": 10},
    {"id": 1, "ts": "2026-10-23T11:57:00.000Z", "venue": "hyperliquid", "coin": "kPEPE", "side": None, "price": None, "qty": None, "usd": None},
]


class CsvExampleTest(unittest.TestCase):
    def test_export_pages_to_csv(self) -> None:
        def route(f, r):  # type: ignore[no-untyped-def]
            if r.query.get("cursor") == "p2":
                return 200, {}, envelope(ROWS[2:], next_cursor=None)
            return 200, {}, envelope(ROWS[:2], next_cursor="p2")

        with FakeApi() as api:
            api.routes["/liquidations"] = route
            with mock.patch.dict(os.environ, {"BLOCKMETRIC_API_KEY": KEY, "BLOCKMETRIC_BASE_URL": api.base_url}):
                with tempfile.TemporaryDirectory() as d:
                    out = os.path.join(d, "liq.csv")
                    with mock.patch("sys.stderr", new=io.StringIO()) as err:
                        self.assertEqual(export_liquidations.main(["--hours", "6", "--venue", "binance", "--out", out]), 0)
                    self.assertIn("3 liquidations exported", err.getvalue())
                    with open(out, encoding="utf-8") as f:
                        rows = list(csv.DictReader(f))
            self.assertEqual(api.requests[0].query, {"sinceMinutes": "360", "venue": "binance", "limit": "1000"})
            self.assertEqual(api.requests[1].query["cursor"], "p2")
        self.assertEqual(list(rows[0].keys()), export_liquidations.COLUMNS)
        self.assertEqual([r["coin"] for r in rows], ["BTC", "ETH", "kPEPE"])
        self.assertEqual(rows[0]["usd"], "201")
        self.assertEqual(rows[2]["side"], "")

    def test_errors_are_reported(self) -> None:
        with FakeApi() as api:
            with mock.patch.dict(os.environ, {"BLOCKMETRIC_API_KEY": "bm_live_" + "Z" * 43, "BLOCKMETRIC_BASE_URL": api.base_url}):
                api.routes["/liquidations"] = lambda f, r: (200, {}, envelope([]))
                with mock.patch("sys.stderr", new=io.StringIO()) as err, mock.patch("sys.stdout", new=io.StringIO()):
                    self.assertEqual(export_liquidations.main([]), 1)
        self.assertIn("unauthorized", err.getvalue())


if __name__ == "__main__":
    unittest.main()
