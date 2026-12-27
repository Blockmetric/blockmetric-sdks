"""Blockmetric API client (stdlib only)."""

from __future__ import annotations

import base64
import datetime as _dt
import email.utils
import gzip
import http.client
import json
import os
import platform
import re
import sys
import random
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import warnings
import weakref
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, Iterator, List, Mapping, Optional, Sequence, Tuple, Union

from ._config import (
    DEFAULT_BASE_URL,
    FREE_KEY_HISTORY_DAYS,
    FREE_KEY_PER_DAY,
    FREE_KEY_PER_MINUTE,
    KEYLESS_FOLLOW_INTERVAL,
    KEYLESS_FOLLOW_MIN_INTERVAL,
    KEYLESS_MAX_PAGES,
    KEYLESS_REQUESTS_PER_MINUTE,
    PUBLIC_HISTORY_DAYS,
    PUBLIC_PER_DAY,
    PUBLIC_PER_MINUTE,
)
from ._version import __version__
from .errors import BlockmetricError, error_from_code
from .sse import SseParser
from .types import (
    API_VERSION,
    OPERATIONS,
    CandlesResponse,
    CoinsResponse,
    SpotPairsResponse,
    CohortsResponse,
    FlowResponse,
    FundingResponse,
    FundingHeatmapResponse,
    FundingSpreadsResponse,
    HeatmapResponse,
    HeatmapOpenInterestResponse,
    HeatmapWalletsResponse,
    ScoreboardResponse,
    ClusterObservationsResponse,
    VaultsResponse,
    HyperliquidProtocolResponse,
    CorrelationResponse,
    LiqMapResponse,
    LivePrice,
    MarketHistoryResponse,
    MarketStressResponse,
    MarketConcentrationResponse,
    LiquidationsResponse,
    LiquidationSummaryResponse,
    LiquidationsByPriceResponse,
    LongShortHistoryResponse,
    LongShortResponse,
    MarketsResponse,
    MeResponse,
    OpenInterestResponse,
    OrderbookResponse,
    PredictedFundingResponse,
    PredictedFundingHistoryResponse,
    FundingIntervalChangesResponse,
    PricesResponse,
    RadarEventsResponse,
    ScreenerResponse,
    LiquidationPressureResponse,
    SecurityIncidentsResponse,
    ReportResponse,
    ReportsResponse,
    AdlResponse,
    AdlRiskResponse,
    SecurityWalletResponse,
    SecurityWalletsResponse,
    SentimentResponse,
    MovementsResponse,
    ExchangeFlowsResponse,
    SmartMoneyResponse,
    StatsResponse,
    StatusResponse,
    TapeResponse,
    TradesResponse,
    TradeCandlesResponse,
    OrderbookDepthResponse,
    TopPositionsResponse,
    TradersResponse,
    WalletActivityResponse,
    WalletHistoryResponse,
    BasisResponse,
    FreshWalletsResponse,
    PositionsDailyResponse,
    InsuranceFundResponse,
    DexMarketsResponse,
    SpreadsResponse,
    SpreadHistoryResponse,
    SpotPerpResponse,
    WhalesVsCrowdResponse,
    WalletResponse,
    WhaleFeedResponse,
    WhaleStopsResponse,
    WhaleStopsHistoryResponse,
    WhaleOrdersHistoryResponse,
    TraderHistoryResponse,
    ContextWindowsResponse,
    SpotPairHistoryResponse,
    WhalesResponse,
)
from . import webhooks as _webhooks

QueryValue = Union[str, int, float, bool, _dt.date, Sequence[str], None]
#: A time parameter (from_, to): ISO 8601 text or a plain date, a Unix time (10 digits = seconds, 13 = milliseconds,
#: API 1.78.0), or a datetime / date, sent as its ISO 8601 time in UTC (a naive datetime counts as UTC).
TimeValue = Union[str, int, _dt.date]

STREAM_READ_TIMEOUT = 45.0  # the server sends a heartbeat every 15 s; silence beyond this means a dead connection
STREAM_DEFAULT_RETRY = 3.0  # seconds before reconnecting until the server sends its own `retry:`

#: Header of keyless public access: sent with the value "public" instead of a key.
PUBLIC_ACCESS_HEADER = "X-Blockmetric-Access"
#: Where a free key is created.
KEY_URL = "https://blockmetric.io/account/api"
#: Retries per call are capped here, whatever ``max_retries`` says.
MAX_RETRIES_CAP = 10
#: Seconds a call waits for a new connection (TCP, proxy tunnel, TLS handshake) unless ``connect_timeout`` says otherwise.
DEFAULT_CONNECT_TIMEOUT = 10.0


def _span(days: int) -> str:
    return "24 h" if days == 1 else f"{days} days"


_KEYLESS_TEXT = f"{PUBLIC_PER_MINUTE:,} requests per minute, {PUBLIC_PER_DAY:,} per day per IP address, {_span(PUBLIC_HISTORY_DAYS)} of history"
_FREE_KEY_TEXT = f"{FREE_KEY_PER_MINUTE:,} requests per minute, {FREE_KEY_PER_DAY:,} per day, {_span(FREE_KEY_HISTORY_DAYS)} of history"
_GET_KEY_TEXT = f"Create a free key on {KEY_URL} ({_FREE_KEY_TEXT}) and pass api_key=... or set BLOCKMETRIC_API_KEY."

_hinted_on_stderr: "set[str]" = set()


def reset_hints() -> None:
    """Test hook: lets the default stderr hints print again."""
    _hinted_on_stderr.clear()


class RollingLimiter:
    """Rolling window: at most ``max`` requests start in any ``window`` seconds (thread-safe).

    The server counts fixed minute windows, so a client that keeps to ``max`` in every rolling minute can never exceed
    ``max`` in one of the server's. :meth:`reserve` books the next free start and returns how long to wait for it;
    :meth:`hold` delays every later start (the server said the window is used up).
    """

    def __init__(self, max: int, window: float = 60.0, now: Callable[[], float] = time.time) -> None:
        self.max = max
        self.window = window
        self._now = now
        self._starts: List[float] = []
        self._hold_until = 0.0
        self._lock = threading.Lock()

    def reserve(self) -> float:
        """Books the next free start and returns the seconds to wait for it (0 when a request may start now)."""
        with self._lock:
            t = self._now()
            while self._starts and self._starts[0] <= t - self.window:
                self._starts.pop(0)
            at = max(t, self._hold_until)
            if len(self._starts) >= self.max:
                at = max(at, self._starts[len(self._starts) - self.max] + self.window)
            self._starts.append(at)
            return at - t

    def hold(self, until: float) -> None:
        """No start before ``until`` (unix seconds): the server said the window is used up."""
        with self._lock:
            self._hold_until = max(self._hold_until, until)


#: Feeds ordered newest first with an ``id`` per item - the ones :meth:`Blockmetric.follow` can poll for new items.
FOLLOWABLE = ("liquidations", "whale_feed", "radar_events", "tape", "movements")


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Refuses every redirect: urllib's default handler copies the Authorization header to the new
    location, even to another host or from https to http. The API itself never redirects."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):  # type: ignore[no-untyped-def]
        return None


def _opener() -> urllib.request.OpenerDirector:
    """urllib with redirects refused and the proxies of this moment (environment or system settings)."""
    return urllib.request.build_opener(_NoRedirect)

# A pooled connection the server closed while it was idle fails like this before any byte of the answer arrives; the
# request is then sent once more on a new connection (GET only, nothing of it was processed as an answer).
_STALE_ERRORS = (http.client.RemoteDisconnected, BrokenPipeError, ConnectionResetError, ConnectionAbortedError)
_REDIRECTS = (301, 302, 303, 307, 308)

# ("direct",) | ("tunnel", proxy host, proxy port, CONNECT headers) | None = through urllib (one connection per call)
_Route = Optional[Tuple[Any, ...]]


def _proxy_route(scheme: str, netloc: str) -> _Route:
    """How a URL is reached: the proxy urllib would use for it (``HTTPS_PROXY`` / ``HTTP_PROXY`` / ``NO_PROXY``, or the
    system settings urllib reads). https through an http proxy: a CONNECT tunnel on the kept connection; anything else
    through a proxy: urllib, as before 0.7.0."""
    proxy = urllib.request.getproxies().get(scheme)
    if not proxy or urllib.request.proxy_bypass(netloc):
        return ("direct",)
    if scheme != "https":
        return None
    p = urllib.parse.urlsplit(proxy if "://" in proxy else f"http://{proxy}")
    if p.scheme != "http" or not p.hostname:
        return None
    headers: Dict[str, str] = {}
    if p.username is not None:
        creds = f"{urllib.parse.unquote(p.username)}:{urllib.parse.unquote(p.password or '')}"
        headers["Proxy-Authorization"] = "Basic " + base64.b64encode(creds.encode()).decode("ascii")
    return ("tunnel", p.hostname, p.port or 80, headers)


