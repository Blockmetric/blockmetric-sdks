"""Blockmetric webhook receiver with the blockmetric SDK (Python 3.9+, standard library http.server): verifies
Blockmetric-Signature over the RAW body, answers fast, deduplicates on the event id and then processes the event.

    pip install blockmetric
    BLOCKMETRIC_WEBHOOK_SECRET=whsec_... PORT=3000 python receiver.py
    # local test without a webhook endpoint:  npx blockmetric listen --forward-to http://localhost:3000/hook
"""

import os
import sys
import threading
from collections import OrderedDict
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict

from blockmetric import BlockmetricError, construct_event

SECRET = os.environ.get("BLOCKMETRIC_WEBHOOK_SECRET")
PORT = int(os.environ.get("PORT", "3000"))
PATH = os.environ.get("HOOK_PATH", "/hook")
MAX_BODY = 256 * 1024  # deliveries are at most 64 KiB

seen: "OrderedDict[str, None]" = OrderedDict()  # event ids already handled; use your database in production
lock = threading.Lock()


def first_time(event_id: str) -> bool:
    """True the first time an id arrives (deliveries are at-least-once and retries reuse the id)."""
    with lock:
        if event_id in seen:
            return False
        seen[event_id] = None
        while len(seen) > 10_000:
            seen.popitem(last=False)
        return True


def handle(event: Dict[str, Any]) -> None:
    # Your logic here: store it, notify someone, update a dashboard ...
    d = event["data"]
    print(f"{datetime.now(timezone.utc).isoformat(timespec='seconds')}  {event['type']:<16} sev {d.get('severity')}  {d.get('coin') or '-'}  {d.get('title')}", flush=True)


class Hook(BaseHTTPRequestHandler):
    def log_message(self, *args: Any) -> None:  # quiet
        pass

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length") or 0)
        if self.path.split("?")[0] != PATH or length > MAX_BODY:
            self.send_response(404 if length <= MAX_BODY else 413)
            self.end_headers()
            return
        raw = self.rfile.read(length)  # verify these exact bytes, never re-serialised JSON
        try:
            event = construct_event(raw, self.headers.get("Blockmetric-Signature"), SECRET or "")
        except BlockmetricError:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b"invalid signature")
            print("rejected delivery (bad signature)", file=sys.stderr, flush=True)
            return
        self.send_response(204)  # answer within 10 s; the work happens after the response
        self.end_headers()
        if first_time(event["id"]):
            try:
                handle(event)
            except Exception as e:  # noqa: BLE001 - one bad event must not stop the receiver
                print(f"handler failed: {e}", file=sys.stderr, flush=True)


def main() -> int:
    if not SECRET:
        print('Missing BLOCKMETRIC_WEBHOOK_SECRET (whsec_...): the signing secret of your endpoint on /account/webhooks, or the one "blockmetric listen" prints.', file=sys.stderr)
        return 1
    server = ThreadingHTTPServer(("", PORT), Hook)
    print(f"listening on http://localhost:{server.server_address[1]}{PATH}", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
