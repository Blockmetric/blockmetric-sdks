"""Webhook signatures.

Header ``Blockmetric-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>``. During a secret
rotation a second ``v1`` (old secret) follows - any match is accepted. Always verify the raw body bytes exactly as
received, never re-serialised JSON.
"""

import hashlib
import hmac
import json
import re
import time
from typing import Any, Dict, Iterable, List, Optional, Tuple, Union

from .errors import error_from_code

SIGNATURE_HEADER = "Blockmetric-Signature"
DEFAULT_TOLERANCE_SEC = 300

Body = Union[bytes, bytearray, str]

_T_RE = re.compile(r"^\d{1,12}$")
_V1_RE = re.compile(r"^[0-9a-fA-F]{64}$")


def _bytes(body: Body) -> bytes:
    return body.encode("utf-8") if isinstance(body, str) else bytes(body)


def _hmac_hex(secret: str, t: int, body: Body) -> str:
    return hmac.new(secret.encode("utf-8"), f"{t}.".encode("ascii") + _bytes(body), hashlib.sha256).hexdigest()


def parse_signature_header(header: str) -> Tuple[Optional[int], List[str]]:
    """``(t, [v1, ...])``; unknown keys (future v2) are ignored."""
    t: Optional[int] = None
    sigs: List[str] = []
    for part in header.split(","):
        key, sep, value = part.partition("=")
        if not sep:
            continue
        key, value = key.strip(), value.strip()
        if key == "t" and _T_RE.match(value):
            t = int(value)
        elif key == "v1" and _V1_RE.match(value):
            sigs.append(value.lower())
    return t, sigs


def verify_webhook(body: Body, header: Union[str, List[str], Tuple[str, ...], None], secret: str, tolerance: int = DEFAULT_TOLERANCE_SEC, now: Optional[float] = None) -> bool:
    """True when ``header`` is a valid signature of the raw ``body`` for ``secret`` within ``tolerance`` seconds.
    ``header`` may also be the list some frameworks return for a repeated header."""
    if isinstance(header, (list, tuple)):
        header = ",".join(header)
    if not header or not secret:
        return False
    t, sigs = parse_signature_header(header)
    current = time.time() if now is None else now
    if t is None or not sigs or abs(current - t) > tolerance:
        return False
    expected = _hmac_hex(secret, t, body)
    ok = False
    for s in sigs:  # no early exit: timing does not reveal which signature matched
        ok = hmac.compare_digest(s, expected) or ok
    return ok


def construct_event(body: Body, header: Union[str, List[str], Tuple[str, ...], None], secret: str, tolerance: int = DEFAULT_TOLERANCE_SEC, now: Optional[float] = None) -> Dict[str, Any]:
    """Verifies and parses a delivery; raises BlockmetricError(code="invalid_signature") when it does not match."""
    if not verify_webhook(body, header, secret, tolerance=tolerance, now=now):
        raise error_from_code("invalid_signature","Blockmetric-Signature does not match the body (or the timestamp is outside the tolerance).")
    return json.loads(_bytes(body).decode("utf-8"))


def sign_webhook(body: Body, secret: Union[str, Iterable[str]], t: Optional[int] = None) -> str:
    """The signature header Blockmetric would send for ``body`` - for tests and local forwarding."""
    ts = int(time.time()) if t is None else int(t)
    secrets = [secret] if isinstance(secret, str) else list(secret)
    return ",".join([f"t={ts}"] + [f"v1={_hmac_hex(s, ts, body)}" for s in secrets])
