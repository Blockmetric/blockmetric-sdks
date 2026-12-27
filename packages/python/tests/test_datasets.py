"""blockmetric.datasets: the licence download helper against a local fake server (fake files, no network)."""

import hashlib
import json
import os
import shutil
import sys
import tempfile
import threading
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from blockmetric.datasets import download_licence, licence_files  # noqa: E402

TOKEN = "bmd_test"
FILES = {
    "2026/11/17/market_5m.csv.gz": b"venue,coin,ts\nhyperliquid,BTC,2026-11-17T00:00:00Z\n" * 50,
    "history/2019/09/10/market_history.csv.gz": b"x,y\n1,2\n" * 20,
}


class Handler(BaseHTTPRequestHandler):
    seen_ranges: list = []
    #: Answers 503 to this many file requests first (retry test).
    fail_next: int = 0
    #: Sends half of the next file and closes the connection (retry test).
    cut_next: bool = False

    def log_message(self, *a):  # quiet
        pass

    def do_GET(self):
        if self.headers.get("Authorization") != f"Bearer {TOKEN}":
            self.send_response(401)
            self.end_headers()
            return
        base = f"http://127.0.0.1:{self.server.server_address[1]}/api/datasets/DS-TEST"
        if self.path.startswith("/api/datasets/DS-TEST/files"):
            body = json.dumps({"files": [{"path": p, "url": f"{base}/{p}", "dataset": p.split("/")[-1].split(".")[0], "format": "csv.gz", "bytes": len(b), "sha256": hashlib.sha256(b).hexdigest()} for p, b in FILES.items()]}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(body)
            return
        p = self.path[len("/api/datasets/DS-TEST/"):]
        if Handler.fail_next > 0:
            Handler.fail_next -= 1
            self.send_response(503)
            self.send_header("Retry-After", "0")
            self.end_headers()
            return
        data = FILES.get(p)
        if data is None:
            self.send_response(404)
            self.end_headers()
            return
        rng = self.headers.get("Range")
        if rng:
            Handler.seen_ranges.append(rng)
            start = int(rng.split("=")[1].split("-")[0])
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{len(data) - 1}/{len(data)}")
            self.end_headers()
            self.wfile.write(data[start:])
            return
        self.send_response(200)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if Handler.cut_next:
            Handler.cut_next = False
            self.wfile.write(data[: len(data) // 2])
            self.wfile.flush()
            self.close_connection = True
            return
        self.wfile.write(data)


class DatasetsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.site = f"http://127.0.0.1:{cls.server.server_address[1]}"
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        self.dir = tempfile.mkdtemp()

    def tearDown(self):
        shutil.rmtree(self.dir, ignore_errors=True)

    def test_list_download_skip_resume(self):
        self.assertEqual(len(licence_files("DS-TEST", TOKEN, site_url=self.site)), 2)
        s = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site)
        self.assertEqual((s["files"], s["downloaded"], s["skipped"]), (2, 2, 0))
        for p, b in FILES.items():
            with open(os.path.join(self.dir, *p.split("/")), "rb") as f:
                self.assertEqual(f.read(), b)
        again = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site)
        self.assertEqual((again["downloaded"], again["skipped"]), (0, 2))
        # A cut file is resumed with a Range request and verified.
        cut = os.path.join(self.dir, "2026", "11", "17", "market_5m.csv.gz")
        with open(cut, "r+b") as f:
            f.truncate(100)
        r = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site, datasets=["market_5m"])
        self.assertEqual((r["files"], r["downloaded"]), (1, 1))
        self.assertIn("bytes=100-", Handler.seen_ranges)
        with open(cut, "rb") as f:
            self.assertEqual(f.read(), FILES["2026/11/17/market_5m.csv.gz"])

    def test_retries_server_errors_and_cut_connections(self):
        pauses = []
        Handler.fail_next = 2
        s = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site, datasets=["market_5m"], sleep=pauses.append)
        self.assertEqual(s["downloaded"], 1)
        self.assertEqual(len(pauses), 2)
        self.assertLess(pauses[0], pauses[1] * 2)
        with open(os.path.join(self.dir, "2026", "11", "17", "market_5m.csv.gz"), "rb") as f:
            self.assertEqual(f.read(), FILES["2026/11/17/market_5m.csv.gz"])
        # A connection cut in the middle: resumed with a Range request from the bytes that arrived.
        shutil.rmtree(self.dir, ignore_errors=True)
        Handler.cut_next = True
        Handler.seen_ranges.clear()
        s = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site, datasets=["market_5m"], sleep=pauses.append)
        self.assertEqual(s["downloaded"], 1)
        self.assertTrue(any(r.startswith("bytes=") for r in Handler.seen_ranges))
        with open(os.path.join(self.dir, "2026", "11", "17", "market_5m.csv.gz"), "rb") as f:
            self.assertEqual(f.read(), FILES["2026/11/17/market_5m.csv.gz"])

    def test_waits_for_a_file_that_is_being_prepared(self):
        pauses = []
        Handler.fail_next = 9
        s = download_licence("DS-TEST", TOKEN, dest=self.dir, site_url=self.site, datasets=["market_5m"], sleep=pauses.append)
        self.assertEqual((s["downloaded"], len(pauses)), (1, 9))

    def test_no_retry_on_a_client_error(self):
        from urllib.error import HTTPError

        pauses = []
        with self.assertRaises(HTTPError):
            licence_files("DS-NOPE", TOKEN, site_url=self.site)
        with self.assertRaises(HTTPError):
            download_licence("DS-TEST", "wrong", dest=self.dir, site_url=self.site, sleep=pauses.append)
        self.assertEqual(pauses, [])

    def test_token_and_format_checked(self):
        old = os.environ.pop("BLOCKMETRIC_DATASET_TOKEN", None)
        try:
            with self.assertRaises(ValueError):
                download_licence("DS-TEST", dest=self.dir, site_url=self.site)
        finally:
            if old is not None:
                os.environ["BLOCKMETRIC_DATASET_TOKEN"] = old
        with self.assertRaises(ValueError):
            licence_files("DS-TEST", TOKEN, format="xlsx", site_url=self.site)


if __name__ == "__main__":
    unittest.main()
