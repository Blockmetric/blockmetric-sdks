"""Download the files of a Blockmetric dataset licence (the archive files on /account/datasets). Standard library only.

    from blockmetric.datasets import download_licence
    summary = download_licence("DS-XXXXXXXX", format="csv")   # token from BLOCKMETRIC_DATASET_TOKEN
    print(summary)   # {'files': 812, 'downloaded': 3, 'skipped': 809, 'bytes': 1234567, 'dir': 'blockmetric-DS-XXXXXXXX'}

The same steps as the scripts on the account page: ask the licence's JSON file list (?format=csv | ndjson | parquet |
all), skip every file that is already there with the listed size and SHA-256, resume a cut download with an HTTP Range
request, check the SHA-256 of every file it wrote. A server error (HTTP 5xx, 429) or a broken connection is tried again
up to four times with a growing pause (Retry-After when the server sends one), resuming where the file stopped. HTTP 503
with Retry-After means that a large JSON lines or Parquet file is being prepared: it is asked for again for up to 30
minutes. Run it again to fetch new days. Day files sit at
``<dir>/YYYY/MM/DD/<dataset>.<format>`` (point in time) and ``<dir>/history/YYYY/MM/DD/...`` (reconstructed history),
the same paths as on the server.
"""

import hashlib
import json
import os
import random
import socket
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any, Callable, Dict, Iterable, List, Optional

from ._version import __version__

TOKEN_ENV = "BLOCKMETRIC_DATASET_TOKEN"
SITE_URL = "https://blockmetric.io"
FORMATS = ("csv", "ndjson", "parquet", "all")
_CHUNK = 1 << 20
#: Attempts per request (the first one included) and the first pause in seconds; the pause doubles, plus up to 50 % jitter.
RETRIES = 4
RETRY_BASE_S = 2.0
#: Attempts for a file the server is still preparing (HTTP 503 with Retry-After): each waits up to 60 s for the answer.
PREPARING_RETRIES = 20


def _sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(_CHUNK), b""):
            h.update(block)
    return h.hexdigest()


def _request(url: str, token: str, headers: Optional[Dict[str, str]] = None, timeout: float = 300) -> Any:
    h = {"Authorization": f"Bearer {token}", "User-Agent": f"blockmetric-python/{__version__} datasets"}
    h.update(headers or {})
    return urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=timeout)


def _retryable(e: BaseException) -> bool:
    if isinstance(e, urllib.error.HTTPError):
        return e.code == 429 or 500 <= e.code < 600
    return isinstance(e, (urllib.error.URLError, ConnectionError, socket.timeout, TimeoutError))


def _preparing(e: BaseException) -> bool:
    return isinstance(e, urllib.error.HTTPError) and e.code == 503 and bool(e.headers and e.headers.get("Retry-After"))


def _pause(e: BaseException, attempt: int, sleep: Callable[[float], None]) -> None:
    wait = RETRY_BASE_S * (2 ** attempt)
    if isinstance(e, urllib.error.HTTPError):
        try:
            wait = max(wait, float(e.headers.get("Retry-After") or 0))
        except (TypeError, ValueError):
            pass
    sleep(min(wait, 120.0) * (1 + random.random() * 0.5))


def licence_files(reference: str, token: Optional[str] = None, format: str = "csv", site_url: str = SITE_URL) -> List[Dict[str, Any]]:
    """The licence's file list: dicts with path, url, kind, dataset, day, format, bytes, sha256."""
    if format not in FORMATS:
        raise ValueError(f"format must be one of {', '.join(FORMATS)}")
    tok = token or os.environ.get(TOKEN_ENV)
    if not tok:
        raise ValueError(f"set {TOKEN_ENV} or pass token=")
    url = f"{site_url.rstrip('/')}/api/datasets/{urllib.parse.quote(reference)}/files?format={format}"
    for attempt in range(RETRIES):
        try:
            with _request(url, tok, timeout=60) as r:
                return list(json.loads(r.read().decode("utf-8"))["files"])
        except Exception as e:  # noqa: BLE001 - only the retryable ones are retried
            if attempt + 1 >= RETRIES or not _retryable(e):
                raise
            _pause(e, attempt, time.sleep)
    raise RuntimeError("unreachable")


