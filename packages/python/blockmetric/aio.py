"""Async client (SDK 0.7.0): :class:`AsyncBlockmetric`, the surface of :class:`blockmetric.Blockmetric` for asyncio.

    import asyncio
    from blockmetric import AsyncBlockmetric

    async def main():
        async with AsyncBlockmetric() as bm:
            summary, heatmap = await asyncio.gather(bm.liquidation_summary(hours=24), bm.heatmap("BTC", tf="15m", cells="sides"))
            async for liq in bm.paginate("liquidations", coin="BTC", limit=1000, max_pages=3):
                print(liq["usd"])

    asyncio.run(main())

Threads under the hood, no dependency: every call runs the blocking client in a worker thread
(``asyncio.to_thread``), each iterator (``pages``, ``paginate``, ``follow``, ``stream``, ``live_prices``) on a thread of
its own. That keeps the standard-library-only promise and suits bots and dashboards with tens of calls in flight; for
thousands of parallel requests use an async HTTP client of your own against the same API.
"""

from __future__ import annotations

import asyncio
import concurrent.futures
import queue
import threading
import time
from typing import Any, AsyncIterator, Callable, Dict, Iterator, Mapping, Optional, Sequence, Union

from . import webhooks as _webhooks
from .client import DEFAULT_CONNECT_TIMEOUT, STREAM_READ_TIMEOUT, ApiResponse, Blockmetric, LivePrices, QueryValue, ResponseInfo, TextResponse, TimeValue, _deprecations, _quiet
from .errors import BlockmetricError
from .types import (
    CandlesResponse,
    ClusterObservationsResponse,
    CohortsResponse,
    CoinsResponse,
    CorrelationResponse,
    ExchangeFlowsResponse,
    FlowResponse,
    FundingHeatmapResponse,
    FundingResponse,
    FundingSpreadsResponse,
    HeatmapOpenInterestResponse,
    HeatmapResponse,
    HeatmapWalletsResponse,
    HyperliquidProtocolResponse,
    LiqMapResponse,
    LiquidationSummaryResponse,
    LiquidationsByPriceResponse,
    LiquidationsResponse,
    LongShortHistoryResponse,
    LongShortResponse,
    MarketConcentrationResponse,
    MarketHistoryResponse,
    MarketStressResponse,
    MarketsResponse,
    MeResponse,
    MovementsResponse,
    OpenInterestResponse,
    OrderbookResponse,
    PredictedFundingHistoryResponse,
    FundingIntervalChangesResponse,
    PredictedFundingResponse,
    PricesResponse,
    RadarEventsResponse,
    ScoreboardResponse,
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
    SmartMoneyResponse,
    SpotPairsResponse,
    StatsResponse,
    StatusResponse,
    TapeResponse,
    TradesResponse,
    TradeCandlesResponse,
    OrderbookDepthResponse,
    TopPositionsResponse,
    TradersResponse,
    VaultsResponse,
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

_DONE = object()


class _EitherEvent(threading.Event):
    """Set when itself or ``outer`` (the caller's stop_event) is set: the async client stops a blocking iterator through
    it without setting the caller's own event."""

    def __init__(self, outer: threading.Event) -> None:
        super().__init__()
        self._outer = outer

    def is_set(self) -> bool:
        return super().is_set() or self._outer.is_set()

    def wait(self, timeout: Optional[float] = None) -> bool:
        end = None if timeout is None else time.monotonic() + timeout
        while not self.is_set():
            step = 0.1 if end is None else min(0.1, end - time.monotonic())
            if step <= 0:
                break
            super().wait(step)
        return self.is_set()


def _step(gen: Iterator[Any]) -> Any:
    """One item of a blocking iterator (in its worker thread); _DONE at the end."""
    _quiet.on = True  # the async method reported deprecations already
    try:
        return next(gen, _DONE)
    finally:
        _quiet.on = False


class _Worker:
    """One daemon thread that runs the steps of one iterator in order (a daemon, so an iterator nobody closed never
    holds up the interpreter's exit, unlike a ThreadPoolExecutor worker)."""

    def __init__(self) -> None:
        self._jobs: "queue.Queue[Any]" = queue.Queue()
        threading.Thread(target=self._loop, name="blockmetric-aio", daemon=True).start()

    def _loop(self) -> None:
        while True:
            job = self._jobs.get()
            if job is None:
                return
            fn, arg, fut = job
            if not fut.set_running_or_notify_cancel():
                continue
            try:
                fut.set_result(fn(arg))
            except BaseException as e:  # noqa: BLE001 - handed to the awaiting task
                fut.set_exception(e)

    def submit(self, fn: Callable[[Any], Any], arg: Any) -> "concurrent.futures.Future[Any]":
        fut: "concurrent.futures.Future[Any]" = concurrent.futures.Future()
        self._jobs.put((fn, arg, fut))
        return fut

    def shutdown(self) -> None:
        """The thread ends after the step it is running (if any)."""
        self._jobs.put(None)


def _close(gen: Iterator[Any]) -> None:
    try:
        gen.close()  # type: ignore[attr-defined]
    except Exception:  # noqa: BLE001 - closing must never raise into the event loop
        pass


class AsyncBlockmetric:
    """Async Blockmetric API client: every method of :class:`blockmetric.Blockmetric` with the same keywords, as a
    coroutine (endpoints, :meth:`call`, :meth:`text`, :meth:`request`) or an async iterator (:meth:`pages`,
    :meth:`paginate`, :meth:`follow`, :meth:`stream`, :meth:`live_prices`). The constructor takes the same arguments
    as :class:`Blockmetric` (key, base URL, retries, keyless mode, hooks).

    Threads under the hood: each call runs the blocking client in a worker thread (``asyncio.to_thread``; the loop's
    default executor bounds how many run at once), each iterator on a thread of its own, and the client hooks
    (``on_retry``, ``on_warning``, ``on_hint``) and iterator callbacks (``on_error``, ``on_ready``, ...) run in those
    threads. Keep-alive works per worker thread. For thousands of parallel requests use an async HTTP client of your
    own. ``async with AsyncBlockmetric() as bm:`` (or :meth:`aclose`) stops open iterators and closes the connections.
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
        #: The blocking client every call runs on (in a worker thread).
        self.client = Blockmetric(
            api_key=api_key,
            base_url=base_url,
            timeout=timeout,
            max_retries=max_retries,
            max_retry_delay=max_retry_delay,
            etag_cache=etag_cache,
            user_agent=user_agent,
            on_retry=on_retry,
            on_warning=on_warning,
            public_access=public_access,
            keyless_requests_per_minute=keyless_requests_per_minute,
            max_retry_total=max_retry_total,
            hints=hints,
            on_hint=on_hint,
            connect_timeout=connect_timeout,
        )
        self._stops: "set[threading.Event]" = set()

    def __repr__(self) -> str:
        return "Async" + repr(self.client)

    @property
    def base_url(self) -> str:
        """The API base URL."""
        return self.client.base_url

    @property
    def keyless(self) -> bool:
        """True when this client calls without a key (keyless public access)."""
        return self.client.keyless

    @property
    def last_response(self) -> Optional[ResponseInfo]:
        """ResponseInfo of the most recent request; with calls in parallel read ``res.last_response`` of each result."""
        return self.client.last_response

    async def aclose(self) -> None:
        """Stops every open iterator of this client and closes the kept-alive connections (the client stays usable)."""
        for stop in list(self._stops):
            stop.set()
        self.client.close()

    async def __aenter__(self) -> "AsyncBlockmetric":
        return self

    async def __aexit__(self, *exc: Any) -> None:
        await self.aclose()

    async def _run(self, fn: Callable[..., Any], *args: Any, **kwargs: Any) -> Any:
        # Deprecations are reported here, in the caller's task (the warning points at the awaiting line), not in the thread.
        kwargs = _deprecations(fn.__name__, kwargs, stacklevel=5)

        def job() -> Any:
            _quiet.on = True
            try:
                return fn(*args, **kwargs)
            finally:
                _quiet.on = False

        return await asyncio.to_thread(job)

    async def _iterate(self, start: Callable[[Optional[threading.Event]], Iterator[Any]], stoppable: bool, stop_event: Optional[threading.Event] = None) -> AsyncIterator[Any]:
        """Runs a blocking iterator on a thread of its own, one item per step (so nothing is fetched ahead). Closing the
        async iterator (``break`` and garbage collection, ``aclose()``, a cancelled task, :meth:`aclose` of the client)
        sets its stop event - an open stream connection is shut down at once - and closes the blocking iterator."""
        stop: Optional[threading.Event] = None
        if stoppable:
            stop = _EitherEvent(stop_event) if stop_event is not None else threading.Event()
            self._stops.add(stop)
        gen = start(stop)
        worker = _Worker()
        pending: Optional["concurrent.futures.Future[Any]"] = None
        try:
            while True:
                pending = worker.submit(_step, gen)
                item = await asyncio.wrap_future(pending)
                if item is _DONE:
                    return
                yield item
        finally:
            if stop is not None:
                stop.set()
                self._stops.discard(stop)
            if pending is not None and not pending.done():
                # The await was cancelled while the thread still reads: close the iterator as soon as that step returns.
                pending.add_done_callback(lambda _f: _close(gen))
            else:
                _close(gen)
            worker.shutdown()

    # ---- Endpoints ---------------------------------------------------------------------------------------------------

    async def markets(self, *, venue: Optional[str] = None, coin: Optional[str] = None, limit: Optional[int] = None, type: Optional[str] = None, deployer: Optional[str] = None, **extra: QueryValue) -> MarketsResponse:
        """Latest market state of one venue (default hyperliquid). ``coin``: one name or several, comma-separated
        (``"BTC,ETH"``); ``limit``: the first rows (largest open interest first). Hyperliquid only (API 1.44.0):
        ``type`` core | hip3 | a HIP-3 asset type (stock, equity, etf, index, commodity, currency, rates,
        crypto-index, other) and ``deployer`` (``"xyz"`` for ``xyz:TSLA``). Without them every market."""
        return await self._run(self.client.markets, venue=venue, coin=coin, limit=limit, type=type, deployer=deployer, **extra)

    async def market_history(self, coin: str, *, venue: Optional[str] = None, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> MarketHistoryResponse:
        """Market history of a coin on one venue: mark, funding, open interest and the long/short ratio per bucket, on
        Hyperliquid also oracle, premium and impact bid / ask. ``venue`` hyperliquid (default) | lighter | binance |
        bybit, and gate | htx | kucoin | aster | bitget while that venue is switched on; ``tf`` 5m | 1h | 1d (one bucket per UTC day with ``fundingHourlyMean``, API 1.92.0); optional ``from_`` / ``to`` (ISO 8601) / ``limit``. Older buckets:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored). ``interval=`` is the deprecated name of ``tf``."""
        return await self._run(self.client.market_history, coin, venue=venue, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def funding(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> FundingResponse:
        """Cross-venue funding board: per coin the funding and open interest of every venue (``byVenue``). Since
        API 1.94.0 also dYdX (its one rate per market) and GMX (open interest only, one side = half of ``oiStatedUsd``; a
        pool venue has one rate per side, see ``dex_markets("gmx")``)."""
        return await self._run(self.client.funding, coin=coin, limit=limit, **extra)

    async def funding_heatmap(self, *, venue: Optional[str] = None, days: Optional[int] = None, coin: Optional[str] = None, cursor: Optional[str] = None, **extra: QueryValue) -> FundingHeatmapResponse:
        """Funding heatmap of one venue (API 1.52.0): the largest coins as rows, funding per UTC day (per week above 365
        days) and the cumulative funding of each coin over the window. ``venue`` hyperliquid | lighter | binance | bybit,
        ``days`` up to the plan history, ``coin`` for one row. Next page of rows: ``cursor=res["meta"]["nextCursor"]``
        (None after the last row)."""
        return await self._run(self.client.funding_heatmap, venue=venue, days=days, coin=coin, cursor=cursor, **extra)

    async def open_interest(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> OpenInterestResponse:
        """Open interest of one coin on every venue over time (API 1.52.0), oldest first: per bucket (``tf`` 1h | 1d) the
        value of each venue and their total, plus the current value and share of each venue. dYdX and GMX are among the
        venues since API 1.94.0 (GMX counted as one side, ``longPlusShortUsd`` as GMX states it). Older buckets:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored)."""
        return await self._run(self.client.open_interest, coin, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def coins(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CoinsResponse:
        """Hyperliquid coins with market data. ``coin``: one name or several, comma-separated; ``limit``: the first rows."""
        return await self._run(self.client.coins, coin=coin, limit=limit, **extra)

    async def long_short(self, *, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, interval: Optional[str] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> LongShortResponse:
        """Long/short positioning per coin now: tracked Hyperliquid positions and the account ratios of the exchanges.
        Every row carries ``changes`` (API 1.93.0): per measure the ratio 4h, 24h, 7d and 30d ago and the change since
        (None where the stored history does not reach); 90d and 1y on plans with that much history (API 1.95.0).

        Deprecated: the history mode (``coin`` with ``from_`` / ``to`` / ``interval`` / ``tf`` / ``cursor``) warns and
        still works; use :meth:`long_short_history` for the stored history of a coin."""
        return await self._run(self.client.long_short, coin=coin, from_=from_, to=to, interval=interval, limit=limit, cursor=cursor, **extra)

    async def long_short_history(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> LongShortHistoryResponse:
        """Long/short history of one coin (API 1.51.0), oldest first: tracked Hyperliquid positions and the account ratios
        of the exchanges per bucket (``tf`` 5m | 1h | 1d, optional ``from_`` / ``to`` (ISO 8601) / ``limit``). Older
        buckets: ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored). ``interval=`` is the deprecated
        name of ``tf``."""
        return await self._run(self.client.long_short_history, coin, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def liquidations(self, *, coin: Optional[str] = None, venue: Optional[str] = None, side: Optional[str] = None, type: Optional[str] = None, min_usd: Optional[float] = None, since_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, suspect: Optional[str] = None, **extra: QueryValue) -> LiquidationsResponse:
        """Liquidations feed, newest first (paginated: see :meth:`paginate`; new ones as they come: :meth:`follow`).
        ``side`` long | short, ``type="hip3"`` (builder-deployed markets only), ``min_usd``; the window is ``from_`` /
        ``to`` (ISO 8601) or ``since_minutes`` (the last N minutes until now); ``after`` polls forward from an id (oldest
        first); ``suspect="include"`` also lists the prints that failed our plausibility check, each row then carrying
        ``suspect`` (API 1.72.0). Deprecated: ``market=`` (the earlier name of ``type``)."""
        return await self._run(self.client.liquidations, coin=coin, venue=venue, side=side, type=type, min_usd=min_usd, since_minutes=since_minutes, from_=from_, to=to, after=after, limit=limit, cursor=cursor, suspect=suspect, **extra)

    async def liquidation_summary(self, *, coin: Optional[str] = None, hours: Optional[int] = None, type: Optional[str] = None, from_: Optional[TimeValue] = None, **extra: QueryValue) -> LiquidationSummaryResponse:
        """Liquidation totals of the last hours (default 24), or from ``from_`` (ISO 8601) until now; ``type="hip3"``
        for builder-deployed markets only (``market=`` is its deprecated name)."""
        return await self._run(self.client.liquidation_summary, coin=coin, hours=hours, type=type, from_=from_, **extra)

    async def liquidations_by_price(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, venue: Optional[str] = None, step: Optional[Union[float, str]] = None, **extra: QueryValue) -> LiquidationsByPriceResponse:
        """Liquidations of one coin per price step (API 1.58.0): the stored prints of every venue the API serves, longs and
        shorts apart (USD and count), with ``priceNow``, ``totals`` and ``halfBand`` (the narrowest range holding half of
        the USD). ``hours`` (default 24, also "7d", up to 90 days within the plan history) or ``from_`` (ISO 8601),
        ``venue`` ("all" or one venue), ``step`` ("auto" or a step in USD). Binance amounts are a lower bound (at most the
        largest liquidation of a symbol per second is visible there)."""
        return await self._run(self.client.liquidations_by_price, coin, hours=hours, from_=from_, venue=venue, step=step, **extra)

    async def liqmap(self, coin: str, *, leverage: Optional[str] = None, **extra: QueryValue) -> LiqMapResponse:
        """Current liquidation map of a coin from tracked positions. ``leverage="10-25,25+"`` (API 1.77.0, plans with the
        leverage filter) keeps only positions in those bands (1-5, 5-10, 10-25, 25+) and adds ``data["leverage"]``. ``data["pressure"]``
        (API 1.93.0): long against short liquidations within 1, 2, 5 and 10 % of the mark."""
        return await self._run(self.client.liqmap, coin, leverage=leverage, **extra)

    async def candles(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, price: Optional[str] = None, market: Optional[str] = None, volume: Optional[str] = None, **extra: QueryValue) -> CandlesResponse:
        """Price candles (OHLC) of a coin: tf 5m | 15m | 1h | 4h | 1d, optional from / to (ISO 8601) / limit.

        ``price="oracle"``: Hyperliquid oracle price candles (no volume). ``market="spot"``: trade candles of a
        Hyperliquid spot pair quoted in USDC (``data["spot"]`` names the pair); ``coin`` is then a perp coin (BTC), a spot
        token (PURR) or a pair key from :meth:`spot_pairs` (@142). Every candle carries ``volumeAllUsd``, the volume of every
        perpetual venue that covers the whole bucket, summed (None where none does); ``volume="venues"`` adds
        ``volumeByVenue``, the parts per venue (API 1.70.0).
        """
        return await self._run(self.client.candles, coin, tf=tf, from_=from_, to=to, limit=limit, price=price, market=market, volume=volume, **extra)

    async def spot_pairs(self, *, limit: Optional[int] = None, **extra: QueryValue) -> SpotPairsResponse:
        """Every Hyperliquid USDC spot pair ``candles(..., market="spot")`` serves: key, token names, 24h volume, live."""
        return await self._run(self.client.spot_pairs, limit=limit, **extra)

    async def heatmap(self, coin: str, *, tf: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, cells: Optional[str] = None, columns: Optional[str] = None, clusters: Optional[int] = None, venue: Optional[str] = None, levels: Optional[str] = None, step_minutes: Optional[int] = None, layer: Optional[str] = None, **extra: QueryValue) -> HeatmapResponse:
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
        return await self._run(self.client.heatmap, coin, tf=tf, hours=hours, from_=from_, to=to, cells=cells, columns=columns, clusters=clusters, venue=venue, levels=levels, step_minutes=step_minutes, layer=layer, **extra)

    async def heatmap_open_interest(self, coin: str, *, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, venue: Optional[str] = None, band_pct: Optional[float] = None, **extra: QueryValue) -> HeatmapOpenInterestResponse:
        """Open interest added and removed on the exchanges per price band (5-minute steps of their published open
        interest; no leverage assumed). Window: ``hours`` or ``from_``, ending at ``to`` (ISO 8601, default now);
        ``end=`` is the deprecated name of ``to``. ``venue``: all (the exchanges, default) or one venue such as
        ``hyperliquid`` or ``gate`` (API 1.89.0)."""
        return await self._run(self.client.heatmap_open_interest, coin, hours=hours, from_=from_, to=to, venue=venue, band_pct=band_pct, **extra)

    async def heatmap_wallets(self, coin: str, *, lo: Optional[float] = None, hi: Optional[float] = None, price: Optional[float] = None, clusters: Optional[int] = None, side: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> HeatmapWalletsResponse:
        """Tracked wallets with their liquidation price in a band now: lo + hi, price, or clusters (default 3 levels above and below the mark)."""
        return await self._run(self.client.heatmap_wallets, coin, lo=lo, hi=hi, price=price, clusters=clusters, side=side, min_usd=min_usd, limit=limit, **extra)

    async def market_stress(self, coin: str, *, move: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> MarketStressResponse:
        """Liquidation stress test of a Hyperliquid coin: tracked notional reached by a fall or rise of 1, 2, 5, 10 and 20 %,
        per band and cumulative, with the resting order book. `move` (custom move in percent, e.g. -7.5) and `limit` need Pro,
        Desk or Business. Arithmetic over observed positions, not a forecast."""
        return await self._run(self.client.market_stress, coin, move=move, limit=limit, **extra)

    async def market_concentration(self, coin: str, **extra: QueryValue) -> MarketConcentrationResponse:
        """Position concentration of a Hyperliquid coin: share of the tracked long and short notional held by the largest 1, 5
        and 10 wallets, with the change over 24 hours."""
        return await self._run(self.client.market_concentration, coin, **extra)

    async def vaults(self, *, sort: Optional[str] = None, min_tvl: Optional[float] = None, closed: Optional[bool] = None, q: Optional[str] = None, limit: Optional[int] = None, minTvl: Optional[float] = None, **extra: QueryValue) -> VaultsResponse:
        """Hyperliquid vaults by TVL, APR, PnL, followers or age (Free: the 25 largest by TVL). ``minTvl`` is the
        earlier spelling of ``min_tvl`` and still works."""
        return await self._run(self.client.vaults, sort=sort, min_tvl=min_tvl, closed=closed, q=q, limit=limit, minTvl=minTvl, **extra)

    async def hyperliquid_protocol(self, *, days: Optional[int] = None, recent: Optional[int] = None, **extra: QueryValue) -> HyperliquidProtocolResponse:
        """Hyperliquid protocol state: Assistance Fund buybacks, HYPE supply and HLP."""
        return await self._run(self.client.hyperliquid_protocol, days=days, recent=recent, **extra)

    async def correlation(self, *, coins: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CorrelationResponse:
        """Correlation and beta of daily returns to BTC over the windows of your plan."""
        return await self._run(self.client.correlation, coins=coins, limit=limit, **extra)

    async def scoreboard(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> ScoreboardResponse:
        """Cluster scoreboard: how often big liquidation clusters were reached; with coin also the clusters now and how often similar past ones were reached."""
        return await self._run(self.client.scoreboard, coin=coin, limit=limit, **extra)

    async def cluster_observations(self, *, coin: Optional[str] = None, side: Optional[str] = None, outcome: Optional[str] = None, horizon: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ClusterObservationsResponse:
        """Single cluster observations with their outcome (reached | not_reached | open) for one horizon (4, 24 or 72 hours),
        newest first. Every key and keyless access read the newest 200 observations; older ones and CSV need Desk or Business. Older rows: ``cursor=res["meta"]["nextCursor"]``."""
        return await self._run(self.client.cluster_observations, coin=coin, side=side, outcome=outcome, horizon=horizon, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def top_positions(self, *, coin: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, cursor: Optional[str] = None, venue: Optional[str] = None, **extra: QueryValue) -> TopPositionsResponse:
        """Largest tracked positions (paginated); venue = hyperliquid (default) | lighter."""
        return await self._run(self.client.top_positions, coin=coin, side=side, min_usd=min_usd, limit=limit, cursor=cursor, venue=venue, **extra)

    async def whales(self, *, sort: Optional[str] = None, coin: Optional[str] = None, labelled: Optional[bool] = None, limit: Optional[int] = None, venue: Optional[str] = None, **extra: QueryValue) -> WhalesResponse:
        """Whale leaderboard (sort: size | pnl | near_liq | liquidated; venue: hyperliquid (default) | lighter, which takes size | pnl)."""
        return await self._run(self.client.whales, sort=sort, coin=coin, labelled=labelled, limit=limit, venue=venue, **extra)

    async def whale_feed(self, *, coin: Optional[str] = None, min_usd: Optional[float] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleFeedResponse:
        """Whale position changes, newest first (paginated); window ``from_`` / ``to`` (ISO 8601). ``since=`` is the
        deprecated name of ``from_``."""
        return await self._run(self.client.whale_feed, coin=coin, min_usd=min_usd, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def wallet(self, address: str, *, limit: Optional[int] = None, venue: Optional[str] = None, **extra: QueryValue) -> WalletResponse:
        """One tracked wallet: positions, recent events, totals. ``venue`` = lighter | lighter_rh | dydx | gmx: the wallet on that venue (accounts, open positions and, since API 1.91.0, its moves between two reads; a dydx1 address selects dydx)."""
        return await self._run(self.client.wallet, address, limit=limit, venue=venue, **extra)

    async def wallet_history(self, address: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, positions: Optional[str] = None, venue: Optional[str] = None, **extra: QueryValue) -> WalletHistoryResponse:
        """One wallet over time: its open book once a day and, for a vault, its account value and PnL (window ``from_`` / ``to``, ISO 8601; ``positions``: latest | all; ``venue``: hyperliquid, or lighter | lighter_rh | dydx | gmx for that venue's daily snapshot since API 1.91.0)."""
        return await self._run(self.client.wallet_history, address, from_=from_, to=to, positions=positions, venue=venue, **extra)

    async def wallet_activity(self, address: str, *, limit: Optional[int] = None, **extra: QueryValue) -> WalletActivityResponse:
        """One wallet's time line of Hyperliquid position changes and on-chain transfers (newest first, ``limit`` items), events per weekday and UTC hour (``heatmap``) and its transfers with exchange addresses (``exchangeFlows``), over the plan history (API 1.77.0)."""
        return await self._run(self.client.wallet_activity, address, limit=limit, **extra)

    async def spot_perp_flow(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, step_minutes: Optional[int] = None, **extra: QueryValue) -> SpotPerpResponse:
        """CVD spot vs perp of a coin (API 1.65.0): taker delta of spot and of the perpetual market over the same bars, with ``reading`` (aligned, diverging, flat) and the cumulative ``points``."""
        return await self._run(self.client.spot_perp_flow, coin, hours=hours, from_=from_, step_minutes=step_minutes, **extra)  # type: ignore[return-value]

    async def basis(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, tf: Optional[str] = None, **extra: QueryValue) -> BasisResponse:
        """Basis of a coin (API 1.65.0): perp vs index now per venue (``now``) and over time (``series``: Hyperliquid perp vs oracle, exchange perp vs spot), as fractions; ``termStructure`` is null (no dated futures)."""
        return await self._run(self.client.basis, coin, hours=hours, from_=from_, to=to, tf=tf, **extra)  # type: ignore[return-value]

    async def whales_vs_crowd(self, coin: str, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> WhalesVsCrowdResponse:
        """Whales vs crowd on a coin or "ALL" (API 1.65.0): long share of tracked accounts worth $10M or more (by value) against the crowd below $10M (by accounts), now and over time, with the gap."""
        return await self._run(self.client.whales_vs_crowd, coin, hours=hours, from_=from_, to=to, **extra)  # type: ignore[return-value]

    async def fresh_wallets(self, *, hours: Optional[Union[int, str]] = None, from_: Optional[TimeValue] = None, within_hours: Optional[int] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> FreshWalletsResponse:
        """Freshly funded accounts (API 1.65.0): wallets that deposited into Hyperliquid's bridge and opened a position within ``within_hours``, new to our records."""
        return await self._run(self.client.fresh_wallets, hours=hours, from_=from_, within_hours=within_hours, min_usd=min_usd, limit=limit, **extra)  # type: ignore[return-value]

    async def daily_positions(self, venue: str, *, coin: Optional[str] = None, days: Optional[int] = None, limit: Optional[int] = None, **extra: QueryValue) -> PositionsDailyResponse:
        """Daily snapshot of the positions on a venue (API 1.65.0; ``venue``: lighter, lighter_rh, dydx or gmx): totals per day for a coin or ALL and the largest positions of the newest day."""
        return await self._run(self.client.daily_positions, venue=venue, coin=coin, days=days, limit=limit, **extra)  # type: ignore[return-value]

    async def insurance_fund(self, venue: str, *, asset: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, **extra: QueryValue) -> InsuranceFundResponse:
        """Insurance fund of an exchange (API 1.68.0): the balances the exchange reports per asset and pool now, and one ``asset`` over time (``history``); ``data`` is None until a figure of the venue is stored."""
        return await self._run(self.client.insurance_fund, venue, asset=asset, from_=from_, to=to, limit=limit, **extra)  # type: ignore[return-value]

    async def dex_markets(self, venue: str, *, coin: Optional[str] = None, hours: Optional[Union[int, str]] = None, **extra: QueryValue) -> DexMarketsResponse:
        """Market series of dYdX or GMX (API 1.68.0; ``venue``: dydx or gmx): every market's newest bucket, or one ``coin`` over ``hours`` (open interest, funding of both sides, borrowing, long / short, volume)."""
        return await self._run(self.client.dex_markets, venue, coin=coin, hours=hours, **extra)  # type: ignore[return-value]

    async def spreads(self, *, coin: Optional[str] = None, venue: Optional[str] = None, min_gap_bps: Optional[float] = None, min_size_usd: Optional[float] = None, quote: Optional[str] = None, sort: Optional[str] = None, check: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> SpreadsResponse:
        """Perp price spreads between venues (API 1.72.0): per coin the highest and the lowest venue, the gap (fraction and bps), the resting size within 1% on the facing sides, the funding difference and the age of every price; ``data.stablecoins`` holds the stablecoin board. ``quote``: any | same; ``sort``: gap | size | funding | coin; ``check=include`` lists gaps of 20% or more apart."""
        return await self._run(self.client.spreads, coin=coin, venue=venue, min_gap_bps=min_gap_bps, min_size_usd=min_size_usd, quote=quote, sort=sort, check=check, limit=limit, **extra)  # type: ignore[return-value]

    async def spread_history(self, coin: str, *, a: Optional[str] = None, b: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> SpreadHistoryResponse:
        """Price gap of one venue pair of a coin over time (API 1.77.0): per point both stored prices, the gap
        (``gapPct``, a fraction) and the bucket; ``data["stats"]`` holds last, median, min and max. ``a`` / ``b`` default
        to the venues with the highest and the lowest price now; ``hours`` (default 168) or ``from_`` / ``to`` inside the
        plan history."""
        return await self._run(self.client.spread_history, coin, a=a, b=b, hours=hours, from_=from_, to=to, **extra)  # type: ignore[return-value]

    async def whale_stops_history(self, coin: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleStopsHistoryResponse:
        """The stop / take-profit map of a coin every 15 minutes, newest first (API 1.100.0; window ``from_`` / ``to``, ISO 8601)."""
        return await self._run(self.client.whale_stops_history, coin=coin, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    async def whale_order_history(self, coin: str, *, address: Optional[str] = None, kind: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> WhaleOrdersHistoryResponse:
        """Every large stop, take-profit and limit order of the largest wallets on a coin: seen, changed, gone (API 1.100.0; ``kind``: stop | take_profit | limit)."""
        return await self._run(self.client.whale_order_history, coin=coin, address=address, kind=kind, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    async def trader_history(self, address: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> TraderHistoryResponse:
        """One trader on the leaderboard per UTC day: account value, PnL, volume and rank of every window (API 1.100.0)."""
        return await self._run(self.client.trader_history, address=address, from_=from_, to=to, **extra)  # type: ignore[return-value]

    async def context_windows(self, *, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ContextWindowsResponse:
        """Hyperliquid market context second by second from 10 minutes before to 10 minutes after large events (API 1.100.0)."""
        return await self._run(self.client.context_windows, coin=coin, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    async def spot_pair_history(self, pair: str, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SpotPairHistoryResponse:
        """Our readings of one Hyperliquid spot pair: mark, mid, 24h volume and supply every 5 minutes (API 1.100.0)."""
        return await self._run(self.client.spot_pair_history, pair=pair, from_=from_, to=to, limit=limit, cursor=cursor, **extra)  # type: ignore[return-value]

    async def whale_stops(self, *, coin: Optional[str] = None, **extra: QueryValue) -> WhaleStopsResponse:
        """Stop / take-profit map of the largest tracked whales (with coin: buckets + overlay; without: per-coin table)."""
        return await self._run(self.client.whale_stops, coin=coin, **extra)

    async def traders(self, *, sort: Optional[str] = None, q: Optional[str] = None, style: Optional[str] = None, min_account_value: Optional[float] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradersResponse:
        """Trader leaderboard (sort: pnl_day | pnl_week | pnl_month | pnl_all | roi_* | account_value | vlm_month | sharpe | drawdown);
        ``q`` = an address prefix (0x...) or part of a displayed name (paid plans). ``search=`` is the deprecated name of ``q``."""
        return await self._run(self.client.traders, sort=sort, q=q, style=style, min_account_value=min_account_value, limit=limit, cursor=cursor, **extra)

    async def cohorts(self, *, coin: Optional[str] = None, dim: Optional[str] = None, cohort: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> CohortsResponse:
        """Positioning by size and PnL cohort (coin or ALL), trend and position changes by cohort."""
        return await self._run(self.client.cohorts, coin=coin, dim=dim, cohort=cohort, limit=limit, **extra)

    async def smart_money(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> SmartMoneyResponse:
        """Smart-money convergence events and positioning of the top-PnL wallets."""
        return await self._run(self.client.smart_money, coin=coin, limit=limit, **extra)

    async def orderbook(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, bbo_minutes: Optional[int] = None, **extra: QueryValue) -> OrderbookResponse:
        """Order book liquidity per price bucket, depth, walls (pulled / filled) and - with hours (or from_) - the book heatmap, ending at to (default now).
        ``data.bbo``: best bid and offer with size per venue (API 1.73.0); ``bbo_minutes`` adds the stored samples of the last N minutes (``data.bboHistory``)."""
        return await self._run(self.client.orderbook, coin, venue=venue, hours=hours, from_=from_, to=to, bbo_minutes=bbo_minutes, **extra)

    async def orderbook_depth(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, step_minutes: Optional[int] = None, **extra: QueryValue) -> OrderbookDepthResponse:
        """Order book depth over time (API 1.90.0): per venue the bid and ask USD within ±0.5 / 1 / 2 % of the mid
        (``bid05`` ... ``ask2``), once a minute from the stored books, oldest first, in ``data.points``. Window ``hours``
        or ``from_``, ending at ``to`` (default now); ``step_minutes`` 1 to 1440. ``partial`` names the fields where a
        book ends before the band edge (a lower bound)."""
        return await self._run(self.client.orderbook_depth, coin, venue=venue, hours=hours, from_=from_, to=to, step_minutes=step_minutes, **extra)

    async def flow(self, coin: str, *, venue: Optional[str] = None, hours: Optional[int] = None, step_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, **extra: QueryValue) -> FlowResponse:
        """Taker flow: buy / sell volume, delta and CVD per venue, by print size and for tracked whales, plus the volume profile.
        Window: ``hours`` or ``from_`` (ISO 8601), ending at ``to`` (default now; a window of up to 72 hours with ``to``
        keeps 1-minute bars however old it is)."""
        return await self._run(self.client.flow, coin, venue=venue, hours=hours, step_minutes=step_minutes, from_=from_, to=to, **extra)

    async def tape(self, *, coin: Optional[str] = None, venue: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, since_minutes: Optional[int] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TapeResponse:
        """Large-trade tape: taker prints above the threshold, newest first (paginated); window ``from_`` / ``to``
        (ISO 8601) or ``since_minutes`` (the last N minutes); ``after`` polls forward from an id (oldest first); ``side``
        buy | sell (taker). Live: ``stream(channel="tape")`` (Business)."""
        return await self._run(self.client.tape, coin=coin, venue=venue, side=side, min_usd=min_usd, since_minutes=since_minutes, from_=from_, to=to, after=after, limit=limit, cursor=cursor, **extra)

    async def trades(self, coin: str, *, venue: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, address: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, after: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradesResponse:
        """Tick trades of one Hyperliquid market (perp, HIP-3 like ``xyz:TSLA``, spot like ``@107``): every trade with
        exchange time ``ts`` and receive time ``receivedAt``, exact price and size, taker side, trade id, hash, buyer and
        seller, newest first (paginated); ``after`` polls forward from an id (oldest arrival first); window ``from_`` /
        ``to`` (ISO 8601) inside the plan history and the last 48 hours the store keeps. ``venue="lighter"``
        (API 1.88.0): every trade of one Lighter market (``BTC``, spot ``ETH-USDC``) with ``type``, no wallets."""
        return await self._run(self.client.trades, coin, venue=venue, side=side, min_usd=min_usd, address=address, from_=from_, to=to, after=after, limit=limit, cursor=cursor, **extra)

    async def trade_candles(self, coin: str, *, tf: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> TradeCandlesResponse:
        """Second candles with VWAP of one Hyperliquid market (API 1.87.0), built from the same trades as ``trades``,
        oldest first: ``tf`` 1s (default), 5s, 15s, 30s or 1m; exact ``open`` / ``high`` / ``low`` / ``close``,
        ``volume``, ``quoteVolume``, ``vwap``, ``trades``, ``buyVolume`` and ``buyQuoteVolume`` per interval. Up to 1,000
        intervals and one hour per call; without ``from_`` the window ends at ``to`` (default now). An interval without a
        trade has no candle."""
        return await self._run(self.client.trade_candles, coin, tf=tf, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def screener(self, *, coin: Optional[str] = None, sort: Optional[str] = None, dir: Optional[str] = None, min_oi_usd: Optional[float] = None, by_venue: Optional[bool] = None, limit: Optional[int] = None, **extra: QueryValue) -> ScreenerResponse:
        """Screener: every coin with price / OI change, funding now and predicted, long/short, liquidations, RSI and volatility.
        ``by_venue=True`` (API 1.97.0) adds every exchange per row: ``fundingAprByVenue``, ``fundingAprOiWeighted`` and
        ``longShortByVenue``."""
        return await self._run(self.client.screener, coin=coin, sort=sort, dir=dir, min_oi_usd=min_oi_usd, by_venue=by_venue, limit=limit, **extra)

    async def liquidation_pressure(self, *, coin: Optional[str] = None, band: Optional[str] = None, sort: Optional[str] = None, min_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> LiquidationPressureResponse:
        """Liquidation pressure of every coin (API 1.93.0, SDK 0.9.0): long liquidations within 1, 2, 5 and 10 % below
        the mark against short liquidations within the same distance above it (cumulative bands; ``longUsd``,
        ``shortUsd``, ``ratio``, ``imbalance`` from -1 to 1), from the tracked Hyperliquid positions. ``band`` ("1",
        "2", "5" default, "10") sorts and filters, ``sort`` "total" (default), "long" or "short", ``min_usd``,
        ``limit``; ``coin`` for one coin. One coin with its levels: ``liqmap(coin)["data"]["pressure"]``."""
        return await self._run(self.client.liquidation_pressure, coin=coin, band=band, sort=sort, min_usd=min_usd, limit=limit, **extra)

    async def predicted_funding(self, *, coin: Optional[str] = None, limit: Optional[int] = None, **extra: QueryValue) -> PredictedFundingResponse:
        """Predicted next funding per coin and venue."""
        return await self._run(self.client.predicted_funding, coin=coin, limit=limit, **extra)

    async def predicted_funding_history(self, coin: str, *, venue: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> PredictedFundingHistoryResponse:
        """Predicted funding of one coin over time (API 1.55.0), oldest first: one row per 15-minute slot with the
        prediction per venue (``fundingHourly`` and ``fundingApr`` as fractions, ``intervalHours``, ``nextFundingTime``);
        optional ``venue`` (hyperliquid | binance | bybit), from / to (ISO 8601) / limit. Older slots:
        ``cursor=res["meta"]["nextCursor"]`` (None when nothing older is stored)."""
        return await self._run(self.client.predicted_funding_history, coin, venue=venue, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def funding_interval_changes(self, *, coin: Optional[str] = None, venue: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> FundingIntervalChangesResponse:
        """Funding interval changes (API 1.84.0), newest first: per venue and coin ``oldIntervalHours``,
        ``newIntervalHours``, ``lastSeenOld`` (the last reading with the old interval) and ``firstSeenNew`` (the first
        reading with the new one); optional coin / venue / from / to / limit. Older changes:
        ``cursor=res["meta"]["nextCursor"]`` (None when there are none)."""
        return await self._run(self.client.funding_interval_changes, coin=coin, venue=venue, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def funding_spreads(self, *, coin: Optional[str] = None, basis: Optional[str] = None, min_oi_usd: Optional[float] = None, limit: Optional[int] = None, **extra: QueryValue) -> FundingSpreadsResponse:
        """Cross-venue funding spread per coin (current or predicted rates)."""
        return await self._run(self.client.funding_spreads, coin=coin, basis=basis, min_oi_usd=min_oi_usd, limit=limit, **extra)

    async def sentiment(self, *, days: Optional[int] = None, **extra: QueryValue) -> SentimentResponse:
        """Blockmetric Sentiment: current value with the score of every input, and the daily history."""
        return await self._run(self.client.sentiment, days=days, **extra)

    async def radar_events(self, *, kinds: Union[str, Sequence[str], None] = None, min_severity: Optional[int] = None, coin: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> RadarEventsResponse:
        """Risk radar events, newest first (paginated); window ``from_`` / ``to`` (ISO 8601). ``since=`` is the
        deprecated name of ``from_``."""
        return await self._run(self.client.radar_events, kinds=kinds, min_severity=min_severity, coin=coin, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def security_incidents(self, *, origin: Optional[str] = None, type: Optional[str] = None, chain: Optional[str] = None, min_severity: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SecurityIncidentsResponse:
        """Security view: detector events of the security kinds and curated incidents (newest first, paginated)."""
        return await self._run(self.client.security_incidents, origin=origin, type=type, chain=chain, min_severity=min_severity, limit=limit, cursor=cursor, **extra)

    async def security_wallets(self, *, category: Optional[str] = None, network: Optional[str] = None, source: Optional[str] = None, q: Optional[str] = None, moved_days: Optional[int] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> SecurityWalletsResponse:
        """Listed wallets: addresses listed by OFAC, the FBI or an incident post-mortem, with source, wording and date (paginated)."""
        return await self._run(self.client.security_wallets, category=category, network=network, source=source, q=q, moved_days=moved_days, limit=limit, cursor=cursor, **extra)

    async def security_wallet(self, address: str, *, limit: Optional[int] = None, **extra: QueryValue) -> SecurityWalletResponse:
        """One listed wallet: its listings, last known balances and tracked movements."""
        return await self._run(self.client.security_wallet, address, limit=limit, **extra)

    async def reports(self, *, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, coin: Optional[str] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> ReportsResponse:
        """Daily reports (API 1.85.0), newest first: per UTC day ``date``, ``title``, ``summary``, ``coins``, ``sections``
        and ``url``; optional from / to / coin / limit (paginated). Older reports: ``cursor=res["meta"]["nextCursor"]``."""
        return await self._run(self.client.reports, from_=from_, to=to, coin=coin, limit=limit, cursor=cursor, **extra)

    async def report(self, date: str, **extra: QueryValue) -> ReportResponse:
        """The daily report of one UTC day (API 1.85.0) with its text: ``date`` as YYYY-MM-DD; ``intro`` and the text of
        each section as plain text. A day without a report answers 404."""
        return await self._run(self.client.report, date, **extra)

    async def adl(self, *, venue: Optional[str] = None, coin: Optional[str] = None, side: Optional[str] = None, min_usd: Optional[float] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> AdlResponse:
        """Auto-deleveraging fills (API 1.86.0), newest first: every fill a venue flags as ADL with ``venue``, ``coin``,
        ``side`` (the side of the closed position, None where the venue does not say it), exact ``price``, ``size``,
        ``usd`` and ``ts``; never part of the liquidations. Optional venue / coin / side / min_usd / from / to / limit
        (paginated). Older fills: ``cursor=res["meta"]["nextCursor"]``."""
        return await self._run(self.client.adl, venue=venue, coin=coin, side=side, min_usd=min_usd, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def adl_risk(self, *, venue: Optional[str] = None, coin: Optional[str] = None, symbol: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, **extra: QueryValue) -> AdlRiskResponse:
        """The ADL state of every exchange market (API 1.86.0): ``data["markets"]`` the newest state of every
        market, riskiest first (Binance ``rating``; Bybit ``pnlRatio``, ``triggerRatio``, ``stopRatio``, ``poolBalance``);
        with ``venue`` and ``symbol`` also ``data["history"]``, that market's changes in [from_, to)."""
        return await self._run(self.client.adl_risk, venue=venue, coin=coin, symbol=symbol, from_=from_, to=to, limit=limit, **extra)

    async def movements(self, *, type: Union[str, Sequence[str], None] = None, chain: Optional[str] = None, asset: Optional[str] = None, min_usd: Optional[float] = None, labelled: Optional[bool] = None, address: Optional[str] = None, from_: Optional[TimeValue] = None, to: Optional[TimeValue] = None, limit: Optional[int] = None, cursor: Optional[str] = None, **extra: QueryValue) -> MovementsResponse:
        """Whale movements: on-chain transfers, exchange flows, mints / burns, DEX swaps and Hyperliquid whale moves (paginated);
        window ``from_`` / ``to`` (ISO 8601). ``since=`` is the deprecated name of ``from_``."""
        return await self._run(self.client.movements, type=type, chain=chain, asset=asset, min_usd=min_usd, labelled=labelled, address=address, from_=from_, to=to, limit=limit, cursor=cursor, **extra)

    async def exchange_flows(self, *, hours: Optional[int] = None, exchange: Optional[str] = None, asset: Optional[str] = None, from_: Optional[TimeValue] = None, **extra: QueryValue) -> ExchangeFlowsResponse:
        """On-chain exchange flows: in, out and net per exchange and asset over a window (``hours`` or ``from_`` until now)."""
        return await self._run(self.client.exchange_flows, hours=hours, exchange=exchange, asset=asset, from_=from_, **extra)

    async def stats(self, **extra: QueryValue) -> StatsResponse:
        """Deprecated (API 1.56.0, warns): coverage and freshness of the data. Use :meth:`status` (``data["coverage"]``
        and ``data["feeds"]``) and :meth:`me` (your key); GET /stats answers until v2."""
        return await self._run(self.client.stats, **extra)

    async def me(self) -> MeResponse:
        """The calling key: plan, limits per minute and day, today's usage, history window, overage. Not counted
        against the limits."""
        return await self._run(self.client.me)

    async def prices(self, *, coin: Union[str, Sequence[str], None] = None, **extra: QueryValue) -> PricesResponse:
        """Live prices (API 1.57.0): the price of the latest trade of every Hyperliquid perpetual market (main dex and
        builder-deployed markets such as xyz:TSLA), with the trade time ``ts``, its age ``ageSec`` and ``stale``, largest
        open interest first. ``coin``: one name or up to 50 (``"BTC,ETH"`` or a list); a named coin without a live price
        is listed in ``meta.warnings``. Every key and keyless. Pushed every second: :meth:`live_prices` (Business)."""
        return await self._run(self.client.prices, coin=coin, **extra)

    async def status(self) -> StatusResponse:
        """Public API status (no key needed, not counted against the limits): service state, ``apiVersion``, the
        freshness of every data feed (``data["feeds"]``) and since API 1.56.0 ``data["coverage"]``, what the service
        covers right now (the figures of the deprecated :meth:`stats`)."""
        return await self._run(self.client.status)

    # ---- Pagination --------------------------------------------------------------------------------------------------

    def pages(self, name: str, *, max_pages: Optional[int] = None, **params: QueryValue) -> AsyncIterator[ApiResponse]:
        """Every page of a paginated list as the full envelope (``async for page in bm.pages(...)``), following
        ``meta.nextCursor``; see :meth:`Blockmetric.pages`. The next page is fetched only when you ask for it."""
        return self._iterate(lambda _stop: self.client.pages(name, max_pages=max_pages, **params), stoppable=False)

    def paginate(self, name: str, *, max_pages: Optional[int] = None, **params: QueryValue) -> AsyncIterator[Dict[str, Any]]:
        """Every item of a paginated list (``async for item in bm.paginate("liquidations", ...)``), page by page; see
        :meth:`Blockmetric.paginate`. Stop early with ``break``."""
        return self._iterate(lambda _stop: self.client.paginate(name, max_pages=max_pages, **params), stoppable=False)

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
    ) -> AsyncIterator[Dict[str, Any]]:
        """New items of a feed as they arrive, oldest first (``async for liq in bm.follow("liquidations", coin="BTC")``);
        see :meth:`Blockmetric.follow`. Ends on ``break``, when ``stop_event`` is set or with :meth:`aclose`; the
        callbacks run in the iterator's thread."""
        return self._iterate(
            lambda stop: self.client.follow(name, interval=interval, backfill=backfill, max_pages_per_poll=max_pages_per_poll, stop_event=stop, on_error=on_error, on_gap=on_gap, **params),
            stoppable=True,
            stop_event=stop_event,
        )

    # ---- pandas ------------------------------------------------------------------------------------------------------

    @staticmethod
    def to_frame(res: Any, rows: Optional[str] = None, **options: Any) -> Any:
        """A response as a ``pandas.DataFrame`` (:func:`blockmetric.to_frame`; synchronous, no I/O). Needs pandas."""
        return Blockmetric.to_frame(res, rows, **options)

    # ---- Generic request ---------------------------------------------------------------------------------------------

    async def call(self, name: str, path: Optional[Mapping[str, str]] = None, **params: QueryValue) -> ApiResponse:
        """Calls an operation by its SDK name with the API's parameters; see :meth:`Blockmetric.call`."""
        return await self._run(self.client.call, name, path, **params)  # type: ignore[no-any-return]

    async def text(self, name: str, path: Optional[Mapping[str, str]] = None, *, format: str = "csv", **params: QueryValue) -> "TextResponse":
        """A row list as CSV or NDJSON text; see :meth:`Blockmetric.text`."""
        return await self._run(self.client.text, name, path, format=format, **params)  # type: ignore[no-any-return]

    async def request(self, path_and_query: str, auth: bool = True, *, as_text: bool = False) -> ApiResponse:
        """GET any API path relative to the base URL; see :meth:`Blockmetric.request`."""
        return await self._run(self.client.request, path_and_query, auth, as_text=as_text)  # type: ignore[no-any-return]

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
    ) -> AsyncIterator[Dict[str, Any]]:
        """Live data over Server-Sent Events (Desk: events and liquidations, Business: every channel) as an async
        iterator of envelope dicts (``async for env in bm.stream(channel="tape", coin="BTC")``; several channels on one
        connection: ``channel=["events", "liquidations"]``); plans, channels,
        filters, resume and reconnects as in
        :meth:`Blockmetric.stream`. Leaving the loop, a cancelled task or :meth:`aclose` shuts the connection down at
        once; the callbacks run in the stream's thread."""
        return self._iterate(
            lambda stop: self.client.stream(
                kinds=kinds,
                coin=coin,
                min_severity=min_severity,
                last_event_id=last_event_id,
                reconnect=reconnect,
                on_ready=on_ready,
                on_gap=on_gap,
                on_reconnect=on_reconnect,
                stop_event=stop,
                max_duration=max_duration,
                idle_timeout=idle_timeout,
                channel=channel,
                venue=venue,
                min_usd=min_usd,
                side=side,
                provisional=provisional,
            ),
            stoppable=True,
            stop_event=stop_event,
        )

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
    ) -> AsyncIterator[LivePrices]:
        """The live price of every Hyperliquid market (Business) as an async iterator of :class:`LivePrices` (full state
        in ``prices``, feed state in ``feed``) after every frame of ``channel=prices``; see
        :meth:`Blockmetric.live_prices`."""
        return self._iterate(
            lambda stop: self.client.live_prices(coin, reconnect=reconnect, on_ready=on_ready, on_reconnect=on_reconnect, stop_event=stop, max_duration=max_duration, idle_timeout=idle_timeout),
            stoppable=True,
            stop_event=stop_event,
        )


__all__ = ["AsyncBlockmetric"]
