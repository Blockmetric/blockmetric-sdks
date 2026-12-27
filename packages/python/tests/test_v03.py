"""SDK 0.3.0: gzip transfer, fields= on the row lists, CSV / NDJSON through text() (API 1.24.0)."""

import gzip
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import OPERATIONS, Blockmetric, TextResponse  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402


class ClientV03Test(unittest.TestCase):
    def setUp(self) -> None:
        self.api = FakeApi().__enter__()
        self.client = Blockmetric(api_key=KEY, base_url=self.api.base_url)

    def tearDown(self) -> None:
        self.api.__exit__(None)

    def test_asks_for_gzip_and_decompresses(self) -> None:
        body = json.dumps(envelope([{"coin": "BTC", "mark": 1}])).encode()
        self.api.routes["/markets"] = lambda fake, req: (200, {"Content-Encoding": "gzip"}, gzip.compress(body))
        res = self.client.markets()
        self.assertEqual(res["data"], [{"coin": "BTC", "mark": 1}])
        self.assertEqual(self.api.requests[-1].headers.get("accept-encoding"), "gzip")

    def test_uncompressed_answers_still_work_and_errors_are_decompressed(self) -> None:
        self.api.routes["/markets"] = lambda fake, req: (200, {}, envelope([]))
        self.assertEqual(self.client.markets()["data"], [])
        err = json.dumps({"error": {"code": "invalid_param", "message": "bad", "doc_url": "x", "request_id": "req_1", "param": "fields"}}).encode()
        self.api.routes["/coins"] = lambda fake, req: (400, {"Content-Encoding": "gzip"}, gzip.compress(err))
        with self.assertRaises(Exception) as ctx:
            self.client.coins(fields="nope")
        self.assertEqual(getattr(ctx.exception, "code", None), "invalid_param")
        self.assertEqual(getattr(ctx.exception, "param", None), "fields")

    def test_fields_pass_through_as_a_comma_list(self) -> None:
        self.assertIn("fields", OPERATIONS["markets"]["query"])
        self.api.routes["/markets"] = lambda fake, req: (200, {}, envelope([{"coin": "BTC"}]))
        self.client.markets(fields=["coin", "mark"])
        self.assertEqual(self.api.requests[-1].query.get("fields"), "coin,mark")

    def test_text_returns_csv_with_the_next_cursor(self) -> None:
        self.api.routes["/liquidations"] = lambda fake, req: (200, {"Content-Type": "text/csv; charset=utf-8", "X-Blockmetric-Next-Cursor": "c2"}, "id,usd\n1,2\n")
        out = self.client.text("liquidations", fields=["id", "usd"], limit=1)
        self.assertIsInstance(out, TextResponse)
        self.assertEqual(out, "id,usd\n1,2\n")
        self.assertEqual(out.next_cursor, "c2")
        self.assertEqual(self.api.requests[-1].query.get("format"), "csv")
        self.assertEqual(out.last_response.status, 200)

    def test_text_ndjson_on_a_path_operation(self) -> None:
        self.api.routes["/candles/BTC"] = lambda fake, req: (200, {"Content-Type": "application/x-ndjson"}, '{"t":"a","close":1}\n')
        out = self.client.text("candles", {"coin": "BTC"}, format="ndjson", tf="1h")
        self.assertEqual([json.loads(line) for line in out.splitlines()], [{"t": "a", "close": 1}])
        self.assertIsNone(out.next_cursor)

    def test_format_errors_are_explicit(self) -> None:
        with self.assertRaises(TypeError):
            self.client.markets(format="csv")
        with self.assertRaises(ValueError):
            self.client.text("markets", format="xlsx")
        with self.assertRaises(TypeError):
            self.client.text("stats")
        self.assertEqual(len(self.api.requests), 0)


if __name__ == "__main__":
    unittest.main()