def _fetch(f: Dict[str, Any], tok: str, path: str, summary: Dict[str, Any], sleep: Callable[[float], None]) -> None:
    """One file into ``path``: resumed with a Range request from what is there, tried again on a retryable error."""
    attempt = 0
    preparing = 0
    while True:
        size = os.path.getsize(path) if os.path.exists(path) else 0
        have = size if 0 < size < f["bytes"] else 0
        try:
            try:
                r = _request(f["url"], tok, {"Range": f"bytes={have}-"} if have else None)
            except urllib.error.HTTPError as e:
                if e.code != 416:
                    raise
                have = 0
                r = _request(f["url"], tok)
            with r:
                append = have > 0 and getattr(r, "status", 200) == 206
                with open(path, "ab" if append else "wb") as fh:
                    for block in iter(lambda: r.read(_CHUNK), b""):
                        fh.write(block)
                        summary["bytes"] += len(block)
            # A connection closed before the end (no error from urllib): tried again from the bytes that arrived.
            if os.path.getsize(path) < f["bytes"]:
                raise ConnectionError(f"connection closed after {os.path.getsize(path)} of {f['bytes']} bytes")
            return
        except Exception as e:  # noqa: BLE001 - only the retryable ones are retried
            if _preparing(e):
                preparing += 1
                if preparing >= PREPARING_RETRIES:
                    raise
                _pause(e, 0, sleep)
                continue
            if attempt + 1 >= RETRIES or not _retryable(e):
                raise
            _pause(e, attempt, sleep)
            attempt += 1


def download_licence(
    reference: str,
    token: Optional[str] = None,
    dest: Optional[str] = None,
    format: str = "csv",
    datasets: Optional[Iterable[str]] = None,
    site_url: str = SITE_URL,
    on_file: Optional[Callable[[Dict[str, Any], str], None]] = None,
    sleep: Callable[[float], None] = time.sleep,
) -> Dict[str, Any]:
    """Downloads every file of the licence (optionally only some datasets) into ``dest`` (default
    ``blockmetric-<reference>``). ``on_file(file, state)`` is called per file with state "skipped" or "downloaded".
    Raises ValueError on a checksum mismatch; HTTP errors come as urllib.error.HTTPError after the retries (5xx, 429 and
    broken connections are tried again, RETRIES attempts in all; other HTTP errors at once)."""
    tok = token or os.environ.get(TOKEN_ENV)
    if not tok:
        raise ValueError(f"set {TOKEN_ENV} or pass token=")
    out = dest or f"blockmetric-{reference}"
    wanted = set(datasets) if datasets is not None else None
    files = [f for f in licence_files(reference, tok, format, site_url) if wanted is None or f.get("dataset") in wanted]
    summary: Dict[str, Any] = {"files": len(files), "downloaded": 0, "skipped": 0, "bytes": 0, "dir": out}
    for f in files:
        parts = [p for p in str(f["path"]).split("/") if p not in ("", ".", "..")]
        path = os.path.join(out, *parts)
        size = os.path.getsize(path) if os.path.exists(path) else 0
        if size == f["bytes"] and _sha256(path) == f["sha256"]:
            summary["skipped"] += 1
            if on_file:
                on_file(f, "skipped")
            continue
        os.makedirs(os.path.dirname(path), exist_ok=True)
        _fetch(f, tok, path, summary, sleep)
        if _sha256(path) != f["sha256"]:
            raise ValueError(f"checksum mismatch: {f['path']}")
        summary["downloaded"] += 1
        if on_file:
            on_file(f, "downloaded")
    return summary


__all__ = ["FORMATS", "RETRIES", "SITE_URL", "TOKEN_ENV", "download_licence", "licence_files"]