class _ConnectionPool:
    """Keep-alive (SDK 0.7.0): one open HTTP/1.1 connection per thread and host, reused by every call of that thread.

    Thread-safe; connections of threads that ended are closed when the next connection is opened, all of them by
    :meth:`close` (the pool stays usable: the next call opens a new connection)."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._threads: Dict[int, Tuple[threading.Thread, Dict[Tuple[str, str, int], http.client.HTTPConnection]]] = {}
        self._routes: Dict[Tuple[str, str], _Route] = {}

    def route(self, scheme: str, netloc: str) -> _Route:
        with self._lock:
            if (scheme, netloc) in self._routes:
                return self._routes[(scheme, netloc)]
        route = _proxy_route(scheme, netloc)  # outside the lock: on Windows it may read the registry
        with self._lock:
            self._routes[(scheme, netloc)] = route
        return route

    def connection(self, scheme: str, host: str, port: int, route: Tuple[Any, ...], timeout: float) -> http.client.HTTPConnection:
        me = threading.current_thread()
        key = (scheme, host, port)
        dead: List[http.client.HTTPConnection] = []
        with self._lock:
            entry = self._threads.get(me.ident or 0)
            if entry is None or entry[0] is not me:
                # A new thread (or a thread id reused after its thread ended): close what threads that ended left open.
                for ident, (thread, conns) in list(self._threads.items()):
                    if thread is not me and not thread.is_alive():
                        dead.extend(conns.values())
                        del self._threads[ident]
                entry = (me, {})
                self._threads[me.ident or 0] = entry
            conn = entry[1].get(key)
            if conn is None:
                if route[0] == "tunnel":
                    conn = http.client.HTTPSConnection(route[1], route[2], timeout=timeout)
                    conn.set_tunnel(host, port, headers=route[3])
                elif scheme == "https":
                    conn = http.client.HTTPSConnection(host, port, timeout=timeout)
                else:
                    conn = http.client.HTTPConnection(host, port, timeout=timeout)
                entry[1][key] = conn
        for c in dead:
            c.close()
        return conn

    def discard(self, conn: http.client.HTTPConnection) -> None:
        """Closes a connection after an error and forgets it (the thread's next call opens a new one)."""
        with self._lock:
            entry = self._threads.get(threading.get_ident())
            if entry is not None:
                for k, c in list(entry[1].items()):
                    if c is conn:
                        del entry[1][k]
        conn.close()

    def open_connections(self) -> int:
        """Connections with an open socket (for tests and diagnostics)."""
        with self._lock:
            return sum(1 for _, conns in self._threads.values() for c in conns.values() if c.sock is not None)

    def close(self) -> None:
        with self._lock:
            conns = [c for _, cs in self._threads.values() for c in cs.values()]
            self._threads.clear()
            self._routes.clear()
        for c in conns:
            try:
                c.close()
            except OSError:
                pass


# ---- Deprecated keywords (K2 / K3, SDK 0.7.0) -------------------------------------------------------------------------
# The API speaks one time vocabulary: from / to / tf / q / type. Earlier names still work everywhere, but the methods
# document only the canonical keyword; an old one emits DeprecationWarning (pointing at your line) and is sent under the
# canonical name. Passing both names raises TypeError.

#: method -> {earlier keyword: canonical keyword}
RENAMED_PARAMS: Dict[str, Dict[str, str]] = {
    "whale_feed": {"since": "from_"},
    "radar_events": {"since": "from_"},
    "movements": {"since": "from_"},
    "heatmap": {"end": "to"},
    "heatmap_open_interest": {"end": "to"},
    "traders": {"search": "q"},
    "liquidations": {"market": "type"},
    "liquidation_summary": {"market": "type"},
    "market_history": {"interval": "tf"},
    "long_short_history": {"interval": "tf"},
    "long_short": {"tf": "interval"},
}
_LONG_SHORT_HISTORY = "the history mode of long_short() is deprecated; use long_short_history(coin, tf=..., from_=..., to=..., cursor=...)"
#: method -> {deprecated keyword without a new name in this method: what to use instead}
DEPRECATED_PARAMS: Dict[str, Dict[str, str]] = {
    "heatmap": {"step_minutes": "use tf= (column interval)", "layer": "its only value is the default 'real'; leave it out"},
    "long_short": {"from_": _LONG_SHORT_HISTORY, "to": _LONG_SHORT_HISTORY, "interval": _LONG_SHORT_HISTORY, "cursor": _LONG_SHORT_HISTORY},
}
#: method -> what to use instead
DEPRECATED_METHODS: Dict[str, str] = {
    "stats": "use status() (data['coverage'] and data['feeds']) and me() (your key); GET /stats answers until v2",
}

_quiet = threading.local()  # .on: AsyncBlockmetric reported the deprecations of this call already (worker thread)


def _deprecations(method: str, kw: Dict[str, Any], stacklevel: int = 4) -> Dict[str, Any]:
    """Moves earlier keyword names in ``kw`` to their canonical name and warns about every deprecated keyword or
    method; ``stacklevel`` = frames up to the caller's line (4: caller -> method -> this -> warn)."""

    def warn(message: str) -> None:
        if not getattr(_quiet, "on", False):
            warnings.warn(message, DeprecationWarning, stacklevel=stacklevel)

    if method in DEPRECATED_METHODS:
        warn(f"{method}() is deprecated: {DEPRECATED_METHODS[method]}.")
    retired = DEPRECATED_PARAMS.get(method, {})
    warned = set()
    for old, new in RENAMED_PARAMS.get(method, {}).items():
        value = kw.pop(old, None)
        if value is None:
            continue
        if kw.get(new) is not None:
            raise TypeError(f"{method}() got both {new}= and its deprecated name {old}=; pass {new}= only")
        warn(f"{method}(): {old}= is deprecated; {retired[new]}." if new in retired else f"{method}(): {old}= is deprecated; use {new}= (the same parameter).")
        if new in retired:
            warned.add(new)
        kw[new] = value
    for name, hint in retired.items():
        camel = _camel(name)
        if camel != name and kw.get(camel) is not None:
            if kw.get(name) is not None:
                raise TypeError(f"{method}() got both {name}= and {camel}=; pass one")
            kw[name] = kw.pop(camel)
        if kw.get(name) is not None and name not in warned:
            warn(f"{method}(): {name}= is deprecated; {hint}.")
    return kw


@dataclass
class RateLimit:
    """The rate-limit headers of a response (None where the server sent none)."""

    limit: Optional[int] = None
    remaining: Optional[int] = None
    reset: Optional[int] = None  # unix seconds when the minute window ends
    limit_day: Optional[int] = None  # requests per UTC day (X-RateLimit-Limit-Day), when the server sends it
    remaining_day: Optional[int] = None
    reset_day: Optional[int] = None  # unix seconds when the daily window ends
    overage: bool = False  # this request was billed as overage (X-Blockmetric-Overage: billed)


@dataclass
class ResponseInfo:
    """HTTP details of the response a result came from."""

    status: int
    request_id: Optional[str]
    rate_limit: RateLimit
    etag: Optional[str]
    not_modified: bool = False  # body served from the ETag cache after a 304
    deprecation: Optional[str] = None
    sunset: Optional[str] = None
    api_version: Optional[str] = None  # X-Blockmetric-Api-Version
    key_expires_at: Optional[str] = None  # X-Blockmetric-Key-Expires (sent when the key expires soon)
    headers: Dict[str, str] = field(default_factory=dict)
    keyless: bool = False  # the request went out without a key (keyless public access)
    #: ``meta.warnings`` of the answer ([] when it was served exactly as asked), e.g. code "history" when the window was
    #: cut to the plan's (keyless: PUBLIC_HISTORY_DAYS).
    warnings: List[Dict[str, Any]] = field(default_factory=list)
    history_days: Optional[int] = None  # meta.access.historyDays: days of history this caller may read


@dataclass
class LivePrices:
    """One step of :meth:`Blockmetric.live_prices`: the whole current state after a frame of ``channel=prices``."""

    #: coin -> its latest-trade row (``coin``, ``venue``, ``price``, ``ts``, ``ageSec``); every market with a live price.
    prices: Dict[str, LivePrice]
    #: "live" while the server's live hand-over is refreshed, "stale" when not for 20 s (prices = last trades received).
    feed: Optional[str]
    #: True when this frame replaced the whole state (on connect and after every reconnect).
    snapshot: bool
    #: Coins whose row came with this frame (they traded, or all of them on a snapshot).
    changed: List[str] = field(default_factory=list)
    #: Coins that left with this frame (no trade for 10 minutes).
    removed: List[str] = field(default_factory=list)
    #: When the server built the frame (ISO 8601).
    created_at: Optional[str] = None


class ApiResponse(dict):
    """The API envelope ``{"data": ..., "meta": ...}`` - a plain dict with ``last_response`` (ResponseInfo) attached."""

    last_response: ResponseInfo

    def __init__(self, body: Mapping[str, Any], info: ResponseInfo) -> None:
        super().__init__(body)
        self.last_response = info


class TextResponse(str):
    """A CSV or NDJSON body (:meth:`Blockmetric.text`) - a plain str with ``last_response`` (ResponseInfo) attached.
    The meta block of the JSON format is in the headers: ``next_cursor`` (next page, None on the last one) and
    ``last_response.headers`` (x-blockmetric-updated-at, -warnings, -restricted, -license)."""

    last_response: ResponseInfo

    def __new__(cls, text: str, info: ResponseInfo) -> "TextResponse":
        obj = super().__new__(cls, text)
        obj.last_response = info
        return obj

    @property
    def next_cursor(self) -> Optional[str]:
        """Cursor of the next page (``X-Blockmetric-Next-Cursor``), None on the last one."""
        return self.last_response.headers.get("x-blockmetric-next-cursor") or None


def _camel(name: str) -> str:
    head, *rest = name.split("_")
    return head + "".join(p[:1].upper() + p[1:] for p in rest)


def _int(v: Optional[str]) -> Optional[int]:
    try:
        return int(float(v)) if v not in (None, "") else None
    except ValueError:
        return None


def _float(v: Optional[str]) -> Optional[float]:
    try:
        return float(v) if v not in (None, "") else None
    except ValueError:
        return None


def retry_after_seconds(value: Optional[str], now: Optional[float] = None) -> Optional[float]:
    """``Retry-After`` as seconds: delta-seconds or an HTTP date (RFC 9110 section 10.2.3)."""
    if value is None or value.strip() == "":
        return None
    seconds = _float(value.strip())
    if seconds is not None:
        return seconds
    try:
        when = email.utils.parsedate_to_datetime(value.strip())
    except (TypeError, ValueError, IndexError):
        return None
    if when is None:
        return None
    return max(0.0, float(int(when.timestamp() - (time.time() if now is None else now) + 0.999)))


def wait_seconds(status: int, headers: Mapping[str, str], now: Optional[float] = None) -> Optional[float]:
    """Seconds to wait after a 429 / 503: ``Retry-After``, else what the rate-limit headers of a 429 say
    (``X-RateLimit-Reset`` of a used-up minute, or the first used-up window of ``RateLimit``, ``"minute";r=0;t=12``).
    ``headers`` with lower-case names."""
    after = retry_after_seconds(headers.get("retry-after"), now)
    if after is not None or status != 429:
        return after
    reset = _int(headers.get("x-ratelimit-reset"))
    if _int(headers.get("x-ratelimit-remaining")) == 0 and reset is not None:
        return max(0.0, float(int(reset - (time.time() if now is None else now) + 0.999)))
    for part in (headers.get("ratelimit") or "").split(","):
        r = re.search(r";\s*r=(\d+)", part)
        t = re.search(r";\s*t=(\d+)", part)
        if r and t and int(r.group(1)) == 0:
            return float(t.group(1))
    return None


def _time_text(v: _dt.date) -> str:
    """A datetime as ISO 8601 in UTC with milliseconds (naive = UTC), a date as YYYY-MM-DD (the start of that UTC day)."""
    if isinstance(v, _dt.datetime):
        if v.tzinfo is not None:
            v = v.astimezone(_dt.timezone.utc).replace(tzinfo=None)
        return v.isoformat(timespec="milliseconds") + "Z"
    return v.isoformat()


def _encode_query(query: Mapping[str, QueryValue]) -> str:
    pairs = []
    for k, v in query.items():
        if v is None or v == "":
            continue
        if isinstance(v, _dt.date):
            v = _time_text(v)
        elif isinstance(v, bool):
            v = "true" if v else "false"
        elif isinstance(v, (list, tuple)):
            v = ",".join(str(x) for x in v)
        pairs.append((k, str(v)))
    return f"?{urllib.parse.urlencode(pairs)}" if pairs else ""


#: A ``bye`` after which the next connect starts without backoff: the planned ends (hour reached, server restart).
PLANNED_BYE_REASONS = ("max_duration", "restart")


def reconnect_jitter(seconds: float, rnd: Optional[Callable[[], float]] = None) -> float:
    """A stream reconnect waits between once and twice the server's suggestion."""
    return seconds * (1.0 + (rnd or random.random)())


def seconds_to_utc_midnight(now: Optional[float] = None) -> float:
    """Seconds until the next 00:00 UTC (the daily limits reset then)."""
    t = time.time() if now is None else now
    return max(1.0, float(int((t // 86400 + 1) * 86400 - t + 0.999)))


def day_limit_pause(e: BlockmetricError, now: Optional[float] = None, rnd: Optional[Callable[[], float]] = None) -> float:
    """follow() after a used-up day: seconds until the reset the server gave (Retry-After of the 429
    daily_limit_exceeded, else the next 00:00 UTC), plus up to 5 minutes, so the clients of one day do not all come
    back in the first second after midnight."""
    base = e.retry_after if e.retry_after is not None else seconds_to_utc_midnight(now)
    return float(base) + (rnd or random.random)() * 300.0


def _backoff(attempt: int) -> float:
    """Exponential backoff with +-25 % jitter: 0.5 s, 1 s, 2 s, 4 s, then 8 s."""
    return min(8.0, 0.5 * 2**attempt) * (0.75 + random.random() * 0.5)


def _error_from(status: int, headers: Mapping[str, str], text: str) -> BlockmetricError:
    err: Dict[str, Any] = {}
    parsed_json = False
    try:
        parsed = json.loads(text) if text else None
        parsed_json = True
        if isinstance(parsed, dict) and isinstance(parsed.get("error"), dict):
            err = parsed["error"]
    except ValueError:
        pass
    code = err.get("code") or ("internal_error" if status >= 500 else "rate_limited" if status == 429 else "invalid_response")
    message = err.get("message") or (f"HTTP {status}" if parsed_json else f"HTTP {status}: {text[:120]}")
    return error_from_code(
        code,
        message,
        status=status,
        request_id=err.get("request_id") or headers.get("x-request-id"),
        doc_url=err.get("doc_url"),
        retry_after=wait_seconds(status, headers),
        param=err.get("param") if isinstance(err.get("param"), str) else None,
        retryable=err.get("retryable") if isinstance(err.get("retryable"), bool) else None,
    )


def _rate_limit(headers: Mapping[str, str]) -> RateLimit:
    return RateLimit(
        _int(headers.get("x-ratelimit-limit")),
        _int(headers.get("x-ratelimit-remaining")),
        _int(headers.get("x-ratelimit-reset")),
        _int(headers.get("x-ratelimit-limit-day")),
        _int(headers.get("x-ratelimit-remaining-day")),
        _int(headers.get("x-ratelimit-reset-day")),
        (headers.get("x-blockmetric-overage") or "").lower() == "billed",
    )


def _item_id(item: Any) -> Optional[str]:
    v = item.get("id") if isinstance(item, dict) else None
    return str(v) if isinstance(v, (int, str)) and not isinstance(v, bool) else None


def _socket_of(res: Any) -> Optional[socket.socket]:
    """The socket under an urllib response (best effort; used to interrupt a blocking read on stop)."""
    try:
        return res.fp.raw._sock  # type: ignore[no-any-return]
    except AttributeError:
        return None


class Blockmetric:
    """Blockmetric API client. Every method returns the envelope ``{"data", "meta"}`` (an :class:`ApiResponse`).

    The key defaults to ``BLOCKMETRIC_API_KEY``, the base URL to ``BLOCKMETRIC_BASE_URL`` (then the production URL baked in
    at release time). Without a key the client uses keyless public access (header ``X-Blockmetric-Access: public``):
    free-tier data with ``PUBLIC_PER_MINUTE`` requests per minute and ``PUBLIC_PER_DAY`` per day per IP address and
    ``PUBLIC_HISTORY_DAYS`` day(s) of history, with a one-time hint on stderr. ``public_access=True`` = the same
    without that hint, ``public_access=False`` = a key is required (every call without one raises ``unauthorized``
    before any request, as up to 0.5.0). A key always wins. In keyless mode the client sends at most
    ``keyless_requests_per_minute`` requests a minute (default ``KEYLESS_REQUESTS_PER_MINUTE``, one under the server's
    limit; further calls wait), ``pages()`` / ``paginate()`` stop after ``KEYLESS_MAX_PAGES`` pages unless ``max_pages``
    is passed, and ``follow()`` polls every ``KEYLESS_FOLLOW_INTERVAL`` seconds. ``hints=False`` switches the keyless
    hints off, ``on_hint(message, kind)`` receives them instead of stderr.

    Retries 429 / 5xx / timeouts / network errors (never another 4xx) with exponential backoff and jitter, at most
    ``max_retries`` times (capped at ``MAX_RETRIES_CAP``), honouring ``Retry-After`` up to ``max_retry_delay`` seconds
    (a longer wait, e.g. the daily limit, fails immediately) and ``max_retry_total`` seconds of waiting per call.
    ``user_agent`` names your app; it is put in front of the SDK's own User-Agent. ``on_retry(info)`` is called before
    every retry, ``on_warning(warning, info)`` for every entry of ``meta.warnings``.

    Keep-alive (0.7.0): each thread keeps one open connection per host and reuses it for every call (a connection the
    server closed while idle is replaced once, before any byte of the answer). Redirects are never followed, so the key
    never reaches another host. Through a proxy (``HTTPS_PROXY`` etc., or the system settings urllib reads) https URLs go
    through a CONNECT tunnel on the kept connection; a plain http URL through a proxy uses urllib with one connection per
    call. :meth:`close` (or ``with Blockmetric() as client:``) closes the connections; the client stays usable. The live
    stream has a connection of its own.

    Timeouts: ``timeout`` (30 s) is the wait for the answer once connected; ``connect_timeout`` (default
    ``DEFAULT_CONNECT_TIMEOUT`` = 10 s, never longer than ``timeout``; ``None`` = the same as ``timeout``) is the wait
    for the TCP connection, the proxy tunnel and the TLS handshake, so a host that does not answer fails (and is retried)
    after seconds instead of half a minute per attempt. It applies to the kept connections of the calls; the live stream
    and plain http through a proxy keep one timeout for both.
    """

    webhooks = _webhooks

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        timeout: float = 30.0,
        max_retries: int = 3,
        max_retry_delay: float = 60.0,
        etag_cache: bool = False,
        user_agent: Optional[str] = None,
        on_retry: Optional[Callable[[Dict[str, Any]], None]] = None,
        on_warning: Optional[Callable[[Any, Dict[str, Any]], None]] = None,
        public_access: Optional[bool] = None,
        keyless_requests_per_minute: Optional[int] = None,
        max_retry_total: float = 120.0,
        hints: bool = True,
        on_hint: Optional[Callable[[str, str], None]] = None,
        connect_timeout: Optional[float] = DEFAULT_CONNECT_TIMEOUT,
    ) -> None:
        base = base_url or os.environ.get("BLOCKMETRIC_BASE_URL") or DEFAULT_BASE_URL
        if not base:
            raise error_from_code("config", 'No base URL: pass base_url="https://api.blockmetric.io/v1" or set BLOCKMETRIC_BASE_URL.')
        self.base_url = base.rstrip("/")
        self.api_key = api_key or os.environ.get("BLOCKMETRIC_API_KEY")
        self.timeout = timeout
        #: Seconds to wait for a new connection (TCP, proxy tunnel, TLS); None = the same as ``timeout``.
        self.connect_timeout = connect_timeout
        self.max_retries = min(MAX_RETRIES_CAP, max(0, int(max_retries)))
        self.max_retry_delay = max_retry_delay
        self.max_retry_total = max_retry_total
        #: True when this client calls without a key (keyless public access).
        self.keyless = not self.api_key and public_access is not False
        per_minute = min(PUBLIC_PER_MINUTE, max(1, int(keyless_requests_per_minute if keyless_requests_per_minute is not None else KEYLESS_REQUESTS_PER_MINUTE)))
        self._limiter: Optional[RollingLimiter] = RollingLimiter(per_minute) if self.keyless else None
        self.hints = hints
        self.on_hint = on_hint
        # An explicit public_access=True needs no reminder that no key is set.
        self._hinted: "set[str]" = {"keyless"} if public_access is True else set()
        self._day_used_up_until = 0.0
        self._day_used_up_message = ""
        self._day_used_up_code = "daily_limit_exceeded"
        # The comment says whether the client runs without a key.
        sdk = f"blockmetric-python/{__version__} ({'keyless; ' if self.keyless else ''}api {API_VERSION}; python {platform.python_version()})"
        self.user_agent = f"{user_agent} {sdk}" if user_agent else sdk
        self.on_retry = on_retry
        self.on_warning = on_warning
        self._cache: Optional[Dict[str, Any]] = {} if etag_cache else None
        #: ResponseInfo of the most recent request of this client (also on every result as ``.last_response``).
        self.last_response: Optional[ResponseInfo] = None
        self._pool = _ConnectionPool()
        # Closes the kept connections when the client is garbage-collected or the interpreter exits.
        self._finalizer = weakref.finalize(self, self._pool.close)

    def __repr__(self) -> str:
        return f"Blockmetric(base_url={self.base_url!r}, api_key={'set' if self.api_key else 'none (keyless)' if self.keyless else 'missing'})"

    def close(self) -> None:
        """Closes the kept-alive connections of every thread. The client stays usable: the next call opens a new
        connection. Call it when no call of this client is running (a running one would fail and be retried)."""
        self._pool.close()

    def __enter__(self) -> "Blockmetric":
        return self

    def __exit__(self, *exc: Any) -> None:
        self.close()

    def _hint(self, kind: str, message: str) -> None:
        """A keyless hint, each kind once: to on_hint (per client) or to stderr (per process)."""
        if not self.hints or kind in self._hinted:
            return
        self._hinted.add(kind)
        if self.on_hint:
            self.on_hint(message, kind)
            return
        if kind in _hinted_on_stderr:
            return
        _hinted_on_stderr.add(kind)
        print(f"[blockmetric] {message}", file=sys.stderr)

    def _no_key(self) -> BlockmetricError:
        return error_from_code("unauthorized", f"No API key: pass api_key=... or set BLOCKMETRIC_API_KEY (free key: {KEY_URL}), or allow keyless access with public_access=True ({_KEYLESS_TEXT}).")

    # ---- Endpoints ---------------------------------------------------------------------------------------------------

    def markets(self, *, venue: Optional[str] = None, coin: Optional[str] = None, limit: Optional[int] = None, type: Optional[str] = None, deployer: Optional[str] = None, **extra: QueryValue) -> MarketsResponse:
        """Latest market state of one venue (default hyperliquid). ``coin``: one name or several, comma-separated
        (``"BTC,ETH"``); ``limit``: the first rows (largest open interest first). Hyperliquid only (API 1.44.0):
        ``type`` core | hip3 | a HIP-3 asset type (stock, equity, etf, index, commodity, currency, rates,
        crypto-index, other) and ``deployer`` (``"xyz"`` for ``xyz:TSLA``). Without them every market."""
        return self.call("markets", venue=venue, coin=coin, limit=limit, type=type, deployer=deployer, **extra)  # type: ignore[return-value]

    def market_history(self, coin: str, *, venue: Optional[str] = None, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> MarketHistoryResponse:
        """Market history of a coin on one venue: mark, funding, open interest and the long/short ratio per bucket, on
        Hyperliquid also oracle, premium and impact bid / ask. ``venue`` hyperliquid (default) | lighter | binance |
        bybit, and gate | htx | kucoin | aster | bitget while that venue is switched on; ``tf`` 5m | 1h | 1d (one bucket per UTC day with ``fundingHourlyMean``, API 1.92.0); optional ``from_`` / ``to`` (ISO 8601) / ``limit``. Older buckets:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored). ``interval=`` is the deprecated name of ``tf``."""
        kw = _deprecations("market_history", dict(extra, tf=tf))
        return self.call("market_history", path={"coin": coin}, venue=venue, from_=from_, to=to, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def market_stress(self, coin: str, *, move: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> MarketStressResponse:
        """Liquidation stress test of a Hyperliquid coin: tracked notional reached by a fall or rise of 1, 2, 5, 10 and 20 %,
        per band and cumulative, with the resting order book. `move` (custom move in percent, e.g. -7.5) and `limit` need Pro,
        Desk or Business. Arithmetic over observed positions, not a forecast."""
        return self.call("market_stress", path={"coin": coin}, move=move, limit=limit, **extra)  # type: ignore[return-value]

    def market_concentration(self, coin: str, **extra: QueryValue) -> MarketConcentrationResponse:
        """Position concentration of a Hyperliquid coin: share of the tracked long and short notional held by the largest 1, 5
        and 10 wallets, with the change over 24 hours."""
        return self.call("market_concentration", path={"coin": coin}, **extra)  # type: ignore[return-value]

    def funding(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> FundingResponse:
        """Cross-venue funding board: per coin the funding and open interest of every venue (``byVenue``). Since
        API 1.94.0 also dYdX (its one rate per market) and GMX (open interest only, one side = half of ``oiStatedUsd``; a
        pool venue has one rate per side, see ``dex_markets("gmx")``)."""
        return self.call("funding", coin=coin, limit=limit, **extra)  # type: ignore[return-value]

    def funding_heatmap(self, *, venue: Optional[str] = None, days: Optional[int] = None, coin: Optional[str] = None, cursor: Optional[str] = None, **extra: QueryValue) -> FundingHeatmapResponse:
        """Funding heatmap of one venue (API 1.52.0): the largest coins as rows, funding per UTC day (per week above 365
        days) and the cumulative funding of each coin over the window. ``venue`` hyperliquid | lighter | binance | bybit,
        ``days`` up to the plan history, ``coin`` for one row. Next page of rows: ``cursor=res["meta"]["nextCursor"]``
        (None after the last row)."""
        return self.call("funding_heatmap", venue=venue, days=days, coin=coin, cursor=cursor, **extra)  # type: ignore[return-value]

    def open_interest(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> OpenInterestResponse:
        """Open interest of one coin on every venue over time (API 1.52.0), oldest first: per bucket (``tf`` 1h | 1d) the
        value of each venue and their total, plus the current value and share of each venue. dYdX and GMX are among the
        venues since API 1.94.0 (GMX counted as one side, ``longPlusShortUsd`` as GMX states it). Older buckets:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored)."""
        return self.call("open_interest", path={"coin": coin}, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def coins(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CoinsResponse:
        """Hyperliquid coins with market data. ``coin``: one name or several, comma-separated; ``limit``: the first rows."""
        return self.call("coins", coin=coin, limit=limit, **extra)  # type: ignore[return-value]

    def long_short(self, *, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, interval: Optional[str] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> LongShortResponse:
        """Long/short positioning per coin now: tracked Hyperliquid positions and the account ratios of the exchanges.
        Every row carries ``changes`` (API 1.93.0): per measure the ratio 4h, 24h, 7d and 30d ago and the change since
        (None where the stored history does not reach); 90d and 1y on plans with that much history (API 1.95.0).

        Deprecated: the history mode (``coin`` with ``from_`` / ``to`` / ``interval`` / ``tf`` / ``cursor``) warns and
        still works; use :meth:`long_short_history` for the stored history of a coin."""
        kw = _deprecations("long_short", dict(extra, from_=from_, to=to, interval=interval, cursor=cursor))
        return self.call("long_short", coin=coin, limit=limit, **kw)  # type: ignore[return-value]

    def long_short_history(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> LongShortHistoryResponse:
        """Long/short history of one coin (API 1.51.0), oldest first: tracked Hyperliquid positions and the account ratios
        of the exchanges per bucket (``tf`` 5m | 1h | 1d, optional ``from_`` / ``to`` (ISO 8601) / ``limit``). Older
        buckets: ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored). ``interval=`` is the deprecated
        name of ``tf``."""
        kw = _deprecations("long_short_history", dict(extra, tf=tf))
        return self.call("long_short_history", path={"coin": coin}, from_=from_, to=to, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def liquidations(self, *, coin: Optional[str] = None, venue: Optional[str] = None, side: Optional[str] = None, type: Optional[str] = None, min_usd: Optional[float] = None, since_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, suspect: Optional[str] = None, **extra: QueryValue) -> LiquidationsResponse:
        """Liquidations feed, newest first (paginated: see :meth:`paginate`; new ones as they come: :meth:`follow`).
        ``side`` long | short, ``type="hip3"`` (builder-deployed markets only), ``min_usd``; the window is ``from_`` /
        ``to`` (ISO 8601) or ``since_minutes`` (the last N minutes until now); ``after`` polls forward from an id (oldest
        first); ``suspect="include"`` also lists the prints that failed our plausibility check, each row then carrying
        ``suspect`` (API 1.72.0). Deprecated: ``market=`` (the earlier name of ``type``)."""
        kw = _deprecations("liquidations", dict(extra, type=type))
        return self.call("liquidations", coin=coin, venue=venue, side=side, min_usd=min_usd, since_minutes=since_minutes, from_=from_, to=to, after=after, limit=limit, cursor=cursor, suspect=suspect, **kw)  # type: ignore[return-value]

    def liquidation_summary(self, *, coin: Optional[str] = None, hours: Optional[int] = None, type: Optional[str] = None, from_: Optional[TimeValue] = None, **extra: QueryValue) -> LiquidationSummaryResponse:
        """Liquidation totals of the last hours (default 24), or from ``from_`` (ISO 8601) until now; ``type="hip3"``
        for builder-deployed markets only (``market=`` is its deprecated name)."""
        kw = _deprecations("liquidation_summary", dict(extra, type=type))
        return self.call("liquidation_summary", coin=coin, hours=hours, from_=from_, **kw)  # type: ignore[return-value]

    def liquidations_by_price(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, venue: Optional[str] = None, step: Optional[Union[float, str]] = None, **extra: QueryValue) -> LiquidationsByPriceResponse:
        """Liquidations of one coin per price step (API 1.58.0): the stored prints of every venue the API serves, longs and
        shorts apart (USD and count), with ``priceNow``, ``totals`` and ``halfBand`` (the narrowest range holding half of
        the USD). ``hours`` (default 24, also "7d", up to 90 days within the plan history) or ``from_`` (ISO 8601),
        ``venue`` ("all" or one venue), ``step`` ("auto" or a step in USD). Binance amounts are a lower bound (at most the
        largest liquidation of a symbol per second is visible there)."""
        return self.call("liquidations_by_price", coin=coin, hours=hours, from_=from_, venue=venue, step=step, **extra)  # type: ignore[return-value]

    def candles(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, price: Optional[str] = None, market: Optional[str] = None, volume: Optional[str] = None, **extra: QueryValue) -> CandlesResponse:
        """Price candles (OHLC) of a coin: tf 5m | 15m | 1h | 4h | 1d, optional from / to (ISO 8601) / limit.

        ``price="oracle"``: Hyperliquid oracle price candles (no volume). ``market="spot"``: trade candles of a
        Hyperliquid spot pair quoted in USDC (``data["spot"]`` names the pair); ``coin`` is then a perp coin (BTC), a spot
        token (PURR) or a pair key from :meth:`spot_pairs` (@142). Every candle carries ``volumeAllUsd``, the volume of every
        perpetual venue that covers the whole bucket, summed (None where none does); ``volume="venues"`` adds
        ``volumeByVenue``, the parts per venue (API 1.70.0).
        """
        if from_ is not None:
            extra["from"] = from_
        return self.call("candles", path={"coin": coin}, tf=tf, to=to, limit=limit, price=price, market=market, volume=volume, **extra)  # type: ignore[return-value]

    def spot_pairs(self, *, limit: Optional[int] = None, **extra: QueryValue) -> SpotPairsResponse:
        """Every Hyperliquid USDC spot pair ``candles(..., market="spot")`` serves: key, token names, 24h volume, live."""
        return self.call("spot_pairs", limit=limit, **extra)  # type: ignore[return-value]

    def liqmap(self, coin: str, *, leverage: Optional[str] = None, **extra: QueryValue) -> LiqMapResponse:
        """Current liquidation map of a coin from tracked positions. ``leverage="10-25,25+"`` (API 1.77.0, plans with the
        leverage filter) keeps only positions in those bands (1-5, 5-10, 10-25, 25+) and adds ``data["leverage"]``. ``data["pressure"]``
        (API 1.93.0): long against short liquidations within 1, 2, 5 and 10 % of the mark."""
        return self.call("liqmap", path={"coin": coin}, leverage=leverage, **extra)  # type: ignore[return-value]

    def heatmap(
        self,
        coin: str,
        *,
        tf: Optional[str] = None,
        hours: Optional[int] = None,
        from_: Optional[TimeValue] = None,
        to: Optional[TimeValue] = None,
        cells: Optional[str] = None,
        columns: Optional[str] = None,
        clusters: Optional[int] = None,
        venue: Optional[str] = None,
        levels: Optional[str] = None,
        step_minutes: Optional[int] = None,
        layer: Optional[str] = None,
        **extra: QueryValue,
    ) -> HeatmapResponse:
        """Liquidation heatmap over time (price x time grid of USD).

        ``tf`` = column interval (1m | 5m | 15m | 1h | 4h | 12h | 1d - pass it for exact columns), ``hours`` = window,
        ``to`` = end of the window (ISO 8601, needs ``tf``) to page back in time, ``from_`` (ISO 8601) instead of
        ``hours``: the whole hours from it to ``to``. ``cells="sides"`` (recommended) sends ``longCells`` and
        ``shortCells`` only, about half the size, with every value (``cells`` is their sum and comes empty);
        ``"total"`` only the summed ``cells``; ``"all"`` (default) both. ``clusters=5`` = the largest clusters of the
        newest column computed by the API. ``venue`` = hyperliquid (default) | lighter | all (the real per-venue layers
        added per column). ``columns="live"`` keeps only the live columns. :func:`blockmetric.heatmap_clusters` finds the
        largest clusters of any column on the client (it reads ``longCells`` / ``shortCells``: use ``"sides"`` or
        ``"all"``). ``levels="all"`` (API 1.74.0, tf 5m or coarser) = every stored level in equal rows from the lowest to
        the highest, with ``data.far`` (USD beyond ±50 % of the price). Deprecated: ``end=`` (the earlier name of ``to``),
        ``step_minutes`` (use ``tf``) and ``layer``.
        """
        kw = _deprecations("heatmap", dict(extra, to=to, step_minutes=step_minutes, layer=layer))
        return self.call("heatmap", path={"coin": coin}, tf=tf, hours=hours, from_=from_, cells=cells, columns=columns, clusters=clusters, venue=venue, levels=levels, **kw)  # type: ignore[return-value]

    def heatmap_open_interest(self, coin: str, *, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, venue: Optional[str] = None, band_pct: Optional[float] = None, **extra: QueryValue) -> HeatmapOpenInterestResponse:
        """Open interest added and removed on the exchanges per price band (5-minute steps of their published open
        interest; no leverage assumed). Window: ``hours`` or ``from_``, ending at ``to`` (ISO 8601, default now);
        ``end=`` is the deprecated name of ``to``. ``venue``: all (the exchanges, default) or one venue such as
        ``hyperliquid`` or ``gate`` (API 1.89.0)."""
        kw = _deprecations("heatmap_open_interest", dict(extra, to=to))
        return self.call("heatmap_open_interest", path={"coin": coin}, hours=hours, from_=from_, venue=venue, band_pct=band_pct, **kw)  # type: ignore[return-value]

    def heatmap_wallets(self, coin: str, *, lo: Optional[float] = None, hi: Optional[float] = None, price: Optional[float] = None, clusters: Optional[int] = None, side: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> HeatmapWalletsResponse:
        """Tracked wallets with their liquidation price in a band now: lo + hi, price, or clusters (default 3 levels above and below the mark)."""
        return self.call("heatmap_wallets", path={"coin": coin}, lo=lo, hi=hi, price=price, clusters=clusters, side=side, min_usd=min_usd, limit=limit, **extra)  # type: ignore[return-value]

    def vaults(self, *, sort: Optional[str] = None, min_tvl: Optional[float] = None, closed: Optional[bool] = None, q: Optional[str] = None, limit: Optional[int] = None, minTvl: Optional[float] = None, **extra: QueryValue) -> VaultsResponse:
        """Hyperliquid vaults by TVL, APR, PnL, followers or age (Free: the 25 largest by TVL). ``minTvl`` is the
        earlier spelling of ``min_tvl`` and still works."""
        if min_tvl is not None and minTvl is not None:
            raise TypeError("vaults(): pass min_tvl or minTvl, not both")
        return self.call("vaults", sort=sort, minTvl=min_tvl if min_tvl is not None else minTvl, closed=closed, q=q, limit=limit, **extra)  # type: ignore[return-value]

    def hyperliquid_protocol(self, *, days: Optional[int] = None, recent: Optional[int] = None, **extra: QueryValue) -> HyperliquidProtocolResponse:
        """Hyperliquid protocol state: Assistance Fund buybacks, HYPE supply and HLP."""
        return self.call("hyperliquid_protocol", days=days, recent=recent, **extra)  # type: ignore[return-value]

    def correlation(self, *, coins: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CorrelationResponse:
        """Correlation and beta of daily returns to BTC over the windows of your plan."""
        return self.call("correlation", coins=coins, limit=limit, **extra)  # type: ignore[return-value]

    def scoreboard(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> ScoreboardResponse:
        """Cluster scoreboard: how often big liquidation clusters were reached; with coin also the clusters now and how often similar past ones were reached."""
        return self.call("scoreboard", coin=coin, limit=limit, **extra)  # type: ignore[return-value]

    def cluster_observations(self, *, coin: Optional[str] = None, side: Optional[str] = None, outcome: Optional[str] = None, horizon: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ClusterObservationsResponse:
        """Single cluster observations with their outcome (reached | not_reached | open) for one horizon (4, 24 or 72 hours),
        newest first. Every key and keyless access read the newest 200 observations; older ones and CSV need Desk or Business. Older rows: ``cursor=res["meta"]["nextCursor"]``."""
        if from_ is not None:
            extra["from"] = from_
        return self.call("cluster_observations", coin=coin, side=side, outcome=outcome, horizon=horizon, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def top_positions(self, *, coin: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, cursor: Optional[str] = None, venue: Optional[str] = None, **extra: QueryValue) -> TopPositionsResponse:
        """Largest tracked positions (paginated); venue = hyperliquid (default) | lighter."""
        return self.call("top_positions", coin=coin, side=side, min_usd=min_usd, limit=limit, cursor=cursor, venue=venue, **extra)  # type: ignore[return-value]

    def whales(self, *, sort: Optional[str] = None, coin: Optional[str] = None, labelled: Optional[bool] = None, limit: Optional[int] = None, venue: Optional[str] = None, **extra: QueryValue) -> WhalesResponse:
        """Whale leaderboard (sort: size | pnl | near_liq | liquidated; venue: hyperliquid (default) | lighter, which takes size | pnl)."""
        return self.call("whales", sort=sort, coin=coin, labelled=labelled, limit=limit, venue=venue, **extra)  # type: ignore[return-value]

    def whale_feed(self, *, coin: Optional[str] = None, min_usd: Optional[float] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleFeedResponse:
        """Whale position changes, newest first (paginated); window ``from_`` / ``to`` (ISO 8601). ``since=`` is the
        deprecated name of ``from_``."""
        kw = _deprecations("whale_feed", dict(extra, from_=from_))
        return self.call("whale_feed", coin=coin, min_usd=min_usd, to=to, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def wallet(self, address: str, *, limit: Optional[int] = None, venue: Optional[str] = None, **extra: QueryValue) -> WalletResponse:
        """One tracked wallet: positions, recent events, totals. ``venue`` = lighter | lighter_rh | dydx | gmx: the wallet on that venue (accounts, open positions and, since API 1.91.0, its moves between two reads; a dydx1 address selects dydx)."""
        return self.call("wallet", path={"address": address}, limit=limit, venue=venue, **extra)  # type: ignore[return-value]

    def wallet_history(self, address: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, positions: Optional[str] = None, venue: Optional[str] = None, **extra: QueryValue) -> WalletHistoryResponse:
        """One wallet over time: its open book once a day and, for a vault, its account value and PnL (window ``from_`` / ``to``, ISO 8601; ``positions``: latest | all; ``venue``: hyperliquid, or lighter | lighter_rh | dydx | gmx for that venue's daily snapshot since API 1.91.0)."""
        return self.call("wallet_history", path={"address": address}, from_=from_, to=to, positions=positions, venue=venue, **extra)  # type: ignore[return-value]

    def wallet_activity(self, address: str, *, limit: Optional[int] = None, **extra: QueryValue) -> WalletActivityResponse:
        """One wallet's time line of Hyperliquid position changes and on-chain transfers (newest first, ``limit`` items), events per weekday and UTC hour (``heatmap``) and its transfers with exchange addresses (``exchangeFlows``), over the plan history (API 1.77.0)."""
        return self.call("wallet_activity", path={"address": address}, limit=limit, **extra)  # type: ignore[return-value]

    def spot_perp_flow(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, step_minutes: Optional[int] = None, **extra: QueryValue) -> SpotPerpResponse:
        """CVD spot vs perp of a coin (API 1.65.0): taker delta of spot and of the perpetual market over the same bars, with ``reading`` (aligned, diverging, flat) and the cumulative ``points``."""
        return self.call("spot_perp_flow", path={"coin": coin}, hours=hours, from_=from_, step_minutes=step_minutes, **extra)  # type: ignore[return-value]

    def basis(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, tf: Optional[str] = None, **extra: QueryValue) -> BasisResponse:
        """Basis of a coin (API 1.65.0): perp vs index now per venue (``now``) and over time (``series``: Hyperliquid perp vs oracle, exchange perp vs spot), as fractions; ``termStructure`` is null (no dated futures)."""
        return self.call("basis", path={"coin": coin}, hours=hours, from_=from_, to=to, tf=tf, **extra)  # type: ignore[return-value]

    def whales_vs_crowd(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> WhalesVsCrowdResponse:
        """Whales vs crowd on a coin or "ALL" (API 1.65.0): long share of tracked accounts worth $10M or more (by value) against the crowd below $10M (by accounts), now and over time, with the gap."""
        return self.call("whales_vs_crowd", path={"coin": coin}, hours=hours, from_=from_, to=to, **extra)  # type: ignore[return-value]

    def fresh_wallets(self, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, within_hours: Optional[int] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> FreshWalletsResponse:
        """Freshly funded accounts (API 1.65.0): wallets that deposited into Hyperliquid's bridge and opened a position within ``within_hours``, new to our records."""
        return self.call("fresh_wallets", hours=hours, from_=from_, within_hours=within_hours, min_usd=min_usd, limit=limit, **extra)  # type: ignore[return-value]

    def daily_positions(self, venue: str, *, coin: Optional[str] = None, days: Optional[int] = None, limit: Optional[int] = None, **extra: QueryValue) -> PositionsDailyResponse:
        """Daily snapshot of the positions on a venue (API 1.65.0; ``venue``: lighter, lighter_rh, dydx or gmx): totals per day for a coin or ALL and the largest positions of the newest day."""
        return self.call("daily_positions", venue=venue, coin=coin, days=days, limit=limit, **extra)  # type: ignore[return-value]

    def insurance_fund(self, venue: str, *, asset: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, **extra: QueryValue) -> InsuranceFundResponse:
        """Insurance fund of an exchange (API 1.68.0): the balances the exchange reports per asset and pool now, and one ``asset`` over time (``history``); ``data`` is None until a figure of the venue is stored."""
        return self.call("insurance_fund", path={"venue": venue}, asset=asset, from_=from_, to=to, limit=limit, **extra)  # type: ignore[return-value]

    def dex_markets(self, venue: str, *, coin: Optional[str] = None, hours: Optional[Union[int, str]] = None, **extra: QueryValue) -> DexMarketsResponse:
        """Market series of dYdX or GMX (API 1.68.0; ``venue``: dydx or gmx): every market's newest bucket, or one ``coin`` over ``hours`` (open interest, funding of both sides, borrowing, long / short, volume)."""
        return self.call("dex_markets", path={"venue": venue}, coin=coin, hours=hours, **extra)  # type: ignore[return-value]

    def spreads(self, *, coin: Optional[str] = None, venue: Optional[str] = None, min_gap_bps: Optional[float] = None, min_size_usd: Optional[float] = None, quote: Optional[str] = None, sort: Optional[str] = None, check: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> SpreadsResponse:
        """Perp price spreads between venues (API 1.72.0): per coin the highest and the lowest venue, the gap (fraction and bps), the resting size within 1% on the facing sides, the funding difference and the age of every price; ``data.stablecoins`` holds the stablecoin board. ``quote``: any | same; ``sort``: gap | size | funding | coin; ``check=include`` lists gaps of 20% or more apart."""
        return self.call("spreads", coin=coin, venue=venue, min_gap_bps=min_gap_bps, min_size_usd=min_size_usd, quote=quote, sort=sort, check=check, limit=limit, **extra)  # type: ignore[return-value]

    def spread_history(self, coin: str, *, a: Optional[str] = None, b: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> SpreadHistoryResponse:
        """Price gap of one venue pair of a coin over time (API 1.77.0): per point both stored prices, the gap
        (``gapPct``, a fraction) and the bucket; ``data["stats"]`` holds last, median, min and max. ``a`` / ``b`` default
        to the venues with the highest and the lowest price now; ``hours`` (default 168) or ``from_`` / ``to`` inside the
        plan history."""
        return self.call("spread_history", path={"coin": coin}, a=a, b=b, hours=hours, from_=from_, to=to, **extra)  # type: ignore[return-value]

    def whale_stops_history(self, coin: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleStopsHistoryResponse:
        """The stop / take-profit map of a coin every 15 minutes, newest first (API 1.100.0; window ``from_`` / ``to``, ISO 8601)."""
        return self.call("whale_stops_history", coin=coin, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def whale_order_history(self, coin: str, *, address: Optional[str] = None, kind: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleOrdersHistoryResponse:
        """Every large stop, take-profit and limit order of the largest wallets on a coin: seen, changed, gone (API 1.100.0; ``kind``: stop | take_profit | limit)."""
        return self.call("whale_order_history", coin=coin, address=address, kind=kind, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def trader_history(self, address: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> TraderHistoryResponse:
        """One trader on the leaderboard per UTC day: account value, PnL, volume and rank of every window (API 1.100.0)."""
        return self.call("trader_history", path={"address": address}, from_=from_, to=to, **extra)  # type: ignore[return-value]

    def context_windows(self, *, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ContextWindowsResponse:
        """Hyperliquid market context second by second from 10 minutes before to 10 minutes after large events (API 1.100.0)."""
        return self.call("context_windows", coin=coin, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def spot_pair_history(self, pair: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SpotPairHistoryResponse:
        """Our readings of one Hyperliquid spot pair: mark, mid, 24h volume and supply every 5 minutes (API 1.100.0)."""
        return self.call("spot_pair_history", path={"pair": pair}, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def whale_stops(self, *, coin: Optional[str] = None, **extra: QueryValue) -> WhaleStopsResponse:
        """Stop / take-profit map of the largest tracked whales (with coin: buckets + overlay; without: per-coin table)."""
        return self.call("whale_stops", coin=coin, **extra)  # type: ignore[return-value]

    def traders(self, *, sort: Optional[str] = None, q: Optional[str] = None, style: Optional[str] = None, min_account_value: Optional[float] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradersResponse:
        """Trader leaderboard (sort: pnl_day | pnl_week | pnl_month | pnl_all | roi_* | account_value | vlm_month | sharpe | drawdown);
        ``q`` = an address prefix (0x...) or part of a displayed name (paid plans). ``search=`` is the deprecated name of ``q``."""
        kw = _deprecations("traders", dict(extra, q=q))
        return self.call("traders", sort=sort, style=style, min_account_value=min_account_value, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def cohorts(self, *, coin: Optional[str] = None, dim: Optional[str] = None, cohort: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CohortsResponse:
        """Positioning by size and PnL cohort (coin or ALL), trend and position changes by cohort."""
        return self.call("cohorts", coin=coin, dim=dim, cohort=cohort, limit=limit, **extra)  # type: ignore[return-value]

    def smart_money(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> SmartMoneyResponse:
        """Smart-money convergence events and positioning of the top-PnL wallets."""
        return self.call("smart_money", coin=coin, limit=limit, **extra)  # type: ignore[return-value]

    def orderbook(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, bbo_minutes: Optional[int] = None, **extra: QueryValue) -> OrderbookResponse:
        """Order book liquidity per price bucket, depth, walls (pulled / filled) and - with hours (or from_) - the book heatmap, ending at to (default now).
        ``data.bbo``: best bid and offer with size per venue (API 1.73.0); ``bbo_minutes`` adds the stored samples of the last N minutes (``data.bboHistory``)."""
        return self.call("orderbook", path={"coin": coin}, venue=venue, hours=hours, from_=from_, to=to, bbo_minutes=bbo_minutes, **extra)  # type: ignore[return-value]

    def orderbook_depth(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, step_minutes: Optional[int] = None, **extra: QueryValue) -> OrderbookDepthResponse:
        """Order book depth over time (API 1.90.0): per venue the bid and ask USD within ±0.5 / 1 / 2 % of the mid
        (``bid05`` ... ``ask2``), once a minute from the stored books, oldest first, in ``data.points``. Window ``hours``
        or ``from_``, ending at ``to`` (default now); ``step_minutes`` 1 to 1440. ``partial`` names the fields where a
        book ends before the band edge (a lower bound)."""
        return self.call("orderbook_depth", path={"coin": coin}, venue=venue, hours=hours, from_=from_, to=to, step_minutes=step_minutes, **extra)  # type: ignore[return-value]

    def flow(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, step_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> FlowResponse:
        """Taker flow: buy / sell volume, delta and CVD per venue, by print size and for tracked whales, plus the volume profile.
        Window: ``hours`` or ``from_`` (ISO 8601), ending at ``to`` (default now; a window of up to 72 hours with ``to``
        keeps 1-minute bars however old it is)."""
        return self.call("flow", path={"coin": coin}, venue=venue, hours=hours, step_minutes=step_minutes, from_=from_, to=to, **extra)  # type: ignore[return-value]

    def tape(self, *, coin: Optional[str] = None, venue: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, since_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TapeResponse:
        """Large-trade tape: taker prints above the threshold, newest first (paginated); window ``from_`` / ``to``
        (ISO 8601) or ``since_minutes`` (the last N minutes); ``after`` polls forward from an id (oldest first); ``side``
        buy | sell (taker). Live: ``stream(channel="tape")`` (Business)."""
        kw = _deprecations("tape", dict(extra))
        return self.call("tape", coin=coin, venue=venue, side=side, min_usd=min_usd, since_minutes=since_minutes, from_=from_, to=to, after=after, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def trades(self, coin: str, *, venue: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, address: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradesResponse:
        """Tick trades of one Hyperliquid market (perp, HIP-3 like ``xyz:TSLA``, spot like ``@107``): every trade with
        exchange time ``ts`` and receive time ``receivedAt``, exact price and size, taker side, trade id, hash, buyer and
        seller, newest first (paginated); ``after`` polls forward from an id (oldest arrival first); window ``from_`` /
        ``to`` (ISO 8601) inside the plan history and the last 48 hours the store keeps. ``venue="lighter"``
        (API 1.88.0): every trade of one Lighter market (``BTC``, spot ``ETH-USDC``) with ``type``, no wallets."""
        return self.call("trades", path={"coin": coin}, venue=venue, side=side, min_usd=min_usd, address=address, from_=from_, to=to, after=after, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def trade_candles(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradeCandlesResponse:
        """Second candles with VWAP of one Hyperliquid market (API 1.87.0), built from the same trades as ``trades``,
        oldest first: ``tf`` 1s (default), 5s, 15s, 30s or 1m; exact ``open`` / ``high`` / ``low`` / ``close``,
        ``volume``, ``quoteVolume``, ``vwap``, ``trades``, ``buyVolume`` and ``buyQuoteVolume`` per interval. Up to 1,000
        intervals and one hour per call; without ``from_`` the window ends at ``to`` (default now). An interval without a
        trade has no candle."""
        return self.call("trade_candles", path={"coin": coin}, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def screener(self, *, coin: Optional[str] = None, sort: Optional[str] = None, dir: Optional[str] = None, min_oi_usd: Optional[float] = None, by_venue: Optional[bool] = None, limit: Optional[int] = None, **extra: QueryValue) -> ScreenerResponse:
        """Screener: every coin with price / OI change, funding now and predicted, long/short, liquidations, RSI and volatility.
        ``by_venue=True`` (API 1.97.0) adds every exchange per row: ``fundingAprByVenue``, ``fundingAprOiWeighted`` and
        ``longShortByVenue``."""
        return self.call("screener", coin=coin, sort=sort, dir=dir, min_oi_usd=min_oi_usd, by_venue=by_venue, limit=limit, **extra)  # type: ignore[return-value]

    def liquidation_pressure(self, *, coin: Optional[str] = None, band: Optional[str] = None, sort: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> LiquidationPressureResponse:
        """Liquidation pressure of every coin (API 1.93.0, SDK 0.9.0): long liquidations within 1, 2, 5 and 10 % below
        the mark against short liquidations within the same distance above it (cumulative bands; ``longUsd``,
        ``shortUsd``, ``ratio``, ``imbalance`` from -1 to 1), from the tracked Hyperliquid positions. ``band`` ("1",
        "2", "5" default, "10") sorts and filters, ``sort`` "total" (default), "long" or "short", ``min_usd``,
        ``limit``; ``coin`` for one coin. One coin with its levels: ``liqmap(coin)["data"]["pressure"]``."""
        return self.call("liquidation_pressure", coin=coin, band=band, sort=sort, min_usd=min_usd, limit=limit, **extra)  # type: ignore[return-value]

    def predicted_funding(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> PredictedFundingResponse:
        """Predicted next funding per coin and venue."""
        return self.call("predicted_funding", coin=coin, limit=limit, **extra)  # type: ignore[return-value]

    def predicted_funding_history(self, coin: str, *, venue: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> PredictedFundingHistoryResponse:
        """Predicted funding of one coin over time (API 1.55.0), oldest first: one row per 15-minute slot with the
        prediction per venue (``fundingHourly`` and ``fundingApr`` as fractions, ``intervalHours``, ``nextFundingTime``);
        optional ``venue`` (hyperliquid | binance | bybit), from / to (ISO 8601) / limit. Older slots:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored)."""
        return self.call("predicted_funding_history", path={"coin": coin}, venue=venue, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def funding_interval_changes(self, *, coin: Optional[str] = None, venue: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> FundingIntervalChangesResponse:
        """Funding interval changes (API 1.84.0), newest first: per venue and coin ``oldIntervalHours``,
        ``newIntervalHours``, ``lastSeenOld`` (the last reading with the old interval) and ``firstSeenNew`` (the first
        reading with the new one); optional coin / venue / from / to / limit. Older changes:
        ``cursor=res["meta"]["nextCursor"]`` (None when there are none)."""
        return self.call("funding_interval_changes", coin=coin, venue=venue, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def funding_spreads(self, *, coin: Optional[str] = None, basis: Optional[str] = None, min_oi_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> FundingSpreadsResponse:
        """Cross-venue funding spread per coin (current or predicted rates)."""
        return self.call("funding_spreads", coin=coin, basis=basis, min_oi_usd=min_oi_usd, limit=limit, **extra)  # type: ignore[return-value]

    def sentiment(self, *, days: Optional[int] = None, **extra: QueryValue) -> SentimentResponse:
        """Blockmetric Sentiment: current value with the score of every input, and the daily history."""
        return self.call("sentiment", days=days, **extra)  # type: ignore[return-value]

    def radar_events(self, *, kinds: Union[str, Sequence[str], None] = None, min_severity: Optional[int] = None, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> RadarEventsResponse:
        """Risk radar events, newest first (paginated); window ``from_`` / ``to`` (ISO 8601). ``since=`` is the
        deprecated name of ``from_``."""
        kw = _deprecations("radar_events", dict(extra, from_=from_))
        return self.call("radar_events", kinds=kinds, min_severity=min_severity, coin=coin, to=to, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def security_incidents(self, *, origin: Optional[str] = None, type: Optional[str] = None, chain: Optional[str] = None, min_severity: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SecurityIncidentsResponse:
        """Security view: detector events of the security kinds and curated incidents (newest first, paginated)."""
        return self.call("security_incidents", origin=origin, type=type, chain=chain, min_severity=min_severity, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def security_wallets(self, *, category: Optional[str] = None, network: Optional[str] = None, source: Optional[str] = None, q: Optional[str] = None, moved_days: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SecurityWalletsResponse:
        """Listed wallets: addresses listed by OFAC, the FBI or an incident post-mortem, with source, wording and date (paginated)."""
        return self.call("security_wallets", category=category, network=network, source=source, q=q, moved_days=moved_days, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def security_wallet(self, address: str, *, limit: Optional[int] = None, **extra: QueryValue) -> SecurityWalletResponse:
        """One listed wallet: its listings, last known balances and tracked movements."""
        return self.call("security_wallet", path={"address": address}, limit=limit, **extra)  # type: ignore[return-value]

    def reports(self, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, coin: Optional[str] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ReportsResponse:
        """Daily reports (API 1.85.0), newest first: per UTC day ``date``, ``title``, ``summary``, ``coins``, ``sections``
        and ``url``; optional from / to / coin / limit (paginated). Older reports: ``cursor=res["meta"]["nextCursor"]``."""
        return self.call("reports", from_=from_, to=to, coin=coin, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def report(self, date: str, **extra: QueryValue) -> ReportResponse:
        """The daily report of one UTC day (API 1.85.0) with its text: ``date`` as YYYY-MM-DD; ``intro`` and the text of
        each section as plain text. A day without a report answers 404."""
        return self.call("report", path={"date": date}, **extra)  # type: ignore[return-value]

    def adl(self, *, venue: Optional[str] = None, coin: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> AdlResponse:
        """Auto-deleveraging fills (API 1.86.0), newest first: every fill a venue flags as ADL with ``venue``, ``coin``,
        ``side`` (the side of the closed position, None where the venue does not say it), exact ``price``, ``size``,
        ``usd`` and ``ts``; never part of the liquidations. Optional venue / coin / side / min_usd / from / to / limit
        (paginated). Older fills: ``cursor=res["meta"]["nextCursor"]``."""
        return self.call("adl", venue=venue, coin=coin, side=side, min_usd=min_usd, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    def adl_risk(self, *, venue: Optional[str] = None, coin: Optional[str] = None, symbol: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, **extra: QueryValue) -> AdlRiskResponse:
        """The ADL state of every exchange market (API 1.86.0): ``data["markets"]`` the newest state of every
        market, riskiest first (Binance ``rating``; Bybit ``pnlRatio``, ``triggerRatio``, ``stopRatio``, ``poolBalance``);
        with ``venue`` and ``symbol`` also ``data["history"]``, that market's changes in [from_, to)."""
        return self.call("adl_risk", venue=venue, coin=coin, symbol=symbol, from_=from_, to=to, limit=limit, **extra)  # type: ignore[return-value]

    def movements(self, *, type: Union[str, Sequence[str], None] = None, chain: Optional[str] = None, asset: Optional[str] = None, min_usd: Optional[float] = None, labelled: Optional[bool] = None, address: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> MovementsResponse:
        """Whale movements: on-chain transfers, exchange flows, mints / burns, DEX swaps and Hyperliquid whale moves (paginated);
        window ``from_`` / ``to`` (ISO 8601). ``since=`` is the deprecated name of ``from_``."""
        kw = _deprecations("movements", dict(extra, from_=from_))
        return self.call("movements", type=type, chain=chain, asset=asset, min_usd=min_usd, labelled=labelled, address=address, to=to, limit=limit, cursor=cursor, **kw)  # type: ignore[return-value]

    def exchange_flows(self, *, hours: Optional[int] = None, exchange: Optional[str] = None, asset: Optional[str] = None, from_: Optional[TimeValue] = None, **extra: QueryValue) -> ExchangeFlowsResponse:
        """On-chain exchange flows: in, out and net per exchange and asset over a window (``hours`` or ``from_`` until now)."""
        return self.call("exchange_flows", hours=hours, exchange=exchange, asset=asset, from_=from_, **extra)  # type: ignore[return-value]

    def stats(self, **extra: QueryValue) -> StatsResponse:
        """Deprecated (API 1.56.0, warns): coverage and freshness of the data. Use :meth:`status` (``data["coverage"]``
        and ``data["feeds"]``) and :meth:`me` (your key); GET /stats answers until v2."""
        kw = _deprecations("stats", dict(extra))
        return self.call("stats", **kw)  # type: ignore[return-value]

    def me(self) -> MeResponse:
        """The calling key: plan, limits per minute and day, today's usage, history window, overage. Not counted
        against the limits."""
        return self.call("me")  # type: ignore[return-value]

    def prices(self, *, coin: Union[str, Sequence[str], None] = None, **extra: QueryValue) -> PricesResponse:
        """Live prices (API 1.57.0): the price of the latest trade of every Hyperliquid perpetual market (main dex and
        builder-deployed markets such as xyz:TSLA), with the trade time ``ts``, its age ``ageSec`` and ``stale``, largest
        open interest first. ``coin``: one name or up to 50 (``"BTC,ETH"`` or a list); a named coin without a live price
        is listed in ``meta.warnings``. Every key and keyless. Pushed every second: :meth:`live_prices` (Business)."""
        return self.call("prices", coin=coin, **extra)  # type: ignore[return-value]

    def status(self) -> StatusResponse:
        """Public API status (no key needed, not counted against the limits): service state, ``apiVersion``, the
        freshness of every data feed (``data["feeds"]``) and since API 1.56.0 ``data["coverage"]``, what the service
        covers right now (the figures of the deprecated :meth:`stats`)."""
        return self.call("status")  # type: ignore[return-value]

    # ---- Pagination --------------------------------------------------------------------------------------------------

    def pages(self, name: str, *, max_pages: Optional[int] = None, **params: QueryValue) -> Iterator[ApiResponse]:
        """Every page of a paginated list as the full envelope (with ``last_response``), following ``meta.nextCursor``.
        Keyless mode: at most ``KEYLESS_MAX_PAGES`` pages unless ``max_pages`` is passed."""
        op = OPERATIONS.get(name)
        if not op or not op["paginated"]:
            paginated = ", ".join(k for k, v in OPERATIONS.items() if v["paginated"])
            raise ValueError(f"{name!r} is not paginated; use one of: {paginated}")
        cursor = params.pop("cursor", None)
        page = 0
        # Keyless mode stops at a page cap by default: a forgotten loop must not use up the day's requests.
        cap = max_pages if max_pages is not None else (KEYLESS_MAX_PAGES if self.keyless else None)
        while cap is None or page < cap:
            res = self.call(name, cursor=cursor, **params)
            yield res
            cursor = res["meta"].get("nextCursor")
            if not cursor:
                return
            page += 1
        if self.keyless and max_pages is None:
            self._hint("pages", f"Keyless mode: stopped after {cap} pages (pass max_pages= for more; every page is one of {PUBLIC_PER_DAY:,} requests per day). {_GET_KEY_TEXT}")

    def paginate(self, name: str, *, max_pages: Optional[int] = None, **params: QueryValue) -> Iterator[Dict[str, Any]]:
        """Every item of a paginated list (liquidations, top_positions, whale_feed, radar_events, tape, movements, traders), following
        ``meta.nextCursor`` page by page. Stop early with ``break``."""
        for res in self.pages(name, max_pages=max_pages, **params):
            data = res["data"]
            # The trader leaderboard pages its rows (data.rows); every other list is data itself.
            for item in data["rows"] if isinstance(data, dict) else data:
                yield item

    def follow(
        self,
        name: str,
        *,
        interval: Optional[float] = None,
        backfill: bool = False,
        max_pages_per_poll: Optional[int] = None,
        stop_event: Optional[threading.Event] = None,
        on_error: Optional[Callable[[BlockmetricError], None]] = None,
        on_gap: Optional[Callable[[Dict[str, Any]], None]] = None,
        **params: QueryValue,
    ) -> Iterator[Dict[str, Any]]:
        """New items of a feed as they arrive, oldest first (``liquidations``, ``whale_feed``, ``radar_events``, ``tape``,
        ``movements``).

        Polls every ``interval`` seconds (default 15, at least 1), reads back until the newest item it has already seen
        (up to ``max_pages_per_poll`` pages, default 5) and never yields an item twice. Works with every key and
        without one - :meth:`stream` needs Desk (events and liquidations) or Business (every channel). Filters go in ``params`` (``coin="BTC"``, ...). Ends when
        ``stop_event`` is set or on ``break``. Retryable errors (after the client's own retries) go to ``on_error`` and
        the loop continues.

        Keyless mode polls every ``KEYLESS_FOLLOW_INTERVAL`` seconds (at least ``KEYLESS_FOLLOW_MIN_INTERVAL``), one
        page per poll, and ends with the error once the day's requests are used up.
        """
        if name not in FOLLOWABLE:
            raise ValueError(f"{name!r} cannot be followed; use one of: {', '.join(FOLLOWABLE)}")
        if self.keyless:
            wait = max(float(KEYLESS_FOLLOW_MIN_INTERVAL), float(interval if interval is not None else KEYLESS_FOLLOW_INTERVAL))
        else:
            wait = max(1.0, float(interval if interval is not None else 15.0))
        max_pages = max(1, int(max_pages_per_poll if max_pages_per_poll is not None else (1 if self.keyless else 5)))

        def fatal(e: BlockmetricError) -> bool:
            # Keyless: when the day's requests are used up, or keyless reading is closed (401 key_required), the loop
            # ends instead of polling on until midnight.
            return not e.retryable or (self.keyless and e.code in ("daily_limit_exceeded", "key_required"))

        # With a key: a used-up day pauses the loop until the reset the server gave, instead of a 429 every interval.
        pause_for: List[float] = [0.0]

        def failed(e: BlockmetricError) -> None:
            if fatal(e):
                raise e
            if e.code == "daily_limit_exceeded":
                pause_for[0] = day_limit_pause(e)
            if on_error:
                on_error(e)

        # Feeds with ?after= (API 1.14.0) poll forward on the server: oldest first after the last id.
        forward = "after" in OPERATIONS[name]["query"]
        after: Optional[int] = None
        seen: Dict[str, None] = {}
        first = True

        def pause() -> bool:
            secs = pause_for[0] or wait
            pause_for[0] = 0.0
            if stop_event is not None:
                return stop_event.wait(secs)
            time.sleep(secs)
            return False

        while not (stop_event is not None and stop_event.is_set()):
            fresh: List[Dict[str, Any]] = []
            if forward and after is not None:
                try:
                    limit = int(params.get("limit") or 100)  # type: ignore[arg-type]
                    for page in range(max_pages):
                        query = {k: v for k, v in params.items() if k not in ("cursor", "after")}
                        res = self.call(name, after=after, **query)
                        rows = res["data"]
                        fresh.extend(rows)
                        nxt = res["meta"].get("nextAfter")
                        after = nxt if isinstance(nxt, int) else after
                        if len(rows) < limit:
                            break
                        if page == max_pages - 1 and on_gap:
                            on_gap({"pages": max_pages})
                except BlockmetricError as e:
                    failed(e)
                for item in fresh:
                    yield item
                if pause():
                    return
                continue
            try:
                cursor: Optional[str] = None
                reached_seen = False
                pages = 0
                while pages < max_pages:
                    res = self.call(name, cursor=cursor, **params)
                    pages += 1
                    data = res["data"]
                    for item in data["rows"] if isinstance(data, dict) else data:
                        item_id = _item_id(item)
                        if item_id is not None and item_id in seen:
                            reached_seen = True
                            break
                        fresh.append(item)
                    nxt = res["meta"].get("nextCursor")
                    # The first poll only marks the current head; later polls read back until they meet a known item.
                    if reached_seen or first or not nxt:
                        break
                    cursor = nxt
                if not first and not reached_seen and seen and pages >= max_pages and on_gap:
                    on_gap({"pages": pages})
            except BlockmetricError as e:
                failed(e)
            fresh.reverse()
            for item in fresh:
                item_id = _item_id(item)
                if item_id is not None:
                    seen[item_id] = None
                    # The newest numeric id is where forward polling starts.
                    if forward and item_id.isdigit() and (after is None or int(item_id) > after):
                        after = int(item_id)
            while len(seen) > 10_000:
                del seen[next(iter(seen))]
            if not first or backfill:
                for item in fresh:
                    yield item
            first = False
            if pause():
                return

    # ---- pandas ------------------------------------------------------------------------------------------------------

    @staticmethod
    def to_frame(res: Any, rows: Optional[str] = None, **options: Any) -> Any:
        """A response as a ``pandas.DataFrame`` (:func:`blockmetric.to_frame`): one line per row, nested objects as
        columns joined with ``_``, ISO times as UTC timestamps. Needs pandas (``pip install "blockmetric[pandas]"``)."""
        from .frames import to_frame as _to_frame

        return _to_frame(res, rows, **options)

    # ---- Generic request ---------------------------------------------------------------------------------------------

    def call(self, name: str, path: Optional[Mapping[str, str]] = None, **params: QueryValue) -> ApiResponse:
        """Calls an operation by its SDK name (see ``blockmetric.types.OPERATIONS``). Parameters may be snake_case
        (``since_minutes``) or the API's camelCase (``sinceMinutes``); unknown ones raise TypeError before any request.
        ``fields=["coin", "mark"]`` (row lists, API 1.24.0) keeps only those fields of every row."""
        fmt = params.get("format")
        if fmt is not None and str(fmt).lower() not in ("", "json"):
            raise TypeError(f"{name}(): format={fmt!r} returns text, not the JSON envelope; use client.text({name!r}, format={fmt!r}, ...)")
        url, auth = self._url_for(name, path, params)
        return self.request(url, auth=auth)

    def text(self, name: str, path: Optional[Mapping[str, str]] = None, *, format: str = "csv", **params: QueryValue) -> "TextResponse":
        """A row list (markets, liquidations, candles, screener, ...; see ``OPERATIONS[name]["query"]`` for ``format``)
        as CSV or NDJSON text, e.g. ``pandas.read_csv(io.StringIO(client.text("screener", fields=["coin", "rsi1h"])))``.
        Same parameters, retries and errors as :meth:`call`; the next page is ``result.next_cursor`` (pass it as cursor)."""
        if str(format).lower() not in ("csv", "ndjson"):
            raise ValueError('format must be "csv" or "ndjson" (the JSON envelope: call())')
        op = OPERATIONS.get(name)
        if op and "format" not in op["query"]:
            raise TypeError(f"{name}() has no csv / ndjson format; row lists: {', '.join(k for k, v in OPERATIONS.items() if 'format' in v['query'])}")
        url, auth = self._url_for(name, path, {**params, "format": str(format).lower()})
        return self.request(url, auth=auth, as_text=True)  # type: ignore[return-value]

    def _url_for(self, name: str, path: Optional[Mapping[str, str]], params: Mapping[str, QueryValue]) -> "tuple[str, bool]":
        op = OPERATIONS.get(name)
        if not op:
            raise ValueError(f"Unknown operation {name!r}")
        allowed = set(op["query"])
        query: Dict[str, QueryValue] = {}
        for k, v in params.items():
            api = k if k in allowed else _camel(k)
            if api not in allowed:
                raise TypeError(f"{name}() got an unexpected parameter {k!r}; allowed: {', '.join(op['query']) or 'none'}")
            query[api] = v
        url_path = op["path"]
        for p in op["path_params"]:
            value = (path or {}).get(p)
            if not value:
                raise error_from_code("invalid_param", f'"{p}" is required.', param=p)
            url_path = url_path.replace("{" + p + "}", urllib.parse.quote(str(value), safe=""))
        return url_path + _encode_query(query), bool(op["auth"])

    def request(self, path_and_query: str, auth: bool = True, *, as_text: bool = False) -> ApiResponse:
        """GET any API path relative to the base URL, e.g. ``"/markets?venue=hyperliquid"``. ``as_text=True`` returns
        the body as :class:`TextResponse` (for ``format=csv`` / ``ndjson``) instead of the parsed envelope."""
        url = self.base_url + ("" if path_and_query.startswith("/") else "/") + path_and_query
        if auth and not self.api_key and not self.keyless:
            raise self._no_key()
        attempt = 0
        waited = 0.0
        retries = min(MAX_RETRIES_CAP, max(0, int(self.max_retries)))
        while True:
            try:
                if auth:  # GET /status (public, not counted against the limits) does not wait for the keyless pace
                    self._before_request()
                return self._once(url, auth, as_text)
            except BlockmetricError as e:
                if not e.retryable or attempt >= retries:
                    raise
                # The server's Retry-After (or its rate-limit headers) decides; a longer wait than allowed fails at once.
                if e.retry_after is not None and e.retry_after > self.max_retry_delay:
                    raise
                # Up to 250 ms on top of a Retry-After, so clients limited together do not come back together.
                delay = e.retry_after + random.random() * 0.25 if e.retry_after is not None else _backoff(attempt)
                if waited + delay > self.max_retry_total:
                    raise
                waited += delay
                attempt += 1
                if self.on_retry:
                    self.on_retry({"attempt": attempt, "delay": delay, "error": e, "url": url})
                time.sleep(delay)

    def _before_request(self) -> None:
        """Keyless mode, before every attempt: fail locally while the day's requests are used up, and wait for a free
        slot of the client-side limiter (retries included)."""
        if self._limiter is None:
            return
        now = time.time()
        if self._day_used_up_until > now:
            raise error_from_code(self._day_used_up_code, f"{self._day_used_up_message} (not sent again: the server said so earlier)", status=401 if self._day_used_up_code == "key_required" else 429, retry_after=float(int(self._day_used_up_until - now + 0.999)), keyless=True)
        self._hint("keyless", f"No API key: using keyless access ({_KEYLESS_TEXT}). {_GET_KEY_TEXT} Silence this hint with public_access=True.")
        wait = self._limiter.reserve()
        if wait <= 0:
            return
        if wait >= 1.0:
            self._hint("pacing", f"Keyless mode: pacing requests to {self._limiter.max} per minute (the limit without a key is {PUBLIC_PER_MINUTE} per IP address). {_GET_KEY_TEXT}")
        time.sleep(wait)

    def _keyless_error(self, e: BlockmetricError, headers: Mapping[str, str]) -> BlockmetricError:
        """Keyless mode: what the SDK adds to an API error that a key would solve or ease."""
        if not self.keyless or e.code not in ("unauthorized", "key_required", "plan_required", "rate_limited", "daily_limit_exceeded"):
            return e
        if e.code == "plan_required":
            why = f"This data needs a paid plan (the message above names it; plans: see doc_url); a free key does not open it. This call was made without an API key (keyless access: free-tier data, {_span(PUBLIC_HISTORY_DAYS)} of history)."
        else:
            why = f"This call was made without an API key (keyless access: {_KEYLESS_TEXT}). {_GET_KEY_TEXT}"
        out = error_from_code(e.code, f"{e.message} {why}", status=e.status, request_id=e.request_id, doc_url=e.doc_url, retry_after=e.retry_after, param=e.param, retryable=e._retry_hint, keyless=True)
        if e.code in ("daily_limit_exceeded", "key_required"):
            reset_day = _int(headers.get("x-ratelimit-reset-day"))
            if e.retry_after is not None:
                until = time.time() + e.retry_after
            elif reset_day:
                until = float(reset_day)
            else:
                # key_required (keyless reading closed for the day or for good): no request until the next UTC day.
                until = time.time() + seconds_to_utc_midnight() if e.code == "key_required" else 0.0
            if until > time.time():
                self._day_used_up_until = until
                self._day_used_up_message = out.message
                self._day_used_up_code = e.code
        return out

    def _headers(self, auth: bool = True, extra: Optional[Mapping[str, str]] = None) -> Dict[str, str]:
        h = {"Accept": "application/json", "User-Agent": self.user_agent}
        if auth and self.api_key:
            h["Authorization"] = f"Bearer {self.api_key}"
        elif auth and self.keyless:
            h[PUBLIC_ACCESS_HEADER] = "public"
        h.update(extra or {})
        return h

    def _open(self, url: str, headers: Mapping[str, str], timeout: float):
        """One request through urllib (the live stream, and plain http through a proxy): the response object."""
        req = urllib.request.Request(url, headers=dict(headers), method="GET")
        try:
            return _opener().open(req, timeout=timeout)  # noqa: S310 - https/http URL built from base_url
        except urllib.error.HTTPError as e:
            if e.code in _REDIRECTS:
                location = e.headers.get("Location", "") if e.headers else ""
                e.close()
                raise _redirect_error(e.code, location) from None
            return e  # non-2xx: still a response (status, headers, body)
        except (socket.timeout, TimeoutError) as e:
            raise error_from_code("timeout", f"Request timed out after {timeout} s.") from e
        except urllib.error.URLError as e:
            if isinstance(e.reason, (socket.timeout, TimeoutError)):
                raise error_from_code("timeout", f"Request timed out after {timeout} s.") from e
            raise error_from_code("network_error", f"Network error: {e.reason}") from e
        except OSError as e:
            raise error_from_code("network_error", f"Network error: {e}") from e

    def _fetch(self, url: str, headers: Mapping[str, str], timeout: float) -> Tuple[int, Dict[str, str], bytes]:
        """GET ``url`` on this thread's kept-alive connection: status, headers (lower-case names) and the raw body."""
        parts = urllib.parse.urlsplit(url)
        scheme = parts.scheme.lower()
        route = self._pool.route(scheme, parts.netloc) if scheme in ("http", "https") and parts.hostname else None
        if route is None:
            return self._fetch_urllib(url, headers, timeout)
        host = parts.hostname or ""
        port = parts.port or (443 if scheme == "https" else 80)
        target = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
        connect = timeout if self.connect_timeout is None else max(0.001, min(float(self.connect_timeout), timeout))
        for attempt in (0, 1):
            conn = self._pool.connection(scheme, host, port, route, connect)
            reused = conn.sock is not None
            if not reused:
                # A new connection: TCP, proxy tunnel and TLS handshake under the shorter connect timeout.
                try:
                    conn.timeout = connect
                    conn.connect()
                except (socket.timeout, TimeoutError) as e:
                    self._pool.discard(conn)
                    raise error_from_code("timeout", f"Connecting timed out after {connect:g} s.") from e
                except (OSError, http.client.HTTPException) as e:
                    self._pool.discard(conn)
                    raise error_from_code("network_error", f"Network error: {e or type(e).__name__}") from e
            try:
                conn.timeout = timeout
                if conn.sock is not None:
                    conn.sock.settimeout(timeout)
                conn.request("GET", target, headers=dict(headers))
                res = conn.getresponse()
            except _STALE_ERRORS as e:
                self._pool.discard(conn)
                if reused and attempt == 0:
                    continue  # the server closed the idle connection: once more on a new one
                raise error_from_code("network_error", f"Network error: {e or type(e).__name__}") from e
            except (socket.timeout, TimeoutError) as e:
                self._pool.discard(conn)
                raise error_from_code("timeout", f"Request timed out after {timeout} s.") from e
            except (OSError, http.client.HTTPException) as e:
                self._pool.discard(conn)
                raise error_from_code("network_error", f"Network error: {e or type(e).__name__}") from e
            try:
                raw = res.read()
            except (socket.timeout, TimeoutError) as e:
                self._pool.discard(conn)
                raise error_from_code("timeout", f"Reading the response timed out after {timeout} s.") from e
            except (OSError, http.client.HTTPException) as e:
                self._pool.discard(conn)
                raise error_from_code("network_error", f"Network error while reading the response: {e or type(e).__name__}") from e
            status = res.status
            res_headers = {k.lower(): v for k, v in res.getheaders()}
            if status in _REDIRECTS:
                raise _redirect_error(status, res_headers.get("location", ""))
            return status, res_headers, raw
        raise AssertionError("unreachable")  # pragma: no cover

    def _fetch_urllib(self, url: str, headers: Mapping[str, str], timeout: float) -> Tuple[int, Dict[str, str], bytes]:
        res = self._open(url, headers, timeout)
        try:
            status = res.status if hasattr(res, "status") else res.code
            res_headers = {k.lower(): v for k, v in res.headers.items()}
            try:
                raw = res.read()
            except (socket.timeout, TimeoutError) as e:
                raise error_from_code("timeout", f"Reading the response timed out after {timeout} s.") from e
            except (OSError, http.client.HTTPException) as e:
                raise error_from_code("network_error", f"Network error while reading the response: {e or type(e).__name__}") from e
        finally:
            res.close()
        return status, res_headers, raw

    def _once(self, url: str, auth: bool, as_text: bool = False) -> Any:
        cached = self._cache.get(url) if self._cache is not None and not as_text else None
        # gzip: the standard library does not ask for compression by itself; JSON lists are 5 to 8 times smaller compressed.
        extra = {"Accept-Encoding": "gzip", **({"If-None-Match": cached["etag"]} if cached else {})}
        if as_text:
            extra["Accept"] = "text/csv, application/x-ndjson, application/json"
        status, headers, raw = self._fetch(url, self._headers(auth, extra), self.timeout)
        if headers.get("content-encoding", "").strip().lower() in ("gzip", "x-gzip"):
            try:
                raw = gzip.decompress(raw)
            except (OSError, EOFError) as e:
                raise error_from_code("invalid_response", f"The gzip body could not be read: {e}", status=status, request_id=headers.get("x-request-id")) from e
        info = ResponseInfo(
            status=status,
            request_id=headers.get("x-request-id"),
            rate_limit=_rate_limit(headers),
            etag=headers.get("etag"),
            deprecation=headers.get("deprecation"),
            sunset=headers.get("sunset"),
            api_version=headers.get("x-blockmetric-api-version"),
            key_expires_at=headers.get("x-blockmetric-key-expires"),
            headers=headers,
            keyless=self.keyless and auth,
        )
        self.last_response = info
        # The server says this minute is used up (also by other processes behind the same address): no call before it ends.
        if self._limiter is not None and info.rate_limit.remaining == 0 and info.rate_limit.reset is not None:
            self._limiter.hold(float(info.rate_limit.reset))
        text = raw.decode("utf-8", errors="replace")
        if status == 304 and cached:
            info.not_modified = True
            cached_body = json.loads(cached["body"])
            _fill_from_meta(info, cached_body)
            return ApiResponse(cached_body, info)
        if not 200 <= status < 300:
            raise self._keyless_error(_error_from(status, headers, text), headers)
        if as_text:
            return TextResponse(text, info)
        try:
            body = json.loads(text) if text else None
        except ValueError as e:
            raise error_from_code("invalid_response", f"Expected JSON, got: {text[:120]}", status=status, request_id=info.request_id) from e
        if not isinstance(body, dict):
            raise error_from_code("invalid_response", "Expected a JSON object.", status=status, request_id=info.request_id)
        if self._cache is not None and info.etag:
            self._cache[url] = {"etag": info.etag, "body": text}
        _fill_from_meta(info, body)
        if self.on_warning:
            for w in info.warnings:
                self.on_warning(w, {"url": url, "request_id": info.request_id})
        elif info.keyless:
            cut = next((w for w in info.warnings if isinstance(w, dict) and w.get("code") == "history"), None)
            if cut is not None:
                detail = f" ({cut['message']})" if cut.get("message") else ""
                self._hint("history", f"Keyless mode reads {_span(PUBLIC_HISTORY_DAYS)} of history: a request was cut to it{detail}. See last_response.warnings. {_GET_KEY_TEXT}")
        return ApiResponse(body, info)

    # ---- Stream ------------------------------------------------------------------------------------------------------

    def stream(
        self,
        kinds: Union[str, Sequence[str], None] = None,
        coin: Union[str, Sequence[str], None] = None,
        min_severity: Optional[int] = None,
        last_event_id: Union[str, int, None] = None,
        reconnect: bool = True,
        on_ready: Optional[Callable[[Any], None]] = None,
        on_gap: Optional[Callable[[Any], None]] = None,
        on_reconnect: Optional[Callable[[Dict[str, Any]], None]] = None,
        stop_event: Optional[threading.Event] = None,
        max_duration: Optional[float] = None,
        idle_timeout: float = STREAM_READ_TIMEOUT,
        channel: Union[str, Sequence[str], None] = None,
        venue: Union[str, Sequence[str], None] = None,
        min_usd: Optional[float] = None,
        side: Optional[str] = None,
        provisional: Optional[str] = None,
    ) -> Iterator[Dict[str, Any]]:
        """Live data over Server-Sent Events, one envelope dict ``{"id", "type", "created", "data"}`` per item.

        Plans: Desk opens ``events`` and ``liquidations`` over one connection, Business every channel over two; another
        channel answers 403 ``plan_required`` (param ``channel``), one connection too many 429 ``stream_limit``.
        ``channel`` takes one channel or a list that shares one connection (API 1.71.0:
        ``channel=["events", "liquidations"]``); every envelope then carries ``"channel"`` naming its channel.

        ``channel``:

        - ``"events"`` (default): radar events (``id`` ``"evt_<id>"``); filters ``kinds``, ``min_severity``, ``coin``.
        - ``"liquidations"``: every single liquidation (``"liq_<id>"``); filters ``venue``, ``coin``, ``min_usd``.
          ``provisional="include"`` (API 1.67.0) adds the provisional Hyperliquid liquidations detected from the trades
          (``data["provisional"]`` True, False on every other frame), each followed by one envelope with the same id:
          ``confirmed`` True and ``exactId`` (the exact row is an envelope of its own) or ``retracted`` True.
        - ``"tape"``: every large taker print, ``data`` = the row of :meth:`tape` plus ``ageSec`` (``"tape_<id>"``);
          filters ``venue``, ``coin``, ``min_usd``, ``side`` (buy | sell).
        - ``"markets"``: the live market state of every coin: a ``markets.snapshot`` envelope first (replace your state
          with it, also after every reconnect), then ``markets.update`` envelopes with only the changed markets
          (``data["markets"]``) and the removed ones (``data["removed"]``); filters ``venue`` and ``coin``.
        - ``"prices"``: the latest-trade price of every Hyperliquid market: ``prices.snapshot``, then up to one
          ``prices.update`` per second (``data["prices"]``, ``data["removed"]``, ``data["feed"]`` live | stale); filter
          ``coin``. :meth:`live_prices` keeps that state for you.
        - ``"bbo"`` (API 1.77.0): the best bid and offer with size of every market on every venue that quotes them all:
          ``bbo.snapshot``, then up to one ``bbo.update`` per second (``data["quotes"]`` with ``coin`` and the fields of
          ``orderbook()["data"]["bbo"]``, ``data["removed"]``, ``data["feed"]`` live | stale); filters ``coin``, ``venue``.

        Reconnects automatically with ``Last-Event-ID`` (events: nothing is lost within the server's 15-minute resume
        window; liquidations and tape: the newest 500 after that id), honouring the server's ``retry:``, also when no byte
        (event or the 15 s heartbeat) arrived for ``idle_timeout`` seconds. ``last_event_id`` starts after an id
        (``"evt_<id>"``, ``"liq_<id>"``, ``"tape_<id>"`` or the number; with several channels the SSE id of the last
        frame, ``"evt_<id>,liq_<id>"``). ``markets``, ``prices`` and ``bbo`` are a state, not a
        list: every connection starts with a snapshot and no id is sent. ``on_gap`` receives the ``gap`` frame when more
        was missed than the server replays (backfill: :meth:`radar_events`, ``liquidations(after=<id>)``,
        ``tape(after=<id>)``). Stops on ``break``, when ``stop_event`` (a ``threading.Event``) is set - also from another
        thread, the open connection is closed right away - or after ``max_duration`` seconds. Without a channel in your
        plan use :meth:`follow`.
        """
        if not self.api_key:
            raise error_from_code("plan_required" if self.keyless else "unauthorized", f"The live stream needs a key of Desk (events and liquidations) or Business (every channel); without a key use follow(). {_GET_KEY_TEXT}", keyless=self.keyless)
        # A state channel starts with a snapshot on every connection: no id to resume from. A list of channels shares one
        # connection; its SSE id ("evt_<id>,liq_<id>") is kept whole for the resume.
        listed = channel is not None and not isinstance(channel, str)
        channels = [str(c).strip() for c in ([channel] if isinstance(channel, str) else (channel or [])) if str(c).strip()]
        resumable = not channels or any(c not in ("markets", "prices", "bbo") for c in channels)
        last_id: Optional[str] = (str(last_event_id) if len(channels) > 1 else re.sub(r"^(?:evt|liq|tape)_", "", str(last_event_id))) if last_event_id is not None and resumable else None
        retry_s = STREAM_DEFAULT_RETRY
        failures = 0
        url = self.base_url + "/stream" + _encode_query({"channel": ",".join(channels) or None, "kinds": kinds, "coin": coin, "minSeverity": min_severity, "venue": venue, "minUsd": min_usd, "side": side, "provisional": provisional})
        deadline = time.monotonic() + max_duration if max_duration is not None else None
        stop = stop_event if stop_event is not None else threading.Event()
        timer: Optional[threading.Timer] = None
        if deadline is not None:
            timer = threading.Timer(max(0.0, max_duration or 0.0), stop.set)
            timer.daemon = True
            timer.start()
        attempt = 0
        try:
            while not stop.is_set():
                reason = "disconnected"
                headers = self._headers(True, {"Accept": "text/event-stream", **({"Last-Event-ID": last_id} if last_id else {})})
                res = None
                try:
                    res = self._open(url, headers, max(1.0, float(idle_timeout)))
                except BlockmetricError as e:
                    if not reconnect:
                        raise
                    reason = e.code
                if res is not None:
                    status = res.status if hasattr(res, "status") else res.code
                    if not 200 <= status < 300:
                        hdrs = {k.lower(): v for k, v in res.headers.items()}
                        err = _error_from(status, hdrs, res.read().decode("utf-8", errors="replace"))
                        res.close()
                        if not err.retryable or not reconnect:
                            raise err
                        reason = err.code
                        retry_s = max(retry_s, err.retry_after or 0)
                    else:
                        # Interrupt the blocking read as soon as stop is set (another thread, max_duration).
                        done = threading.Event()
                        sock = _socket_of(res)

                        def watch(sock: Optional[socket.socket] = sock, done: threading.Event = done) -> None:
                            while not done.is_set():
                                if stop.wait(0.2):
                                    if sock is not None and not done.is_set():
                                        try:
                                            sock.shutdown(socket.SHUT_RDWR)
                                        except OSError:
                                            pass
                                    return

                        watcher = threading.Thread(target=watch, daemon=True)
                        watcher.start()
                        parser = SseParser()
                        bye: Optional[Dict[str, Any]] = None
                        try:
                            while not stop.is_set():
                                line = res.readline()
                                if not line:
                                    break
                                frame = parser.feed_line(line.decode("utf-8", errors="replace"))
                                if not frame:
                                    continue
                                if frame.retry is not None:
                                    retry_s = frame.retry / 1000.0
                                if frame.event == "message" and frame.data:
                                    if frame.id and resumable:
                                        last_id = frame.id
                                    failures = 0
                                    env = json.loads(frame.data)
                                    # A list of one channel is a connection of one channel (no field on the wire): named here too.
                                    if listed and len(channels) == 1 and isinstance(env, dict) and "channel" not in env:
                                        env["channel"] = channels[0]
                                    yield env
                                elif frame.event == "ready" and on_ready:
                                    on_ready(_safe_json(frame.data))
                                elif frame.event == "gap" and on_gap:
                                    on_gap(_safe_json(frame.data))
                                elif frame.event == "bye":
                                    parsed = _safe_json(frame.data)
                                    bye = parsed if isinstance(parsed, dict) else {}
                        except (socket.timeout, TimeoutError) as e:
                            reason = f"idle timeout ({idle_timeout:g} s without data): {e}"
                        except (OSError, ValueError) as e:
                            reason = f"read error: {e}"
                        finally:
                            done.set()
                            try:
                                res.close()
                            except OSError:
                                pass
                        if stop.is_set():
                            return
                        if bye is not None:
                            if bye.get("reconnect") is False:
                                raise error_from_code("stream_closed", f"The server closed the stream: {bye.get('reason', 'unknown')}.")
                            reason = str(bye.get("reason") or "bye")
                            # Only a planned end starts the backoff anew; a slow consumer or an error keeps backing off.
                            if reason in PLANNED_BYE_REASONS:
                                failures = 0
                if not reconnect or stop.is_set():
                    return
                failures += 1
                delay = retry_s if failures <= 1 else min(60.0, retry_s * 2 ** min(5, failures - 1))
                # Between once and twice the server's `retry:` / Retry-After, never shorter: dropped streams
                # spread over the whole interval.
                delay = reconnect_jitter(delay)
                attempt += 1
                if on_reconnect:
                    on_reconnect({"attempt": attempt, "delay": delay, "reason": reason})
                if stop.wait(delay):
                    return
        finally:
            if timer is not None:
                timer.cancel()

    def live_prices(
        self,
        coin: Union[str, Sequence[str], None] = None,
        *,
        reconnect: bool = True,
        on_ready: Optional[Callable[[Any], None]] = None,
        on_reconnect: Optional[Callable[[Dict[str, Any]], None]] = None,
        stop_event: Optional[threading.Event] = None,
        max_duration: Optional[float] = None,
        idle_timeout: float = STREAM_READ_TIMEOUT,
    ) -> Iterator["LivePrices"]:
        """The live price of every Hyperliquid market (Business): consumes ``stream(channel="prices")`` and yields a
        :class:`LivePrices` after every frame, with the full current state in ``prices`` (coin -> row with ``price``,
        ``ts``, ``ageSec``) and the feed state in ``feed`` ("live" | "stale").

        A snapshot (on connect and after every reconnect) replaces the state, an update merges its rows and deletes the
        markets in ``removed`` (no trade for 10 minutes). ``coin`` = one market or several (``"BTC,ETH"`` or a list).
        Each yield carries its own copy of the state, so keep it as long as you like. The other keywords work as on
        :meth:`stream`. Without Business poll :meth:`prices`.
        """
        state: Dict[str, LivePrice] = {}
        feed: Optional[str] = None
        for env in self.stream(coin=coin, channel="prices", reconnect=reconnect, on_ready=on_ready, on_reconnect=on_reconnect, stop_event=stop_event, max_duration=max_duration, idle_timeout=idle_timeout):
            kind = env.get("type") if isinstance(env, dict) else None
            if kind not in ("prices.snapshot", "prices.update"):
                continue
            raw = env.get("data")
            data: Dict[str, Any] = raw if isinstance(raw, dict) else {}
            snapshot = kind == "prices.snapshot"
            if snapshot:
                state = {}
            changed: List[str] = []
            for row in data.get("prices") or []:
                if isinstance(row, dict) and isinstance(row.get("coin"), str):
                    state[row["coin"]] = row  # type: ignore[assignment]
                    changed.append(row["coin"])
            removed: List[str] = []
            for gone in data.get("removed") or []:
                if isinstance(gone, dict) and isinstance(gone.get("coin"), str):
                    state.pop(gone["coin"], None)
                    removed.append(gone["coin"])
            if isinstance(data.get("feed"), str):
                feed = data["feed"]
            yield LivePrices(prices=dict(state), feed=feed, snapshot=snapshot, changed=changed, removed=removed, created_at=env.get("createdAt"))


def _redirect_error(code: int, location: str) -> BlockmetricError:
    return error_from_code(
        "invalid_response",
        f"The server answered with a redirect (HTTP {code} to {location or 'an unknown location'}). The Blockmetric API never redirects; "
        "redirects are not followed so the API key is never sent to another host. Check base_url.",
        status=code,
    )


def _fill_from_meta(info: ResponseInfo, body: Any) -> None:
    """meta.warnings and meta.access.historyDays of an answer, onto its ResponseInfo."""
    meta = body.get("meta") if isinstance(body, dict) else None
    meta = meta if isinstance(meta, dict) else {}
    warnings = meta.get("warnings")
    info.warnings = list(warnings) if isinstance(warnings, list) else []
    access = meta.get("access")
    days = access.get("historyDays") if isinstance(access, dict) else None
    info.history_days = days if isinstance(days, int) and not isinstance(days, bool) else None


def _safe_json(s: str) -> Any:
    try:
        return json.loads(s)
    except ValueError:
        return s


__all__: List[str] = ["Blockmetric", "ApiResponse", "LivePrices", "DEPRECATED_METHODS", "DEPRECATED_PARAMS", "RENAMED_PARAMS", "ResponseInfo", "RateLimit", "RollingLimiter", "FOLLOWABLE", "KEY_URL", "MAX_RETRIES_CAP", "DEFAULT_CONNECT_TIMEOUT", "PUBLIC_ACCESS_HEADER", "retry_after_seconds", "wait_seconds", "day_limit_pause", "seconds_to_utc_midnight", "reconnect_jitter", "PLANNED_BYE_REASONS"]
