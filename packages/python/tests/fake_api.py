"""A local fake of the Blockmetric API for the tests (http.server in a thread, no network)."""

import json
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable, Dict, List, Optional, Tuple

KEY = "bm_live_" + "A" * 43

Reply = Tuple[int, Dict[str, str], Any]  # status, headers, JSON body (or str / bytes)
#: Reply header of a route: after this answer the server closes the connection without saying so (no Connection: close),
#: like a server dropping an idle keep-alive connection.
SILENT_CLOSE = "X-Fake-Silent-Close"


class _Server(ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, fake: "FakeApi", *args: Any) -> None:
        self.fake = fake
        super().__init__(*args)

    def process_request(self, request: Any, client_address: Any) -> None:
        self.fake.connections += 1  # one call per accepted TCP connection
        super().process_request(request, client_address)

    def handle_error(self, request: Any, client_address: Any) -> None:
        # A client closing its kept-alive connection is normal, not an error worth a traceback.
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


def envelope(data: Any, next_cursor: Optional[str] = "absent", plan: str = "api_dev") -> Dict[str, Any]:
    meta: Dict[str, Any] = {"updatedAt": "2026-10-23T12:00:00.000Z", "source": "hyperliquid", "plan": plan, "delayMinutes": 0, "commercial": False}
    if next_cursor != "absent":
        meta["nextCursor"] = next_cursor
    return {"data": data, "meta": meta}


def error(code: str, message: str, status: int) -> Reply:
    return status, {}, {"error": {"code": code, "message": message, "doc_url": f"http://fake/developers/errors#{code}", "request_id": "req_" + "e" * 24}}


class FakeApi:
    """Routes: path (without /api/v1) -> handler(fake, request) returning a Reply, or a streaming callable."""

    def __init__(self) -> None:
        self.routes: Dict[str, Callable[["FakeApi", "Request"], Optional[Reply]]] = {}
        self.requests: List["Request"] = []
        self.counters: Dict[str, int] = {}
        #: TCP connections accepted so far (keep-alive: one per client thread for any number of calls).
        self.connections = 0
        fake = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.1"

            def log_message(self, *args: Any) -> None:  # quiet
                pass

            def do_GET(self) -> None:  # noqa: N802
                u = urllib.parse.urlsplit(self.path)
                path = u.path[len("/api/v1") :] if u.path.startswith("/api/v1") else u.path
                req = Request(path, dict(urllib.parse.parse_qsl(u.query)), {k.lower(): v for k, v in self.headers.items()}, self)
                fake.requests.append(req)
                fake.counters[path] = fake.counters.get(path, 0) + 1
                route = fake.routes.get(path)
                if route is None:
                    reply: Optional[Reply] = error("not_found", "Unknown endpoint.", 404)
                elif req.path != "/status" and req.headers.get("authorization") != f"Bearer {KEY}" and not ("authorization" not in req.headers and req.headers.get("x-blockmetric-access") == "public"):
                    reply = error("unauthorized", "Invalid or revoked API key.", 401)
                else:
                    reply = route(fake, req)
                if reply is None:  # the route streamed the response itself
                    return
                status, headers, body = reply
                headers = dict(headers)
                silent_close = headers.pop(SILENT_CLOSE, None) is not None
                raw = body if isinstance(body, bytes) else (body if isinstance(body, str) else json.dumps(body)).encode()
                if status == 304:
                    raw = b""
                self.send_response(status)
                hdrs = {"Content-Type": "application/json", "X-Request-Id": "req_" + "0" * 24, "X-RateLimit-Limit": "60", "X-RateLimit-Remaining": "59", "X-RateLimit-Reset": "1792756860", **headers}
                for k, v in hdrs.items():
                    self.send_header(k, v)
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                try:
                    self.wfile.write(raw)
                except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                    pass  # the client gave up (timeout tests)
                if silent_close:
                    self.close_connection = True

        self.server = _Server(self, ("127.0.0.1", 0), Handler)
        self.thread = threading.Thread(target=self.server.serve_forever, kwargs={"poll_interval": 0.02}, daemon=True)

    @property
    def base_url(self) -> str:
        return f"http://127.0.0.1:{self.server.server_address[1]}/api/v1"

    def __enter__(self) -> "FakeApi":
        self.thread.start()
        return self

    def __exit__(self, *exc: Any) -> None:
        self.server.shutdown()
        self.server.server_close()


class Request:
    def __init__(self, path: str, query: Dict[str, str], headers: Dict[str, str], handler: BaseHTTPRequestHandler) -> None:
        self.path = path
        self.query = query
        self.headers = headers
        self.handler = handler

    def sse(self, frames: List[str], hold: float = 0.0) -> None:
        """Writes an SSE response (chunked), then closes it - optionally keeps it open with pings for `hold` s."""
        h = self.handler
        h.send_response(200)
        h.send_header("Content-Type", "text/event-stream; charset=utf-8")
        h.send_header("Cache-Control", "no-cache, no-transform")
        h.send_header("Transfer-Encoding", "chunked")
        h.end_headers()

        def chunk(s: str) -> None:
            b = s.encode()
            h.wfile.write(f"{len(b):x}\r\n".encode() + b + b"\r\n")
            h.wfile.flush()

        try:
            for f in frames:
                chunk(f)
            end = time.time() + hold
            while time.time() < end:
                time.sleep(0.05)
                chunk(": ping\n\n")
            h.wfile.write(b"0\r\n\r\n")
            h.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass
        h.close_connection = True
