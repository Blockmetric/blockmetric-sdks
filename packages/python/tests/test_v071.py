"""SDK 0.7.1 (API 1.58.0): liquidations_by_price(), sync and async, against the local fake API (fake numbers)."""

import asyncio
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import Blockmetric  # noqa: E402
from blockmetric.aio import AsyncBlockmetric  # noqa: E402
from blockmetric.types import OPERATIONS  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402

BODY = {
    "coin": "BTC",
    "hours": 168,
    "from": "2026-11-22T10:00:00.000Z",
    "to": "2026-11-29T10:30:00.000Z",
    "priceNow": 1.0,
    "step": 0.5,
    "venue": "all",
    "venues": [{"venue": "hyperliquid", "usd": 3.0, "count": 2}],
    "totals": {"longUsd": 2.0, "shortUsd": 1.0, "unknownUsd": 0.0, "count": 2, "outsideUsd": 0.0, "outsideCount": 0},
    "halfBand": {"low": 0.5, "high": 1.0, "share": 0.66, "longUsd": 2.0, "shortUsd": 0.0},
    "rows": [{"priceLow": 0.5, "priceHigh": 1.0, "longUsd": 2.0, "shortUsd": 0.0, "unknownUsd": 0.0, "longCount": 1, "shortCount": 0}],
}


class LiquidationsByPriceTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        os.environ.pop("BLOCKMETRIC_API_KEY", None)
        os.environ.pop("BLOCKMETRIC_BASE_URL", None)
        self.api = FakeApi().__enter__()
        self.api.routes["/liquidations/by-price"] = lambda f, r: (200, {}, envelope(BODY))
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.client.close()
        self.api.__exit__(None)
        self.env.stop()

    def test_operation_and_query(self) -> None:
        op = OPERATIONS["liquidations_by_price"]
        self.assertEqual(op["path"], "/liquidations/by-price")
        self.assertEqual(op["path_params"], [])
        self.assertEqual(op["query"], ["coin", "hours", "from", "venue", "step"])
        res = self.client.liquidations_by_price("BTC", hours="7d", venue="hyperliquid", step=0.5)
        self.assertEqual(res["data"]["halfBand"]["low"], 0.5)
        self.assertEqual(res["data"]["rows"][0]["longCount"], 1)
        q = self.api.requests[-1].query
        self.assertEqual(q, {"coin": "BTC", "hours": "7d", "venue": "hyperliquid", "step": "0.5"})

    def test_from_and_defaults(self) -> None:
        self.client.liquidations_by_price(coin="ETH", from_="2026-11-28")
        self.assertEqual(self.api.requests[-1].query, {"coin": "ETH", "from": "2026-11-28"})
        with self.assertRaises(TypeError):
            self.client.liquidations_by_price("BTC", window="24h")  # type: ignore[arg-type]

    def test_async(self) -> None:
        async def run() -> dict:
            async with AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url) as client:
                return await client.liquidations_by_price("BTC", hours=24)

        res = asyncio.run(run())
        self.assertEqual(res["data"]["coin"], "BTC")
        self.assertEqual(self.api.requests[-1].query, {"coin": "BTC", "hours": "24"})


if __name__ == "__main__":
    unittest.main()
