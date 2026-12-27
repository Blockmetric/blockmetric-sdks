"""candles(): price= and market= (API 1.33.0: Hyperliquid oracle price candles, Hyperliquid spot pair candles)."""

import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import OPERATIONS, Blockmetric  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402


class CandlesSeriesTest(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_operation_knows_the_new_parameters(self) -> None:
        self.assertIn("price", OPERATIONS["candles"]["query"])
        self.assertIn("market", OPERATIONS["candles"]["query"])

    def test_price_oracle_is_sent(self) -> None:
        oracle = {"setBy": "hyperliquid", "dex": None, "note": "test"}
        self.api.routes["/candles/BTC"] = lambda fake, req: (200, {}, envelope({"coin": "BTC", "tf": "1h", "oracle": oracle, "candles": []}))
        res = self.client.candles("BTC", tf="1h", price="oracle")
        self.assertEqual(res["data"]["oracle"], oracle)
        q = self.api.requests[-1].query
        self.assertEqual(q.get("price"), "oracle")
        self.assertEqual(q.get("tf"), "1h")
        self.assertNotIn("market", q)

    def test_market_spot_is_sent(self) -> None:
        spot = {"pair": "UBTC/USDC", "key": "@142", "baseToken": "UBTC", "quoteToken": "USDC"}
        self.api.routes["/candles/BTC"] = lambda fake, req: (200, {}, envelope({"coin": "BTC", "tf": "1h", "spot": spot, "candles": []}))
        res = self.client.candles("BTC", market="spot", from_="2026-11-16T00:00:00Z")
        self.assertEqual(res["data"]["spot"]["pair"], "UBTC/USDC")
        q = self.api.requests[-1].query
        self.assertEqual(q.get("market"), "spot")
        self.assertEqual(q.get("from"), "2026-11-16T00:00:00Z")
        self.assertNotIn("price", q)

    def test_default_request_is_unchanged(self) -> None:
        self.api.routes["/candles/BTC"] = lambda fake, req: (200, {}, envelope({"coin": "BTC", "tf": "1h", "candles": []}))
        self.client.candles("BTC", tf="1h", limit=2)
        q = self.api.requests[-1].query
        self.assertEqual(sorted(q.keys()), ["limit", "tf"])


if __name__ == "__main__":
    unittest.main()
