"""Connect timeout (after 0.8.1): a new connection waits ``connect_timeout`` (10 s by default), the answer ``timeout``."""

import http.client
import os
import socket
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

from blockmetric import Blockmetric  # noqa: E402
from blockmetric.aio import AsyncBlockmetric  # noqa: E402
from blockmetric.client import DEFAULT_CONNECT_TIMEOUT  # noqa: E402
from blockmetric.errors import BlockmetricError  # noqa: E402
from fake_api import KEY, FakeApi, envelope  # noqa: E402


class ConnectTimeoutTest(unittest.TestCase):
    def setUp(self) -> None:
        self.env = mock.patch.dict(os.environ, {}, clear=False)
        self.env.start()
        for name in ("BLOCKMETRIC_API_KEY", "BLOCKMETRIC_BASE_URL", "HTTP_PROXY", "http_proxy", "HTTPS_PROXY", "https_proxy", "ALL_PROXY", "all_proxy"):
            os.environ.pop(name, None)
        os.environ["NO_PROXY"] = "*"
        self.api = FakeApi().__enter__()
        self.api.routes["/coins"] = lambda f, r: (200, {}, envelope([]))

    def tearDown(self) -> None:
        self.api.__exit__(None)
        self.env.stop()

    def _seen(self, client: Blockmetric, calls: int = 1):
        """(timeouts at connect, socket timeouts after each call) for ``calls`` calls on ``client``."""
        at_connect = []
        real = http.client.HTTPConnection.connect

        def connect(conn):  # type: ignore[no-untyped-def]
            at_connect.append(conn.timeout)
            return real(conn)

        after = []
        with mock.patch.object(http.client.HTTPConnection, "connect", connect):
            for _ in range(calls):
                client.coins()
                conn = next(c for _, cs in client._pool._threads.values() for c in cs.values())
                after.append(conn.sock.gettimeout())
        return at_connect, after

    def test_default_is_ten_seconds_and_the_answer_keeps_the_full_timeout(self) -> None:
        self.assertEqual(DEFAULT_CONNECT_TIMEOUT, 10.0)
        with Blockmetric(api_key=KEY, base_url=self.api.base_url) as client:
            self.assertEqual(client.connect_timeout, 10.0)
            at_connect, after = self._seen(client, calls=2)
        # one connection for both calls (keep-alive), opened under 10 s; both answers awaited for 30 s
        self.assertEqual(at_connect, [10.0])
        self.assertEqual(after, [30.0, 30.0])

    def test_own_value_none_and_never_longer_than_timeout(self) -> None:
        with Blockmetric(api_key=KEY, base_url=self.api.base_url, connect_timeout=2.5) as client:
            self.assertEqual(self._seen(client), ([2.5], [30.0]))
        with Blockmetric(api_key=KEY, base_url=self.api.base_url, connect_timeout=None) as client:
            self.assertEqual(self._seen(client), ([30.0], [30.0]))
        with Blockmetric(api_key=KEY, base_url=self.api.base_url, timeout=4.0) as client:
            self.assertEqual(self._seen(client), ([4.0], [4.0]))

    def test_a_connect_that_times_out_is_a_timeout_error_and_is_retried(self) -> None:
        tries = []

        def connect(conn):  # type: ignore[no-untyped-def]
            tries.append(conn.timeout)
            raise socket.timeout("timed out")

        with mock.patch.object(http.client.HTTPConnection, "connect", connect), mock.patch("time.sleep"):
            with Blockmetric(api_key=KEY, base_url=self.api.base_url, max_retries=1, connect_timeout=3) as client:
                with self.assertRaises(BlockmetricError) as cm:
                    client.coins()
                self.assertEqual(cm.exception.code, "timeout")
                self.assertIn("Connecting timed out after 3 s", str(cm.exception))
                self.assertEqual(client._pool.open_connections(), 0)
        self.assertEqual(tries, [3.0, 3.0])

    def test_async_client_passes_it_on(self) -> None:
        self.assertEqual(AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url).client.connect_timeout, 10.0)
        self.assertEqual(AsyncBlockmetric(api_key=KEY, base_url=self.api.base_url, connect_timeout=1.5).client.connect_timeout, 1.5)


if __name__ == "__main__":
    unittest.main()
