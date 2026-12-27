# Generated from the Blockmetric OpenAPI document at release time. Do not edit by hand.
# OpenAPI 1.103.0
"""Typed response shapes of the Blockmetric API (TypedDicts: plain dicts at runtime)."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional, TypedDict, Union

API_VERSION = "1.103.0"


Venue = Literal["hyperliquid", "lighter", "binance", "bybit", "gate", "htx", "kucoin", "aster", "bitget"]


Side = Literal["long", "short"]


Severity = Literal[1, 2, 3, 4]


RadarEventKind = Literal["whale_open", "whale_close", "whale_liquidated", "big_liquidation", "liq_cascade", "funding_extreme", "funding_flip", "oi_spike", "hack", "depeg", "tvl_drop", "cex_outflow", "whale_near_liq", "record", "smart_money", "hl_market_change", "hl_manipulation", "hl_adl", "oracle_deviation", "vault_drawdown", "liq_extreme", "protocol_outflow", "incident", "unusual_outflow", "big_transfer", "stablecoin_mint", "stablecoin_burn", "dex_whale_trade", "risk_wallet_move", "risk_wallet_listed", "market_change"]


PositionEventKind = Literal["open", "close", "increase", "decrease", "flip", "liquidated"]


Plan = Literal["free", "pro", "desk", "api_dev", "api_pro"]


class MetaAttribution(TypedDict):
    """Ready-made credit (API 1.13.0). Display licences show it next to the data (license.attributionRequired)."""
    text: str  # "Data by Blockmetric · Source: Blockmetric Research": the credit line for this response.
    url: str  # Link the credit must carry.


class _MetaAccessRequired(TypedDict):
    historyDays: int  # Days of history the caller’s plan may read.
    historyFrom: str  # Oldest time the caller may read right now (now − historyDays).


class MetaAccess(_MetaAccessRequired, total=False):
    """The history window of the caller’s plan (API 1.14.0): rows before historyFrom are not served."""
    dailyHistoryFrom: str  # API 1.92.0: oldest time of daily buckets (tf=1d of /candles/{coin}, /open-interest/{coin}, /markets/{coin}/history) when the plan reads daily series beyond historyFrom; absent otherwise (daily buckets then follow historyFrom).


class _MetaWarningsItemRequired(TypedDict):
    code: Literal["clamped", "history", "coverage", "restricted"]  # clamped = a value outside its range was replaced by the nearest allowed one; history = cut to the plan history; coverage = part of the window was not collected; restricted = withheld exchange data was left out of an aggregate (meta.restricted).
    param: str  # The parameter concerned.
    message: str  # What was served instead, in plain words.


class MetaWarningsItem(_MetaWarningsItemRequired, total=False):
    requested: str  # The value asked for.
    applied: str  # The value used.


class _MetaRequired(TypedDict):
    updatedAt: Optional[str]  # Newest data timestamp in the response; null when there is no data yet.
    source: str  # What the data is built from, comma-separated: venues by name, every other input by its kind. Deprecated: use sources (the same inputs as a list); still sent until v2.
    sources: List[Literal["hyperliquid", "lighter", "lighter_rh", "dydx", "gmx", "binance", "bybit", "gate", "bitget", "kucoin", "htx", "aster", "onchain", "price_feed", "protocol_data", "exchange_reserves", "news", "risk_lists"]]  # What this response is built from: venues by name, every other input by its kind (onchain, price_feed, protocol_data, exchange_reserves, news, risk_lists). The credit line is meta.attribution.text.
    plan: Plan  # Deprecated: use GET /me (the caller's plan and its limits); still sent until v2.
    delayMinutes: int  # Feed delay of the caller's plan in minutes. Deprecated: use GET /me; every plan is real time, so this is always 0. Still sent until v2.
    commercial: bool  # Whether the caller's licence allows commercial use (with attribution). Deprecated: use license (license.id and license.display say what the licence allows); still sent until v2.
    license: License
    attribution: MetaAttribution  # Ready-made credit (API 1.13.0). Display licences show it next to the data (license.attributionRequired).
    access: MetaAccess  # The history window of the caller’s plan (API 1.14.0): rows before historyFrom are not served.


class Meta(_MetaRequired, total=False):
    nextCursor: Optional[str]  # Paginated lists only: pass as ?cursor= for the next page; null on the last page.
    nextUrl: Optional[str]  # Paginated lists only: the complete URL of the next page (same parameters + cursor); null on the last page.
    nextAfter: int  # Forward polling (?after=) only: pass as ?after= on the next poll: the id of the newest row returned, else the id that was given.
    warnings: List[MetaWarningsItem]  # Only when the request was not served exactly as asked (API 1.14.0); absent otherwise.
    restricted: List[Literal["binance", "bybit", "gate", "htx", "kucoin", "aster", "bitget"]]  # Exchanges whose rows and own sums are withheld from this response (sums over several venues stay). Absent when nothing is withheld, which is the default.


class License(TypedDict):
    """What the caller may do with this response (see /terms#api-license)."""
    id: Literal["keyless", "personal", "internal", "display", "enterprise"]  # Licence tier of the caller: keyless (no key, header X-Blockmetric-Access: public: non-commercial, attribution), personal (Free / Pro / Desk keys), internal (API Dev, legacy plan: one organisation, plus display to up to 1,000 monthly users with attribution), display (Business: any business use incl. your own product, attribution required), enterprise (contract).
    display: bool  # Whether the data may be shown to people outside the licensee (end users of its own product).
    attributionRequired: bool  # Whether the attribution must be shown next to the data, linked to the site.
    attribution: Optional[str]  # Short attribution text ("Data by Blockmetric"); null when no attribution duty applies. Deprecated: use meta.attribution.text, the credit line to show next to the data (attributionRequired says when); still sent until v2.
    redistribution: bool  # Whether raw redistribution / resale is allowed (Enterprise only).
    mauCap: Optional[int]  # Monthly active end users a display licence covers; null when not applicable.
    terms: str  # Licence terms.


class _ErrorBodyErrorRequired(TypedDict):
    code: Literal["invalid_param", "unauthorized", "key_required", "plan_required", "scope_required", "ip_not_allowed", "origin_not_allowed", "source_restricted", "linked_account", "https_required", "not_found", "method_not_allowed", "rate_limited", "daily_limit_exceeded", "stream_limit", "service_busy", "internal_error"]  # Stable machine-readable code (see the error catalogue).
    message: str  # Human-readable explanation; may change, do not parse it.
    doc_url: str  # Error catalogue entry for this code.
    request_id: str  # Same as the X-Request-Id header; quote it when contacting support.
    retryable: bool  # Whether the same request can succeed later (429 after Retry-After, 5xx with backoff). API 1.14.0.


class ErrorBodyError(_ErrorBodyErrorRequired, total=False):
    """snake_case on purpose (doc_url, request_id); the rest of the API is camelCase."""
    param: str  # The query or path parameter the error is about (API 1.14.0).
    hint: str  # Only on daily_limit_exceeded of a free key: one sentence with the daily limit of Free and of the next plan. Text for people; show it, do not parse it (API 1.98.0).
    upgrade_url: str  # Sent together with hint: where the plans and their request limits are compared (API 1.98.0).


class ErrorBody(TypedDict):
    error: ErrorBodyError  # snake_case on purpose (doc_url, request_id); the rest of the API is camelCase.


class _MarketRequired(TypedDict):
    venue: Venue
    coin: str  # Coin name as on Hyperliquid.
    mark: Optional[float]  # Mark price. On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index.
    oracle: Optional[float]  # Oracle / index price.
    fundingHourly: Optional[float]  # Hourly funding rate, fraction (0.0001 = 0.01 %/h).
    fundingApr: Optional[float]  # Annualised funding (hourly × 24 × 365), fraction.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest (USD). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included.
    volume24hUsd: Optional[float]  # 24h volume (USD).
    premium: Optional[float]  # Mark premium over the oracle, fraction.
    maxLeverage: Optional[int]  # Maximum leverage.
    mid: Optional[float]  # Venue mid price ((best bid + best ask) / 2) at the sample time. Hyperliquid only, else null.
    impactBid: Optional[float]  # Average fill price of a market sell of the venue impact notional (not the best bid). Hyperliquid only, else null.
    impactAsk: Optional[float]  # Average fill price of a market buy of the venue impact notional (not the best ask). Hyperliquid only, else null.
    impactSpreadBps: Optional[float]  # (impactAsk − impactBid) / their mid, in basis points. Null without both.
    updatedAt: str  # Newest data time of this item (ISO 8601 UTC).


class Market(_MarketRequired, total=False):
    trackedPositions: int  # GET /markets with venue hyperliquid (the default): tracked positions on this coin (API 1.56.0). Absent on other venues.
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    hasLiqMap: bool  # GET /markets with venue hyperliquid (the default): whether a liquidation map exists (GET /liqmap/{coin}; API 1.56.0). Absent on other venues.


class _MarketHistoryPointsItemRequired(TypedDict):
    t: str  # Bucket start (UTC).
    mark: Optional[float]  # Mark price, last sample of the bucket.
    oracle: Optional[float]  # Hyperliquid oracle price: the index price Hyperliquid computes from external spot sources and uses for funding; not a trade price. On HIP-3 markets the market's deployer sets it. Last sample of the bucket; null before we recorded it.
    premium: Optional[float]  # Premium as Hyperliquid reports it in the market context (fraction): the funding input from the impact prices against the oracle. Last sample of the bucket.
    impactBid: Optional[float]  # Average fill price of a market sell of the venue impact notional (not the best bid). Last sample of the bucket that had the impact prices.
    impactAsk: Optional[float]  # Average fill price of a market buy of the venue impact notional (not the best ask). Same sample as impactBid.
    fundingHourly: Optional[float]  # Hourly funding rate, fraction (0.0001 = 0.01 %/h): the venue rate divided by its funding interval in hours, last sample of the bucket. On venues that settle every hour (Hyperliquid, Lighter) the last sample of an hourly bucket is the rate settled at the end of that hour; on venues with a longer interval (most exchange contracts: 4 or 8 hours) it is the running rate of the period, which the venue settles only at its funding time, not a settled rate.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts. In the unit openInterestUnit names.
    openInterestUsd: Optional[float]  # Open interest, last sample of the bucket, in the unit openInterestUnit names (USD for our own samples). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026).
    openInterestUnit: Optional[Literal["USD", "USDT"]]  # Unit of openInterestUsd: USD = our own samples (exchange values converted with the USDT rate); USDT = the exchange’s own history for the time before our own collection (Binance, Bybit, Gate, HTX, KuCoin, Bitget; hourly buckets), values unchanged. null without open interest. API 1.42.0.
    longShortRatio: Optional[float]  # Long/short ratio, last value of the bucket. Hyperliquid: longUsd / shortUsd of the wallets we track. Binance, Bybit, Gate: long accounts / short accounts of all accounts on the exchange. null on every other venue and where nothing is stored. API 1.42.0.
    topAccountRatio: Optional[float]  # Binance, Gate, HTX: long / short accounts of the top traders. null elsewhere. API 1.42.0.
    topPositionRatio: Optional[float]  # Binance, Gate, HTX: long / short positions of the top traders. null elsewhere. API 1.42.0.
    longUsd: Optional[float]  # Hyperliquid only: tracked long notional. null elsewhere. API 1.42.0 (USD).
    shortUsd: Optional[float]  # Hyperliquid only: tracked short notional. null elsewhere. API 1.42.0 (USD).
    closed: bool  # false: the bucket is still forming and its values can change.


class MarketHistoryPointsItem(_MarketHistoryPointsItemRequired, total=False):
    fundingHourlyMean: Optional[float]  # tf=1d only (API 1.92.0): mean of the hourly funding values stored for the day (fraction per hour); times 24 the funding of the day. null when the day has none.
    fundingHours: int  # tf=1d only (API 1.92.0): how many hourly funding values fundingHourlyMean averages (24 on a venue that settles every hour; before our own collection one per settlement, 3 for an 8-hour interval).


class MarketHistory(TypedDict):
    coin: str  # Coin name as on Hyperliquid.
    venue: Literal["hyperliquid", "lighter", "binance", "bybit", "gate", "htx", "kucoin", "aster", "bitget"]  # The venue of this history (the venue parameter, default hyperliquid). API 1.42.0.
    tf: Literal["5m", "1h", "1d"]  # Bucket interval: 5m, 1h or 1d.
    dex: Optional[str]  # HIP-3 dex of the market (the part before the colon, e.g. xyz); null on the main dex and on other venues.
    oracleSetBy: Optional[Literal["hyperliquid", "deployer"]]  # Who sets the oracle price: hyperliquid (main-dex perps, from external spot sources) or deployer (HIP-3: the market's deployer). null on other venues (no oracle price is stored for them).
    points: List[MarketHistoryPointsItem]  # Oldest → newest; a bucket without a sample is missing (nothing interpolated). tf=1d: one bucket per UTC day, each value the last one of the day.


class FundingHeatmapCoinCumulative(TypedDict):
    """The columns of the window added up."""
    funding: float  # Funding over the covered hours of the window (fraction): what a 1x long paid per dollar of position, negative = it received.
    apr: Optional[float]  # Average annualised funding over the covered hours (fraction); null without covered hours.
    hoursCovered: float  # Hours of the window covered by stored funding.
    hoursInRange: float  # Hours of the window up to now, from the first stored funding of the coin on.
    daysCovered: int  # Columns with any covered time.


class FundingHeatmapCoin(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: float  # Open interest of the coin on the venue when the view was built (the row order), in the venue’s own counting (GMX: long plus short) (USD).
    funding: List[Optional[float]]  # Per column: funding paid over the covered hours of the column, a fraction of the position (what a 1x long paid per dollar; negative = it received). null where nothing is stored. Computed by us from the stored hourly rates (rate × covered time), at full double precision; days prepared before 22.12.2026 hold 7 decimals until they are read again.
    apr: List[Optional[float]]  # Per column: the same funding annualised over its covered hours (fraction). null where nothing is stored.
    hours: List[float]  # Per column: hours covered by stored funding (0 = nothing stored, never filled in).
    cumulative: FundingHeatmapCoinCumulative  # The columns of the window added up.


FundingHeatmap = TypedDict("FundingHeatmap", {"venue": Literal["hyperliquid", "lighter", "binance", "bybit", "gate", "htx", "kucoin", "bitget", "aster", "dydx", "gmx"], "days": int, "step": Literal["day", "week"], "columns": List[str], "from": Optional[str], "to": Optional[str], "coins": List[FundingHeatmapCoin], "preparing": List[str], "firstStored": Optional[str], "builtAt": Optional[str], "stale": bool, "page": int, "pages": int, "total": int}, total=False)


class _OiCellRequired(TypedDict):
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts. In the unit `unit` names.
    openInterestUsd: float  # Open interest in the unit `unit` names: the last value of the bucket (daily: the newest value of the UTC day). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026).
    unit: Literal["USD", "USDT"]  # USD = our own samples (exchange values converted with the USDT rate); USDT = the exchange’s open-interest history for the time before our own collection (Binance, Bybit, Gate, HTX, KuCoin, Bitget), values unchanged.


class OiCell(_OiCellRequired, total=False):
    longPlusShortUsd: float  # API 1.94.0, pool venues (GMX) only: open interest as the venue states it, long plus short (openInterestUsd is half of it).


class _OpenInterestByVenueNowByVenueHyperliquidRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueHyperliquid(_OpenInterestByVenueNowByVenueHyperliquidRequired, total=False):
    """Open interest of the coin on hyperliquid now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueLighterRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueLighter(_OpenInterestByVenueNowByVenueLighterRequired, total=False):
    """Open interest of the coin on lighter now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueBinanceRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueBinance(_OpenInterestByVenueNowByVenueBinanceRequired, total=False):
    """Open interest of the coin on binance now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueBybitRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueBybit(_OpenInterestByVenueNowByVenueBybitRequired, total=False):
    """Open interest of the coin on bybit now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueGateRequired(TypedDict):
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the own counting of Gate, which differs from contract to contract.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueGate(_OpenInterestByVenueNowByVenueGateRequired, total=False):
    """Open interest of the coin on gate now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueHtxRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueHtx(_OpenInterestByVenueNowByVenueHtxRequired, total=False):
    """Open interest of the coin on htx now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueKucoinRequired(TypedDict):
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the own counting of KuCoin, which does not match the contracts traded there.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueKucoin(_OpenInterestByVenueNowByVenueKucoinRequired, total=False):
    """Open interest of the coin on kucoin now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueAsterRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueAster(_OpenInterestByVenueNowByVenueAsterRequired, total=False):
    """Open interest of the coin on aster now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueBitgetRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueBitget(_OpenInterestByVenueNowByVenueBitgetRequired, total=False):
    """Open interest of the coin on bitget now."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueDydxRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueDydx(_OpenInterestByVenueNowByVenueDydxRequired, total=False):
    """Open interest of the coin on dydx now. dYdX: open interest one side (contracts times the oracle price)."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.


class _OpenInterestByVenueNowByVenueGmxRequired(TypedDict):
    openInterestOneSideUsd: float  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD).
    openInterestUsd: float  # Open interest at updatedAt (USD). One side, half of longPlusShortUsd.
    share: Optional[float]  # openInterestUsd / totalUsd (fraction); null when the venue is stale.
    updatedAt: Optional[str]  # When the venue last reported it.


class OpenInterestByVenueNowByVenueGmx(_OpenInterestByVenueNowByVenueGmxRequired, total=False):
    """Open interest of the coin on gmx now. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so."""
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    stale: bool  # API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise.
    longPlusShortUsd: float  # API 1.94.0: open interest as GMX states it, long plus short (openInterestUsd is half of it) (USD).


class OpenInterestByVenueNowByVenue(TypedDict, total=False):
    """Current open interest per venue; venues without the coin are missing."""
    hyperliquid: OpenInterestByVenueNowByVenueHyperliquid  # Open interest of the coin on hyperliquid now.
    lighter: OpenInterestByVenueNowByVenueLighter  # Open interest of the coin on lighter now.
    binance: OpenInterestByVenueNowByVenueBinance  # Open interest of the coin on binance now.
    bybit: OpenInterestByVenueNowByVenueBybit  # Open interest of the coin on bybit now.
    gate: OpenInterestByVenueNowByVenueGate  # Open interest of the coin on gate now.
    htx: OpenInterestByVenueNowByVenueHtx  # Open interest of the coin on htx now.
    kucoin: OpenInterestByVenueNowByVenueKucoin  # Open interest of the coin on kucoin now.
    aster: OpenInterestByVenueNowByVenueAster  # Open interest of the coin on aster now.
    bitget: OpenInterestByVenueNowByVenueBitget  # Open interest of the coin on bitget now.
    dydx: OpenInterestByVenueNowByVenueDydx  # Open interest of the coin on dydx now. dYdX: open interest one side (contracts times the oracle price).
    gmx: OpenInterestByVenueNowByVenueGmx  # Open interest of the coin on gmx now. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so.


class OpenInterestByVenueNow(TypedDict):
    """Open interest of the coin per venue right now (the latest market state)."""
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: the same sum with every contract counted once on every exchange (USD).
    totalUsd: Optional[float]  # Current open interest summed over the venues in byVenue that are not stale (see excludedVenues), openInterestUsd added up in each exchange’s own counting (USD).
    updatedAt: Optional[str]  # Newest update among the venues counted in totalUsd.
    excludedVenues: List[str]  # API 1.76.0: venues left out of totalUsd because their newest market reading of any coin is older than 30 minutes (a stalled feed), or their reading of this coin is that much older than the coin's newest one (a market the venue stopped quoting); they stay in byVenue with stale true. Empty when none.
    byVenue: OpenInterestByVenueNowByVenue  # Current open interest per venue; venues without the coin are missing.


class OpenInterestByVenuePointsItemByVenue(TypedDict, total=False):
    """Open interest per venue in this bucket, canonical venue order; a venue without a value is missing (never filled in)."""
    hyperliquid: OiCell  # Open interest of the coin on hyperliquid in this bucket.
    lighter: OiCell  # Open interest of the coin on lighter in this bucket.
    binance: OiCell  # Open interest of the coin on binance in this bucket.
    bybit: OiCell  # Open interest of the coin on bybit in this bucket.
    gate: OiCell  # Open interest of the coin on gate in this bucket.
    htx: OiCell  # Open interest of the coin on htx in this bucket.
    kucoin: OiCell  # Open interest of the coin on kucoin in this bucket.
    aster: OiCell  # Open interest of the coin on aster in this bucket.
    bitget: OiCell  # Open interest of the coin on bitget in this bucket.
    dydx: OiCell  # Open interest of the coin on dydx in this bucket. dYdX: open interest one side (contracts times the oracle price).
    gmx: OiCell  # Open interest of the coin on gmx in this bucket. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so.


class OpenInterestByVenuePointsItem(TypedDict):
    t: str  # Bucket start (UTC).
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: the same sum with every contract counted once on every exchange (USD).
    totalUsd: float  # Sum of openInterestUsd in byVenue, in the own counting of each exchange (a USDT value counts as USD).
    venues: int  # API 1.76.0: how many venues totalUsd sums in this bucket (the keys of byVenue). A jump of totalUsd together with a change of venues comes from a venue that started or stopped reporting, not from the market.
    byVenue: OpenInterestByVenuePointsItemByVenue  # Open interest per venue in this bucket, canonical venue order; a venue without a value is missing (never filled in).
    closed: bool  # false: the bucket is still forming and its values can change.


class OpenInterestByVenue(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    tf: Literal["1h", "1d"]  # Bucket interval: 1h or 1d.
    now: OpenInterestByVenueNow  # Open interest of the coin per venue right now (the latest market state).
    points: List[OpenInterestByVenuePointsItem]  # Oldest → newest; a bucket in which no venue has a value is missing.


class _FundingCellRequired(TypedDict):
    fundingHourly: Optional[float]  # Hourly funding rate, fraction. null on GMX (a pool venue has one rate per side: GET /dex-markets/gmx).
    fundingApr: Optional[float]  # Annualised funding, fraction. null on GMX.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest (USD; GMX: half of oiStatedUsd). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026).
    mark: Optional[float]  # Mark price (dYdX and GMX: the oracle price).
    updatedAt: str  # Newest data time of this item (ISO 8601 UTC).


class FundingCell(_FundingCellRequired, total=False):
    oiStatedUsd: Optional[float]  # API 1.94.0, GMX only: open interest as GMX states it, long plus short (USD).
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.


class FundingRowByVenue(TypedDict, total=False):
    """Funding per venue; venues without the coin are missing. dYdX and GMX (API 1.94.0) on the coins a market venue lists. On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index. Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included."""
    hyperliquid: FundingCell  # Funding of the coin on hyperliquid.
    lighter: FundingCell  # Funding of the coin on lighter.
    binance: FundingCell  # Funding of the coin on binance.
    bybit: FundingCell  # Funding of the coin on bybit.
    gate: FundingCell  # Funding of the coin on gate.
    htx: FundingCell  # Funding of the coin on htx.
    kucoin: FundingCell  # Funding of the coin on kucoin.
    aster: FundingCell  # Funding of the coin on aster.
    bitget: FundingCell  # Funding of the coin on bitget.
    dydx: FundingCell  # Funding of the coin on dydx. dYdX: open interest one side (contracts times the oracle price).
    gmx: FundingCell  # Funding of the coin on gmx. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so.


class FundingRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    hlOpenInterestUsd: Optional[float]  # Hyperliquid open interest in Hyperliquid’s own counting, long plus short (sort key) (USD).
    byVenue: FundingRowByVenue  # Funding per venue; venues without the coin are missing. dYdX and GMX (API 1.94.0) on the coins a market venue lists. On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index. Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included.
    aprSpread: Optional[float]  # Highest minus lowest annualised funding across every venue that quotes the coin (also withheld exchanges), fraction. null with fewer than two venues, and while exchange rows are withheld also unless at least 3 venues quote the coin and neither end of the spread is a rate shown in byVenue (it would give the rate of one exchange).
    maxAbsApr: Optional[float]  # Largest absolute annualised funding of any venue, fraction.


class LiquidationText(TypedDict, total=False):
    """Since 1.100.0: the exact decimal text of price or qty, taken from the exchange’s own figures, where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. Where the exact text is stored, price and qty are its nearest number."""
    price: str  # Exact decimal text of price.
    qty: str  # Exact decimal text of qty.


class _LiquidationRequired(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    venue: Venue
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Optional[Literal["long", "short"]]  # Side of the liquidated position.
    price: Optional[float]  # Fill price.
    qty: Optional[float]  # Quantity in coins.
    usd: Optional[float]  # Notional (USD).


class Liquidation(_LiquidationRequired, total=False):
    suspect: Optional[Literal["price_band", "range", "qty_volume"]]  # Only with suspect=include (API 1.72.0): null for a plausible row, else why the print failed our plausibility check. price_band = the price lay outside the band around the coin’s reference prices when it arrived; range = outside the band around the venue’s own price range of that moment (20 % for an average fill price, 30 % for an order or bankruptcy price); qty_volume = the notional is larger than the venue’s whole traded volume of that 5-minute bucket. Such rows are stored as the venue sent them and left out of every list, total, stream and webhook by default.
    text: LiquidationText  # Since 1.100.0: the exact decimal text of price or qty, taken from the exchange’s own figures, where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. Where the exact text is stored, price and qty are its nearest number.
    receivedAt: Optional[str]  # Since 1.100.0, on every row of GET /liquidations and every frame of the liquidations stream: when we received the venue’s live message (ISO 8601, ms), beside ts, the venue’s own time. null where it was not recorded: rows stored before 2 December 2026, Hyperliquid fill-record rows and rows filled in afterwards.
    origin: Optional[Literal["live", "archive", "backfill", "history"]]  # Since 1.100.0, on every row of GET /liquidations and every frame of the liquidations stream: how the row came into our store. live = received from the venue’s live stream as it happened; archive = Hyperliquid’s fill record, read hourly about 1 to 2 hours after the event; backfill = a liquidation of our own collection time the stream did not deliver, filled in afterwards from the venue’s history; history = read from a venue’s history for a time outside our live collection. null = not recorded (rows stored before 2 December 2026, gap repairs and tracked-wallet confirmations); such a row is as exact as any other. A backfilled row can cover several orders of one position. Treat unknown values like history.


class LiqBucket(TypedDict):
    px: float  # Lower edge of the price bucket.
    longUsd: float  # Long positions liquidated in this bucket (USD).
    shortUsd: float  # Short positions liquidated in this bucket (USD).
    positions: int  # Positions in the bucket.


class LiqMapTotals(TypedDict):
    """Sums over the rows of this object."""
    longUsd: float  # Total long (USD).
    shortUsd: float  # Total short (USD).
    positions: int  # Number of positions.


class LiqMapFarTotals(TypedDict):
    """Sums over the rows of this object."""
    longUsd: float  # Total long beyond the range (USD).
    shortUsd: float  # Total short beyond the range (USD).
    positions: int  # Number of positions.


class LiqMapFar(TypedDict):
    """API 1.74.0, once recorded: the levels beyond ±50 % of the mark from the same snapshot as buckets (buckets plus far.buckets are every level of the coin, none twice). Absent while not recorded."""
    beyondPct: float  # Range of buckets as a fraction of the mark (0.5 = ±50 %); far holds every level beyond it.
    buckets: List[LiqBucket]  # Every level beyond ±beyondPct, ascending, on the same bucket size: longs below mark × (1 − beyondPct) down to 0, shorts above mark × (1 + beyondPct) without an upper cap.
    totals: LiqMapFarTotals  # Sums over the rows of this object.


class LiqMapTotalsAll(TypedDict):
    """API 1.75.0, with far: totals plus far.totals, every level of the coin (each position counted once). totals keeps its ±50 %. Absent without far."""
    longUsd: float  # Total long, every level (USD).
    shortUsd: float  # Total short, every level (USD).
    positions: int  # Number of positions.


class LiqMapLeverageEveryBand(TypedDict):
    """Totals of every band over the same positions (positions without a stored leverage are in no band)."""
    longUsd: float  # Total long, every band (USD).
    shortUsd: float  # Total short, every band (USD).
    positions: int  # Number of positions.


class LiqMapLeverage(TypedDict):
    """API 1.77.0, with ?leverage= only: buckets and totals hold the positions of these bands, read now from the tracked positions (far and totalsAll are absent)."""
    bands: List[Literal["1-5", "5-10", "10-25", "25+", "1-2", "2-3", "3-5", "10-20", "20-25", "25-50", "50+"]]  # The leverage bands of buckets and totals: the four standard bands low to high, then the fine bands low to high.
    rangePct: float  # Range of buckets as a fraction of the mark (0.5 = ±50 %).
    everyBand: LiqMapLeverageEveryBand  # Totals of every band over the same positions (positions without a stored leverage are in no band).


class LiqMapPressure(TypedDict):
    """API 1.93.0: long liquidations below the mark against short liquidations above it within each band, from the buckets returned (a bucket counts by its midpoint). null when the coin has no levels."""
    bands: List[PressureBand]  # The bands 1, 2, 5 and 10 % of the mark, narrowest first, cumulative.


class _LiqMapRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Current Hyperliquid mark.
    bucketSize: Optional[float]  # Width of a price bucket.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).
    buckets: List[LiqBucket]  # Price buckets ascending within ±50 % of the mark; long liquidations sit below the mark, short liquidations above it.
    totals: LiqMapTotals  # Sums over the rows of this object.


class LiqMap(_LiqMapRequired, total=False):
    far: LiqMapFar  # API 1.74.0, once recorded: the levels beyond ±50 % of the mark from the same snapshot as buckets (buckets plus far.buckets are every level of the coin, none twice). Absent while not recorded.
    totalsAll: LiqMapTotalsAll  # API 1.75.0, with far: totals plus far.totals, every level of the coin (each position counted once). totals keeps its ±50 %. Absent without far.
    leverage: LiqMapLeverage  # API 1.77.0, with ?leverage= only: buckets and totals hold the positions of these bands, read now from the tracked positions (far and totalsAll are absent).
    pressure: Optional[LiqMapPressure]  # API 1.93.0: long liquidations below the mark against short liquidations above it within each band, from the buckets returned (a bucket counts by its midpoint). null when the coin has no levels.


class PressureBand(TypedDict):
    band: float  # Distance from the mark as a fraction (0.05 = 5 %).
    longUsd: float  # Long liquidations between the mark and band below it (USD).
    shortUsd: float  # Short liquidations between the mark and band above it (USD).
    ratio: Optional[float]  # longUsd / shortUsd; null when shortUsd is 0.
    imbalance: Optional[float]  # (longUsd - shortUsd) / (longUsd + shortUsd), from -1 (only shorts) to 1 (only longs); null when both are 0.


class LiquidationPressureRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: float  # Hyperliquid mark of the levels.
    bands: List[PressureBand]  # The bands 1, 2, 5 and 10 % of the mark, narrowest first, cumulative.


class _PositionRequired(TypedDict):
    address: str  # Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2).
    label: Optional[str]  # Wallet label (curated label or leaderboard display name).
    accountValue: Optional[float]  # Account value (USD).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Side
    size: float  # Size in coins.
    entryPx: Optional[float]  # Entry price.
    positionUsd: float  # Notional (USD).
    leverage: Optional[float]  # Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral.
    leverageType: Optional[str]  # cross | isolated
    liqPx: Optional[float]  # Liquidation price.
    liqDistance: Optional[float]  # Signed distance from the mark to the liquidation price, fraction (−0.12 = 12 % below the mark).
    mark: Optional[float]  # Hyperliquid mark price.
    marginUsed: Optional[float]  # Margin used (dYdX cross positions: computed, the notional times the market's initial margin fraction; the venue reports margin per subaccount only) (USD).
    unrealizedPnl: Optional[float]  # Unrealised PnL (USD).
    updatedAt: str  # Newest data time of this item (ISO 8601 UTC).


class Position(_PositionRequired, total=False):
    venue: Literal["hyperliquid", "lighter", "lighter_rh", "dydx", "gmx"]  # Venue of the position (present for the rows of the other venues; absent = Hyperliquid).
    liqSource: Literal["computed"]  # Set (computed) when liqPx is computed by us from the position's margin and the venue's rules, not reported by the venue: dYdX, GMX, and Lighter positions moved by trades since their read. Absent = reported by the venue.


class PositionEvent(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    kind: PositionEventKind
    side: Optional[Literal["long", "short"]]  # Position side (long / short); for trades and orders the side named in the description.
    sizeDelta: Optional[float]  # Change in coins.
    usdDelta: Optional[float]  # Change (USD).
    price: Optional[float]  # Price in the quote currency of the venue (USD / USDT / USDC).
    data: Any  # Kind-specific details (JSON) or null.


class Wallet(TypedDict):
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).
    accountValue: Optional[float]  # Account value (USD).
    pnlMonth: Optional[float]  # 30-day PnL (leaderboard) (USD).
    vlmMonth: Optional[float]  # 30-day volume (leaderboard) (USD).
    source: Optional[str]  # How the wallet was found (e.g. hl_leaderboard).
    priority: int  # Polling priority (1 = most often).
    firstSeen: str  # First time this item was observed (ISO 8601 UTC).
    lastPolledAt: Optional[str]  # Last time the wallet was read from Hyperliquid (ISO 8601 UTC), null = not yet.
    positionCount: Optional[int]  # Number of open positions.


class _WalletDetailTotalsRequired(TypedDict):
    positionUsd: float  # Open notional (USD).
    longUsd: float  # Long notional (USD).
    shortUsd: float  # Short notional (USD).
    unrealizedPnl: float  # Unrealised PnL summed over the positions that report one (USD).
    unrealizedPnlMissing: int  # Positions without a reported unrealised PnL (left out of unrealizedPnl, not counted as 0).


class WalletDetailTotals(_WalletDetailTotalsRequired, total=False):
    """Sums over the rows of this object."""
    accountLeverage: Optional[float]  # API 1.77.0: the leverage the open book really carries, positionUsd ÷ wallet.accountValue (the value that backs the positions: on a unified or portfolio margin account the collateral in the spot balances). The leverage of each position is the one set on the venue; a cross position draws on the whole account. Null without a position or an account value above 0.


class _WalletDetailRequired(TypedDict):
    wallet: Wallet  # The wallet itself: address, label and stored account data.
    positions: List[Position]  # Current positions, largest first.
    events: List[PositionEvent]  # Latest position events, newest first. Before we tracked the wallet: its moves built from its own fills in the fill archive (data.origin = hl_archive, negative id).
    totals: WalletDetailTotals  # Sums over the rows of this object.


class WalletDetail(_WalletDetailRequired, total=False):
    venue: Literal["hyperliquid"]  # Always "hyperliquid" (API 1.62.0; the other venues answer with VenueWalletDetail).


class VenueWalletDetailWallet(TypedDict):
    """The wallet: its id, its page and the totals of its stored accounts."""
    address: str  # The wallet id: Lighter account index, dYdX owner address (dydx1…) or GMX address (0x…).
    url: str  # The wallet page on Blockmetric.
    positionsUsd: float  # Open notional of every stored account (USD).
    positionCount: int  # Open positions
    accountValue: Optional[float]  # Account value summed over the accounts that report one (USD).
    firstSeen: Optional[str]  # When the first account of the wallet was stored.
    lastPolledAt: Optional[str]  # Newest read of the wallet’s accounts.


class VenueWalletDetailAccountsItem(TypedDict):
    account: str  # Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2).
    part: Optional[str]  # Where the account sits: "Subaccount 128 (isolated)" on dYdX, the chain on GMX; null on Lighter.
    label: Optional[str]  # Lighter: the name the owner chose (unverified).
    l1Address: Optional[str]  # Lighter: the account’s Ethereum address.
    accountValue: Optional[float]  # Account value (Lighter: as reported; dYdX: equity of the subaccount) (USD).
    pnl30d: Optional[float]  # 30-day PnL of the Lighter leaderboard (USD).
    pnlAllTime: Optional[float]  # All-time PnL of the Lighter leaderboard (USD).
    firstSeen: Optional[str]  # First time this item was observed (ISO 8601 UTC).
    lastPolledAt: Optional[str]  # Last read of the account; its positions are the state of that read.
    positions: List[Position]  # Open positions of the account, largest first.


class VenueWalletDetail(TypedDict):
    venue: Literal["lighter", "lighter_rh", "dydx", "gmx"]  # Venue of the wallet.
    wallet: VenueWalletDetailWallet  # The wallet: its id, its page and the totals of its stored accounts.
    accounts: List[VenueWalletDetailAccountsItem]  # Stored accounts of the wallet, largest open notional first.
    positions: List[Position]  # Every open position of the wallet, largest first.
    events: List[VenuePositionEvent]  # API 1.91.0: the wallet’s stored moves, newest first, at the wallet depth of the plan (empty before the venue’s first stored move, said in meta.warnings).


class VenuePositionEventData(TypedDict):
    """The position before and after the move and the two reads it lies between."""
    prevSize: float  # Size before, in coins.
    newSize: float  # Size after, in coins (0 = closed).
    prevSide: Optional[Literal["long", "short"]]  # Side before the move (null = no position before).
    positionUsd: float  # Notional after, as read (USD).
    prevPositionUsd: float  # Notional before, as read (USD).
    entryPx: Optional[float]  # Entry price.
    liqPx: Optional[float]  # Liquidation price after the move.
    leverage: Optional[float]  # Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral.
    prevReadAt: Optional[str]  # The read before the move; null = the account was not in the previous complete scan (dYdX, GMX).
    readAt: str  # The read that showed the move.
    basis: Literal["read", "trades"]  # read = a read of the account; trades = followed from the venue’s public trades between two reads (Lighter).


class VenuePositionEvent(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the read that showed the move.
    address: str  # The wallet: a 0x address (Hyperliquid, GMX, lowercase), the Lighter account index or the dYdX owner address (every subaccount).
    account: str  # Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    kind: Literal["open", "close", "increase", "decrease", "flip"]  # close = the position is gone (a read does not tell a close by hand from a liquidation).
    side: Literal["long", "short"]  # Side after the move (close, decrease: the side that was held).
    sizeDelta: float  # Change of the absolute size in coins (> 0 grew; flip: the new size).
    usdDelta: float  # sizeDelta at price (at the read’s own notional per coin where no mark is stored) (USD).
    price: Optional[float]  # The venue’s mark at the read.
    data: VenuePositionEventData  # The position before and after the move and the two reads it lies between.


class _WalletEodDayRequired(TypedDict):
    day: str  # UTC day of the daily snapshot (YYYY-MM-DD).
    ts: str  # Time of the snapshot (taken as the UTC day begins).
    positions: int  # Open perp positions of the wallet in the snapshot (every size).
    longUsd: float  # Long notional (USD).
    shortUsd: float  # Short notional (USD).
    accountValue: Optional[float]  # Perp account value as the snapshot holds it (null where the snapshot has no such column) (USD).


class WalletEodDay(_WalletEodDayRequired, total=False):
    accounts: int  # API 1.91.0, with ?venue=: accounts of the wallet with a position in the snapshot (dYdX subaccounts, GMX chains).


class _WalletEodPositionRequired(TypedDict):
    day: str  # UTC day of the snapshot (YYYY-MM-DD).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Literal["long", "short"]  # Position side (long / short); for trades and orders the side named in the description.
    size: float  # Size in coins.
    notional: float  # Notional (USD).
    entryPx: Optional[float]  # Entry price.
    liqPx: Optional[float]  # Liquidation price (null = none).
    leverage: Optional[float]  # Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral.
    leverageType: Optional[str]  # cross | isolated


class WalletEodPosition(_WalletEodPositionRequired, total=False):
    account: str  # API 1.91.0, with ?venue=: the account the position sits in.
    readAt: str  # API 1.91.0, with ?venue=: the read the snapshot took the position from.


class VaultHistoryPoint(TypedDict):
    ts: str  # Sample time of Hyperliquid’s vault portfolio.
    accountValue: Optional[float]  # Account value (USD).
    pnl: Optional[float]  # All-time PnL (USD).


class WalletHistoryVaultFollowersItem(TypedDict):
    day: str  # YYYY-MM-DD
    followers: int  # Followers listed (100 = at least 100).


class WalletHistoryVault(TypedDict):
    """A vault: its account value, all-time PnL and followers over time; null for any other address."""
    points: List[VaultHistoryPoint]  # Oldest first.
    followers: List[WalletHistoryVaultFollowersItem]  # Followers per UTC day as our vault reads saw them, oldest first.


class WalletHistoryCoverage(TypedDict):
    """What is stored for every wallet: the snapshot days and how far the moves from the fill archive reach (null = not stored yet). With venue: movesFrom = the day of the venue’s first stored move, movesUntil null."""
    eodFrom: Optional[str]  # First stored snapshot day (YYYY-MM-DD).
    eodTo: Optional[str]  # Newest stored snapshot day.
    positionsMinUsd: Optional[float]  # Notional from which positions are stored (USD).
    movesFrom: Optional[str]  # First day of the wallet moves built from the fill archive (GET /wallets/{address} events).
    movesUntil: Optional[str]  # How far the fill archive has been read for those moves (exclusive).


class _WalletHistoryRequired(TypedDict):
    address: str  # The wallet: a 0x address (Hyperliquid, GMX, lowercase), the Lighter account index or the dYdX owner address (every subaccount).
    eod: List[WalletEodDay]  # The open book once a day, oldest first.
    positions: List[WalletEodPosition]  # Positions from $10,000 notional: of the newest snapshot (positions=latest) or of every snapshot (positions=all), oldest day first, largest first.
    vault: Optional[WalletHistoryVault]  # A vault: its account value, all-time PnL and followers over time; null for any other address.
    coverage: WalletHistoryCoverage  # What is stored for every wallet: the snapshot days and how far the moves from the fill archive reach (null = not stored yet). With venue: movesFrom = the day of the venue’s first stored move, movesUntil null.


class WalletHistory(_WalletHistoryRequired, total=False):
    venue: Literal["lighter", "lighter_rh", "dydx", "gmx"]  # API 1.91.0, with ?venue=: the venue of the wallet (absent for Hyperliquid).
    url: str  # API 1.91.0, with ?venue=: the wallet page on Blockmetric.


class WalletActivityItemPosition(TypedDict):
    """kind position: the Hyperliquid position change; null for a transfer."""
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    change: str  # open | increase | decrease | close | flip | liquidated
    side: Optional[Literal["long", "short"]]  # Position side (long / short); for trades and orders the side named in the description.
    sizeDelta: Optional[float]  # Signed change of the size in coins.
    usdDelta: Optional[float]  # Signed change of the notional (USD).
    price: Optional[float]  # Stored price of the change (fill archive: average fill price).
    source: Literal["poller", "hl_archive"]  # Data source id or name of this item.


class WalletActivityItemTransferCounterparty(TypedDict):
    """The other side of the movement (for a DEX trade the pool); null for a transfer to itself."""
    address: Optional[str]  # Wallet or contract address (EVM lowercase 0x…, or Bitcoin).
    label: Optional[str]  # Sourced label, null when we have none.
    kind: Optional[str]  # Kind of the item (enum of this field).


class WalletActivityItemTransfer(TypedDict):
    """kind transfer: the stored on-chain movement; null for a position change."""
    chain: str  # Chain of the movement: ethereum, arbitrum or base.
    tx: str  # Transaction hash.
    type: str  # transfer | exchange_in | exchange_out | exchange_exchange | mint | burn | bridge | dex_buy | dex_sell
    direction: Literal["in", "out", "self"]  # Relative to the wallet: in = received, out = sent, self = both sides are the wallet.
    asset: str  # Asset symbol (stablecoins, ETH, BTC …).
    amount: float  # Amount in units of the asset, every stored digit.
    usd: Optional[float]  # USD at detection (null: no fresh price) (USD).
    counterparty: Optional[WalletActivityItemTransferCounterparty]  # The other side of the movement (for a DEX trade the pool); null for a transfer to itself.


class WalletActivityItem(TypedDict):
    id: str  # "p:<id>" a polled position change, "f:<id>" a move built from the fill archive, "m:<id>" an on-chain movement.
    ts: str  # Time of the change or of the block.
    kind: Literal["position", "transfer"]  # Kind of the item (enum of this field).
    network: str  # hyperliquid, ethereum, arbitrum or base.
    position: Optional[WalletActivityItemPosition]  # kind position: the Hyperliquid position change; null for a transfer.
    transfer: Optional[WalletActivityItemTransfer]  # kind transfer: the stored on-chain movement; null for a position change.


class WalletActivityHeatmapBySource(TypedDict):
    """Events counted per source."""
    positions: int  # Polled position changes.
    fills: int  # Moves from the fill archive.
    transfers: int  # On-chain movements.


class WalletActivityHeatmap(TypedDict):
    """Order book heatmap over time (with ?hours=), else null."""
    cells: List[List[int]]  # cells[weekday][hour]: weekday 0 = Monday … 6 = Sunday, hour 0–23 UTC.
    total: int  # Events counted.
    bySource: WalletActivityHeatmapBySource  # Events counted per source.
    firstTs: Optional[str]  # Oldest counted event.
    lastTs: Optional[str]  # Newest counted event.
    capped: bool  # A source had more rows in the window than capPerSource: its newest ones were counted (firstTs says how far back).
    capPerSource: int  # Rows counted at most per source.


class WalletActivityExchangeFlowsRowsItem(TypedDict):
    exchange: str  # Exchange name (as labelled from its own proof-of-reserves addresses).
    deposits: int  # Transfers from the wallet to the exchange.
    depositUsd: float  # Their USD at detection (USD).
    withdrawals: int  # Transfers from the exchange to the wallet.
    withdrawalUsd: float  # Their USD at detection (USD).
    netUsd: float  # withdrawalUsd − depositUsd (USD).
    unpriced: int  # Transfers without a USD value (counted, not valued).
    chains: List[str]  # Chains involved.
    lastTs: str  # Newest transfer with this exchange.


class WalletActivityExchangeFlows(TypedDict):
    """Exchange addresses from the exchanges’ own proof-of-reserves lists."""
    depositUsd: float  # Sent to exchange addresses (USD).
    withdrawalUsd: float  # Received from exchange addresses (USD).
    netUsd: float  # withdrawalUsd − depositUsd (USD).
    transfers: int  # Transfers with exchange addresses counted.
    rows: List[WalletActivityExchangeFlowsRowsItem]  # Largest total first.


WalletActivity = TypedDict("WalletActivity", {"address": str, "from": str, "items": List[WalletActivityItem], "heatmap": WalletActivityHeatmap, "exchangeFlows": WalletActivityExchangeFlows}, total=False)


class SecurityItemAmountReportedItem(TypedDict):
    usd: float  # The value the source states, exactly as stated (USD).
    text: str  # The figure in the source’s own wording, e.g. "about $5.71 million".
    approximate: bool  # true: the wording marks the figure as approximate ("about", "~", "roughly").
    source: str  # Organisation of the linked report (the outlet, the security firm, the project).
    statedBy: Optional[str]  # The party the linked report names as the origin of the figure, null when it is the report’s own count.
    sourceType: Literal["project", "firm", "outlet", "authority"]  # Kind of the linked report.
    url: str  # The linked report that states the figure.
    date: Optional[str]  # UTC day of the report (YYYY-MM-DD): the day of an X post, else the day we linked it.


class SecurityItemLinksItem(TypedDict):
    kind: str  # Kind of the item (enum of this field).
    url: str  # Link (absolute URL).
    label: str  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).


class SecurityItem(TypedDict):
    id: str  # "evt_<radar event id>" (detector) or "inc_<incident id>" (curated).
    origin: Literal["detector", "curated"]  # detector = found by our detectors in market data; curated = an incident written up by us with primary sources.
    ts: str  # Event time (detector) or publication time (curated).
    date: str  # UTC day of the incident (YYYY-MM-DD).
    kind: str  # Radar event kind ("incident" for curated items).
    type: str  # Incident type (exploit, oracle_manipulation, …) or detector type (depeg, outflow, adl, …).
    severity: Severity
    title: str  # One-line factual title in our own words.
    summary: Optional[str]  # Our own factual text.
    chains: List[str]  # Chains involved.
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    amountUsd: Optional[float]  # Confirmed loss / flow: a figure of a primary source we read, or our own on-chain sum. null without one, also when a figure is reported but not confirmed (amountStatus "reported") (USD).
    amountStatus: Literal["confirmed", "reported", "none"]  # confirmed: amountUsd is set. reported: no confirmed amount, a named party states a figure that we link and did not read ourselves (amountReported…). none: no figure.
    amountReportedUsd: Optional[float]  # The reported, not confirmed loss when every source states the same value; null when sources differ (see the Min / Max fields), when the amount is confirmed, or without a figure. Never part of a total (USD).
    amountReportedMinUsd: Optional[float]  # Lowest reported, not confirmed figure (USD).
    amountReportedMaxUsd: Optional[float]  # Highest reported, not confirmed figure (USD).
    amountReportedText: Optional[str]  # The reported figure in the sources’ own wording; a range ("$884,000 to around $1.06 million") when sources differ. Never an average.
    amountReported: List[SecurityItemAmountReportedItem]  # Every reported, not confirmed figure with its source. Empty once a confirmed amount stands.
    status: Optional[str]  # Curated: unknown | ongoing | funds_frozen | partially_recovered | recovered | not_recovered | resolved.
    url: str  # Evidence page on the website.
    links: List[SecurityItemLinksItem]  # Curated: primary-source links (post-mortem, announcement, tx, address, governance) and coverage links.
    data: Any  # Detector: the evidence numbers of the event (JSON). Curated: recoveredUsd, amountSource, amountText, recoveredText, historical, quiet (true: listed without an alert, webhook, stream entry or post), verifiedAt, txs.


class RiskListing(TypedDict):
    category: Literal["sanctioned", "stolen_funds", "exploit", "drainer", "phishing", "other"]  # The source’s classification: sanctioned (OFAC), stolen_funds, exploit, drainer, phishing, other.
    source: Literal["ofac_sdn", "fbi_ic3", "incident"]  # ofac_sdn (OFAC SDN list), fbi_ic3 (FBI / IC3 announcement) or incident (the affected protocol’s own post-mortem).
    sourceLabel: str  # How the source is named, e.g. "OFAC SDN list", "FBI (IC3 PSA I-022625-PSA)".
    sourceUrl: str  # Link to the listing at the source.
    sourceDate: Optional[str]  # Date of the listing (YYYY-MM-DD): the publication for FBI and post-mortems, the first SDN list that contained the address for OFAC.
    listing: str  # The one claim, in the source’s terms: "Listed as <category> by <source>, <date>".
    detail: Optional[str]  # The source’s own wording (FBI quote, OFAC sanctions programs, role in the post-mortem). Never a name.
    assets: Optional[str]  # OFAC: the currency tickers of the address fields, e.g. "ETH, USDT".
    incidentId: Optional[int]  # Curated incident the listing belongs to (/security/incidents/<id>).
    firstSeen: str  # When we first imported the listing.


class ListedWallet(TypedDict):
    address: str  # The address as listed (EVM and bech32 lower case, other formats as listed).
    network: str  # Address family: evm (one key on every EVM chain), bitcoin, tron, litecoin, monero …
    tracked: bool  # We follow its on-chain movements (EVM on Ethereum, Arbitrum, Base; Bitcoin).
    category: Literal["sanctioned", "stolen_funds", "exploit", "drainer", "phishing", "other"]  # The source’s classification.
    source: Literal["ofac_sdn", "fbi_ic3", "incident"]  # ofac_sdn | fbi_ic3 | incident.
    sourceLabel: str  # How the source is named.
    sourceUrl: str  # Link to the listing at the source.
    sourceDate: Optional[str]  # Date of the listing (YYYY-MM-DD).
    listing: str  # "Listed as <category> by <source>, <date>".
    detail: Optional[str]  # The source’s own wording. Never a name.
    assets: Optional[str]  # OFAC: currency tickers of the address fields.
    incidentId: Optional[int]  # Curated incident of the listing.
    firstSeen: str  # When we first imported the listing.
    lastMoveTs: Optional[str]  # Newest tracked movement of the address.
    movements: int  # Tracked movements of the address.
    balanceUsd: Optional[float]  # Last known balance on the scanned EVM chains at our prices, null when not read or not priced (USD).
    balanceAt: Optional[str]  # When the balance was read.


class RiskMovementFrom(TypedDict):
    """Start of the window (ISO 8601 UTC) or the sending side of a movement."""
    address: Optional[str]  # Wallet or contract address (EVM lowercase 0x…, or Bitcoin).
    label: Optional[str]  # Label with a cited source (exchange proof of reserves, protocol docs), else null. Never a risk label.
    url: Optional[str]  # Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none.


class RiskMovementTo(TypedDict):
    """End of the window (ISO 8601 UTC) or the receiving side of a movement."""
    address: Optional[str]  # Wallet or contract address (EVM lowercase 0x…, or Bitcoin).
    label: Optional[str]  # Label with a cited source, else null. Never a risk label.
    url: Optional[str]  # Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none.


RiskMovement = TypedDict("RiskMovement", {"id": int, "ts": str, "chain": str, "type": str, "asset": str, "amount": float, "usd": Optional[float], "priceSource": Optional[str], "title": str, "listedAddress": str, "listedSide": Literal["from", "to"], "from": RiskMovementFrom, "to": RiskMovementTo, "unverifiedToken": bool, "block": int, "tx": str, "txUrl": Optional[str]}, total=False)


class ReportSectionsItem(TypedDict):
    id: str  # Anchor of the section on the page (url#id).
    title: str  # Heading of the section.


class Report(TypedDict):
    date: str  # The UTC day the report is about (YYYY-MM-DD).
    title: str  # Headline of the report.
    summary: str  # One or two sentences on the day.
    coins: List[str]  # Coins with the largest liquidations of the day (up to three).
    sections: List[ReportSectionsItem]  # The sections of the text, in order.
    words: int  # Words of the text.
    url: str  # The page of the report.
    publishedAt: str  # When the report was written.
    updatedAt: str  # When the text last changed: publishedAt, or the time of a revision after the figures of the day were rebuilt.
    dataAsOf: Optional[str]  # When the figures in the text were frozen.


class ReportDetailSectionsItem(TypedDict):
    id: str  # Anchor of the section on the page (url#id).
    title: str  # Heading of the section.
    text: str  # Text of the section, plain text: paragraphs separated by a blank line, list items as lines starting with "- ", table rows as lines with cells joined by " | ".


class ReportDetail(TypedDict):
    date: str  # The UTC day the report is about (YYYY-MM-DD).
    title: str  # Headline of the report.
    summary: str  # One or two sentences on the day.
    coins: List[str]  # Coins with the largest liquidations of the day (up to three).
    intro: str  # The opening paragraph, plain text.
    sections: List[ReportDetailSectionsItem]  # The sections of the text, in order.
    words: int  # Words of the text.
    url: str  # The page of the report.
    publishedAt: str  # When the report was written.
    updatedAt: str  # When the text last changed: publishedAt, or the time of a revision after the figures of the day were rebuilt.
    dataAsOf: Optional[str]  # When the figures in the text were frozen.


class ListedWalletDetailBalancesItem(TypedDict):
    chain: str  # ethereum | arbitrum | base | hyperliquid.
    checkedAt: str  # When the balances were read.
    balances: Dict[str, float]  # Units per asset (native ETH and the curated tokens with a balance; on hyperliquid the account value in USD as accountValue).
    usd: Optional[float]  # Their value at our prices (USD).


class ListedWalletDetail(TypedDict):
    address: str  # The address as listed.
    network: str  # Address family (evm, bitcoin, tron …).
    tracked: bool  # We follow its on-chain movements.
    listings: List[RiskListing]  # Every active listing of the address, oldest first.
    balances: List[ListedWalletDetailBalancesItem]  # Last known balances per scanned EVM chain and the Hyperliquid account of the same key.
    movements: List[RiskMovement]  # Tracked movements, newest first, within the plan history.


class RadarEvent(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: RadarEventKind
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Any  # Kind-specific details (JSON) or null. The fields per kind: RadarEventTyped (a data schema for the whale, liquidation, funding, open-interest, depeg, TVL, exchange-outflow and incident kinds; open for the other kinds).
    source: Optional[str]  # Data source id of the event (for example radar).


class StatsWallets(TypedDict):
    """Number of distinct wallets."""
    total: int  # Total number.
    polled: int  # Wallets read at least once.
    withPositions: int  # Wallets with at least one open position.


class StatsPositions(TypedDict):
    """Number of positions."""
    count: int  # Number of items (liquidations, positions …) in the group.
    totalUsd: float  # Open notional (USD).
    longUsd: float  # Long (USD).
    shortUsd: float  # Short (USD).
    coins: int  # Number of coins.


class StatsMarketsItem(TypedDict):
    venue: Venue
    coins: int  # Number of coins.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class StatsEvents(TypedDict):
    """Events of this view (newest first) or their count."""
    radar: int  # Stored radar events.
    positionEvents: int  # Stored whale position changes.
    liquidations24h: int  # Liquidations in the last 24 hours.
    liquidations24hUsd: float  # Liquidations in the last 24 h (USD).


class StatsLiqLevels(TypedDict):
    """Liquidation map: coins, price buckets and the last update."""
    coins: int  # Number of coins.
    buckets: int  # Price buckets.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class _StatsJobsItemRequired(TypedDict):
    job: str  # The data feed id (since 1.56.0; before, an internal job name).
    lastRun: str  # Newest successful update of the feed.


class StatsJobsItem(_StatsJobsItemRequired, total=False):
    feed: str  # The same feed id: the id in GET /status feeds[], whose label is its plain-English name (API 1.14.0).


class StatsFocus(TypedDict):
    """Table counts of the heatmap, long/short and cluster statistics. Deprecated: use GET /status coverage (heatmap coins and the newest snapshot); not sent since 1.56.0."""
    heatmapSnapshots: int  # Stored heatmap snapshots.
    heatmapCoins: int  # Coins with heatmap snapshots.
    heatmapUpdatedAt: Optional[str]  # Newest heatmap snapshot.
    longShortRows: int  # Stored long/short rows.
    longShortUpdatedAt: Optional[str]  # Newest long/short row.
    whaleLabels: int  # Wallet labels with a cited source.
    clusterObservations: int  # Liquidation clusters observed for the hit-rate statistic.
    clustersReached: int  # Of those, clusters the price reached.
    telegramCards: int  # Cards posted to the public Telegram channel.


class _StatsRequired(TypedDict):
    wallets: StatsWallets  # Number of distinct wallets.
    positions: StatsPositions  # Number of positions.
    markets: List[StatsMarketsItem]  # Markets per venue.
    events: StatsEvents  # Events of this view (newest first) or their count.
    liqLevels: StatsLiqLevels  # Liquidation map: coins, price buckets and the last update.
    jobs: List[StatsJobsItem]  # The newest update of every data feed of GET /status (one entry per feed since 1.56.0). Deprecated: use GET /status feeds (label, state and age of every feed); still sent until v2.


class Stats(_StatsRequired, total=False):
    focus: StatsFocus  # Table counts of the heatmap, long/short and cluster statistics. Deprecated: use GET /status coverage (heatmap coins and the newest snapshot); not sent since 1.56.0.


class Coin(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark price.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest in Hyperliquid’s own counting, long plus short (USD).
    volume24hUsd: Optional[float]  # 24h volume (USD).
    fundingApr: Optional[float]  # Annualised funding, fraction.
    maxLeverage: Optional[int]  # Maximum leverage the venue allows on this market.
    trackedPositions: int  # Tracked positions on this coin.
    hasLiqMap: bool  # Whether a liquidation map exists.


class SpotPair(TypedDict):
    key: str  # The pair's coin key in Hyperliquid's data, the {coin} value of GET /candles/{coin}?market=spot that always names exactly this pair, e.g. @142 (canonical pairs by name, e.g. PURR/USDC).
    pair: str  # Spot pair by token names, e.g. UBTC/USDC.
    baseToken: str  # Base token of the pair, e.g. UBTC.
    quoteToken: str  # Quote token of the pair (USDC).
    volume24hUsd: Optional[float]  # 24h notional volume of the pair in the quote token USDC, from our newest reading of the pair (every 5 minutes); null when we have no reading.
    canonical: bool  # true for Hyperliquid's canonical pair of the token (key by name, such as PURR/USDC).
    live: bool  # true: we follow the pair's trades live right now, so its candles are current (provisional, updated every 30 seconds); false: hourly from the fill record, about 1 to 2 hours behind. The most traded pairs are live (at least $100k of 24h volume, up to 30).


class CandlesCandlesItemVolumeByVenueItem(TypedDict):
    venue: Literal["hyperliquid", "lighter", "binance", "bybit", "gate", "htx", "kucoin", "bitget", "aster", "dydx", "gmx"]  # Venue (open list: accept unknown values).
    usd: float  # Notional traded on the venue in the bucket (USD).
    provisional: bool  # true: a part of the volume of this venue is still live.


class _CandlesCandlesItemRequired(TypedDict):
    t: str  # Bucket start (UTC).
    open: float  # Open price of the bucket.
    high: float  # High price of the bucket.
    low: float  # Low price of the bucket.
    close: float  # Close price of the bucket.
    volumeUsd: Optional[float]  # Traded volume of the bucket. Hyperliquid trade candles (price trades, volumeVenue hyperliquid): the USD notional of the Hyperliquid taker fills from the fill record (takerBuyUsd + takerSellUsd). 1h, 4h and 1d candles with a Hyperliquid mark price: the exact sum of the Hyperliquid taker fills of every hour in the bucket, once every hour of the bucket is aggregated (about 1 to 2 hours after it closes; never a partial sum), 0 when the archived hours had no trade. Otherwise the quote volume of the trade candle where the venue reports it, else null (USD).
    volumeBase: Optional[float]  # Traded volume in base units (Hyperliquid units): Σ size of the Hyperliquid taker fills on a Hyperliquid trade candle, else from the trade candle; null where unknown (the hourly volume aggregates hold USD notional only).
    volumeVenue: Optional[Literal["binance", "hyperliquid"]]  # Venue the volume was traded on.
    trades: Optional[int]  # Trades (Hyperliquid taker fills) in the bucket, from the same fill record as volumeUsd; null where volumeUsd is not a Hyperliquid fill sum.
    takerBuyUsd: Optional[float]  # USD notional of the Hyperliquid taker buys in the bucket (aggressor bought); with takerSellUsd the input of a cumulative volume delta. Null where the bucket has no Hyperliquid trade data, 0 for archived hours without a trade (USD).
    takerSellUsd: Optional[float]  # USD notional of the Hyperliquid taker sells in the bucket (aggressor sold). Null where the bucket has no Hyperliquid trade data, 0 for archived hours without a trade (USD).
    price: Literal["mark", "trades", "mixed", "oracle", "spot"]  # mark = our Hyperliquid mark samples (every 30 seconds or more often), trades = trade candles of the volume venue (Hyperliquid trade candles from the fill record where volumeVenue is hyperliquid), mixed = both within the bucket. Only with price=oracle: oracle = Hyperliquid oracle price from our samples (not a trade price; no volume). Only with market=spot: spot = trade candle of the coin's Hyperliquid spot pair (data.spot) from the fill record, the newest hours from live trades (provisional).
    provisional: bool  # true: part of the bucket comes from the live Hyperliquid trades we receive because the fill record does not have its hour yet (about 1 to 2 hours); the bucket is replaced from the fill record then. Also true for a closed bucket shown from our mark samples while its traded volume is still pending (the archive has not delivered its hour and the live trades did not cover all of it): volumeUsd is null until the archive hour arrives. Never complete.
    complete: bool  # false when samples are missing in the bucket, it is still forming, it is provisional, or part of its OHLC is derived (rows from before high/low/open were stored; hourly rows compacted after 90 days, whose sample count is not kept). price=oracle: true only when every 5-minute sample of the closed bucket is stored.


class CandlesCandlesItem(_CandlesCandlesItemRequired, total=False):
    usdPending: Literal[true]  # Sent (true) on a provisional Hyperliquid trade candle whose live part had a gap that we filled from the venue's 5-minute candle: price, volumeBase and trades are the venue's, but the USD notional and the taker split of that part are not known, so volumeUsd, takerBuyUsd and takerSellUsd are null (no data, not zero) until the fill record's hour replaces the bucket, about 1 to 2 hours later.
    volumeAllUsd: Optional[float]  # Volume of all venues (API 1.70.0): the USD notional traded in the bucket on every perpetual venue whose stored volume covers the whole bucket, summed; the same sum as the all-venue volume bars of our charts. A venue counts when its stored data covers every part of the bucket, else it is left out of that bucket (never a partial sum, nothing estimated); venues switched off or withheld are left out. Null where no venue covers the bucket, for a bucket the window end `to` cuts, and with price=oracle or market=spot (USD).
    volumeAllProvisional: bool  # true: a part of volumeAllUsd is still live (Hyperliquid trades the fill record does not have yet, or exchange data of the last minute not settled yet); false when volumeAllUsd is final or null.
    volumeByVenue: List[CandlesCandlesItemVolumeByVenueItem]  # With volume=venues: the parts of volumeAllUsd, one per venue that covers the whole bucket (empty where none does).


class CandlesOracle(TypedDict):
    """Only with price=oracle (API 1.33.0): the candles are Hyperliquid oracle prices (price oracle), OHLC from our stored points (5-minute buckets: the last sample of the bucket; after 90 days the last value of each hour), every volume field null."""
    setBy: Literal["hyperliquid", "deployer"]  # Who sets the oracle price: hyperliquid (main-dex perps) or deployer (HIP-3: the market's deployer).
    dex: Optional[str]  # HIP-3 dex of the market (the part before the colon, e.g. xyz); null on the main dex.
    note: str  # What the series is. Main dex: Hyperliquid oracle price: the index price Hyperliquid computes from external spot prices, used for funding. Not a trade price. Sampled every 30 seconds or more often. HIP-3: Oracle price set by the market's deployer (HIP-3), used for funding. Not a trade price.


class CandlesSpot(TypedDict):
    """Only with market=spot (API 1.33.0; every Hyperliquid USDC spot pair since 1.34.0, GET /candles/spot-pairs): the Hyperliquid spot pair the candles are traded on (price spot, volumeVenue hyperliquid; volumeUsd, takerBuyUsd and takerSellUsd are notional in the quote token USDC)."""
    pair: str  # Spot pair by token names, e.g. UBTC/USDC.
    key: str  # The pair's coin key in Hyperliquid's data, e.g. @142 (canonical pairs by name, e.g. PURR/USDC).
    baseToken: str  # Base token of the pair, e.g. UBTC.
    quoteToken: str  # Quote token of the pair (USDC).


class _CandlesRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    tf: Literal["5m", "15m", "1h", "4h", "1d"]  # Bucket interval: 5m, 15m, 1h, 4h or 1d.
    candles: List[CandlesCandlesItem]  # Oldest → newest.


class Candles(_CandlesRequired, total=False):
    oracle: CandlesOracle  # Only with price=oracle (API 1.33.0): the candles are Hyperliquid oracle prices (price oracle), OHLC from our stored points (5-minute buckets: the last sample of the bucket; after 90 days the last value of each hour), every volume field null.
    spot: CandlesSpot  # Only with market=spot (API 1.33.0; every Hyperliquid USDC spot pair since 1.34.0, GET /candles/spot-pairs): the Hyperliquid spot pair the candles are traded on (price spot, volumeVenue hyperliquid; volumeUsd, takerBuyUsd and takerSellUsd are notional in the quote token USDC).


class _HeatmapFarRequired(TypedDict):
    beyondPct: float  # Fraction of the price beyond which the levels count (0.5 = ±50 %).
    longUsd: float  # Long levels below price × (1 − beyondPct) in the newest snapshot that records them (USD).
    shortUsd: float  # Short levels above price × (1 + beyondPct) in that snapshot (USD).
    at: str  # That snapshot.
    all: bool  # true with ?levels=all: the rows reach from the lowest to the highest stored level (equal rows, each stored bucket whole in one row).


class HeatmapFar(_HeatmapFarRequired, total=False):
    """API 1.74.0, with ?levels=all: the levels beyond ±50 % of the price. Absent when none are recorded for the window."""
    dayUntil: str  # The newest live column whose levels beyond ±50 % come from the daily snapshot of every position at or before it (columns stored before the levels beyond were recorded with each snapshot); absent when no column does.


class HeatmapClusters(TypedDict):
    """With ?clusters=N: the largest buckets above and below the mark of the newest column with a snapshot."""
    time: str  # Column the clusters are read from (the newest one with a snapshot).
    mark: Optional[float]  # Mark of that column.
    above: List[HeatmapCluster]  # Largest buckets at or above the mark, largest first (short liquidations).
    below: List[HeatmapCluster]  # Largest buckets below the mark, largest first (long liquidations).


class HeatmapVenueColumnsItem(TypedDict):
    venue: Literal["hyperliquid", "lighter", "lighter_rh", "dydx", "gmx"]  # Trading venue the row comes from.
    present: List[bool]  # Per column: the venue contributed a snapshot.


class _HeatmapRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    bucketSize: float  # Price step between rows (0 when there is no data).
    times: List[str]  # Column times, oldest → newest.
    prices: List[float]  # Lower edge of each price row, ascending.
    cells: List[List[float]]  # cells[timeIndex][priceIndex]: USD that would be liquidated in that bucket at that time (long + short). An empty list with ?cells=sides (the sum of longCells and shortCells).
    longCells: List[List[float]]  # Same shape, long positions (below the mark). An empty list with ?cells=total.
    shortCells: List[List[float]]  # Same shape, short positions (above the mark). An empty list with ?cells=total.
    mark: List[Optional[float]]  # Mark price per column (null when no snapshot exists for that slot).
    hasSnapshot: List[bool]  # Per column: true when a stored snapshot fills the slot. false = gap (nothing recorded): its cells are 0 only for the shape and are not data.
    maxUsd: float  # Largest cell value (USD).
    updatedAt: Optional[str]  # Newest snapshot.


class Heatmap(_HeatmapRequired, total=False):
    tf: Literal["1m", "5m", "15m", "1h", "4h", "12h", "1d"]  # Column interval (absent with the deprecated stepMinutes).
    stepMinutes: int  # Column width in minutes. Deprecated: use tf (the column interval; without tf, on the deprecated stepMinutes path, this is the width); still sent until v2.
    layer: Literal["fine", "wide"]  # fine = 0.1 % buckets within ±10 % (every minute, the coins in the 1-minute layer of the venue); wide = 0.5 % buckets within ±50 %. One layer per response.
    bucketPct: float  # Bucket width of the layer as a fraction of the mark (0.001 / 0.005). Deprecated: use bucketFraction (same value).
    rangePct: float  # Range of the layer around the mark as a fraction (0.1 / 0.5). Deprecated: use rangeFraction (same value).
    bucketFraction: float  # Bucket width of the layer as a fraction of the mark (0.001 = 0.1 %).
    rangeFraction: float  # Range of the layer around the mark as a fraction (0.5 = ±50 %).
    far: HeatmapFar  # API 1.74.0, with ?levels=all: the levels beyond ±50 % of the price. Absent when none are recorded for the window.
    clusters: Optional[HeatmapClusters]  # With ?clusters=N: the largest buckets above and below the mark of the newest column with a snapshot.
    snapshotAt: List[Optional[str]]  # Per column: exact time of the snapshot drawn (the first one inside the column; the newest one in a live column); null = gap.
    live: bool  # The last column is still running and shows the newest snapshot.
    freshUsdShare: List[Optional[float]]  # Per column: share (0–1) of the mapped USD whose wallet was re-read within the cadence before the snapshot (fine 1 min, wide 5 min); null = unknown.
    ageP50Sec: List[Optional[int]]  # Per column: USD-weighted median age of the mapped positions in seconds; null = unknown.
    venue: Literal["hyperliquid", "lighter", "lighter_rh", "dydx", "gmx", "all"]  # Venue layer of the answer (present with ?venue=lighter | lighter_rh | dydx | gmx | all; absent = Hyperliquid).
    venueColumns: List[HeatmapVenueColumnsItem]  # venue=all: per venue, the columns it contributed a snapshot to (a venue without one adds nothing to that column).
    columnSource: List[Optional[Literal["all_positions", "daily_fill", "reconstructed", "tracked"]]]  # With tf on Hyperliquid: per column, where its snapshot comes from. tracked = the live layer of the tracked wallets. tf=1d: all_positions = the daily history of every open Hyperliquid position (one snapshot shortly after 00:00 UTC), used for every day it covers; tracked only for days it does not cover yet (normally today). Intraday tf (1m to 12h): reconstructed (not returned since 1.22.0) = no live snapshot was stored in the column, so it shows the levels of all positions reconstructed from fills between two daily snapshots (snapshotAt = the 15-min reconstruction step at or before the column start; see reconBaseAt, reconSinceBaseSec, reconAssumedShare, reconQuality); daily_fill = no live snapshot and no reconstruction, so it shows the newest daily snapshot of all positions before the column end, at most 24 hours older than its start (snapshotAt = that snapshot). Neither has freshness figures; clusters use the newest tracked column. The sources differ in scale (all positions vs the tracked part); null = gap.
    dataSource: List[Optional[Literal["live", "reconstructed_fills", "daily_snapshot"]]]  # Per column, where its data comes from: live = a snapshot of the live collection (tracked wallets; also every column of venue=lighter / all and of the deprecated stepMinutes path); reconstructed_fills (not returned since 1.22.0) = reconstructed from fills between two daily snapshots of all positions; daily_snapshot = the daily snapshot of all positions (tf=1d history or an intraday daily fill); null = gap. ?columns=live keeps only the live columns.
    reconBaseAt: List[Optional[str]]  # Not returned since 1.22.0 (measured values only). Reconstructed columns only (null elsewhere; absent when the window has none): time of the real daily snapshot of all positions the reconstruction was replayed from (the nearer one). Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2.
    reconSinceBaseSec: List[Optional[int]]  # Not returned since 1.22.0 (measured values only). Reconstructed columns only: seconds from reconBaseAt to the reconstruction step; negative = before that snapshot (replayed back in time from the next day's snapshot). |value| is at most about 12 hours. Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2.
    reconAssumedShare: List[Optional[float]]  # Not returned since 1.22.0 (measured values only). Reconstructed columns only: share (0–1) of the mapped USD whose margin type or entry price had to be assumed (a position the fills opened without a known setting). Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2.
    reconQuality: List[Optional[Literal["pass", "warn", "fail", "unvalidated"]]]  # Not returned since 1.22.0 (measured values only). Reconstructed columns only: how the reconstruction of this coin and day scored when replayed all the way to the other daily snapshot (worst case, 24 hours): pass = long and short USD within 10 %, bucket error at most 0.25, correlation at least 0.9 and closer than carrying the snapshot forward; warn = within 30 % and correlation at least 0.8; fail = worse (deposits, withdrawals and transfers between accounts are not in the fills); unvalidated = not checked yet. Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2.


class OiBandByVenueBinance(TypedDict):
    """The part of binance in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueBybit(TypedDict):
    """The part of bybit in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueHyperliquid(TypedDict):
    """The part of hyperliquid in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueLighter(TypedDict):
    """The part of lighter in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueGate(TypedDict):
    """The part of gate in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueHtx(TypedDict):
    """The part of htx in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueKucoin(TypedDict):
    """The part of kucoin in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueBitget(TypedDict):
    """The part of bitget in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenueAster(TypedDict):
    """The part of aster in this band."""
    addedUsd: float  # Added (USD).
    removedUsd: float  # Removed (USD).
    steps: int  # Steps with a change.


class OiBandByVenue(TypedDict, total=False):
    """Per venue (only venues that are not withheld)."""
    binance: OiBandByVenueBinance  # The part of binance in this band.
    bybit: OiBandByVenueBybit  # The part of bybit in this band.
    hyperliquid: OiBandByVenueHyperliquid  # The part of hyperliquid in this band.
    lighter: OiBandByVenueLighter  # The part of lighter in this band.
    gate: OiBandByVenueGate  # The part of gate in this band.
    htx: OiBandByVenueHtx  # The part of htx in this band.
    kucoin: OiBandByVenueKucoin  # The part of kucoin in this band.
    bitget: OiBandByVenueBitget  # The part of bitget in this band.
    aster: OiBandByVenueAster  # The part of aster in this band.


class _OiBandRequired(TypedDict):
    priceLo: float  # Lower edge of the band (USD, inclusive).
    priceHi: float  # Upper edge of the band (USD, exclusive).
    addedUsd: Optional[float]  # Open interest added while the price was in this band, as each exchange counts it (Bybit long plus short): the sum of the positive 5-minute changes, in contracts valued at the step price; null = withheld (USD).
    removedUsd: Optional[float]  # Open interest removed while the price was in this band (sum of the negative changes, as a positive number); null = withheld (USD).
    netUsd: Optional[float]  # addedUsd minus removedUsd; null = withheld (USD).
    steps: int  # 5-minute steps with a change whose price was in this band.
    venues: List[Literal["binance", "bybit", "hyperliquid", "lighter", "gate", "htx", "kucoin", "bitget", "aster"]]  # Venues with a change in this band.


class OiBand(_OiBandRequired, total=False):
    byVenue: OiBandByVenue  # Per venue (only venues that are not withheld).
    withheld: bool  # true: amounts left out: the sum over the exchanges of this band would be one withheld exchange's own figure.


class HeatmapOpenInterestTotals(TypedDict):
    """Sums over the rows of this object."""
    addedUsd: float  # Open interest added over the published bands (USD).
    removedUsd: float  # Open interest removed over the published bands (USD).
    netUsd: float  # addedUsd minus removedUsd (USD).
    withheldBands: int  # Bands without amounts (a single withheld exchange would be readable from them).


HeatmapOpenInterest = TypedDict("HeatmapOpenInterest", {"coin": str, "venue": Literal["all", "binance", "bybit", "hyperliquid", "lighter", "gate", "htx", "kucoin", "bitget", "aster"], "venues": List[Literal["binance", "bybit", "hyperliquid", "lighter", "gate", "htx", "kucoin", "bitget", "aster"]], "from": str, "to": str, "hours": int, "mark": Optional[float], "bandSize": float, "bandFraction": float, "stepMinutes": int, "steps": int, "spanningSteps": int, "firstStep": Optional[str], "lastStep": Optional[str], "fullResolutionDays": int, "totals": HeatmapOpenInterestTotals, "bands": List[OiBand]}, total=False)


class _WalletBandRequired(TypedDict):
    priceLo: float  # Lower edge of the band (USD, inclusive).
    priceHi: float  # Upper edge of the band (USD, exclusive).
    distance: Optional[float]  # Signed distance from the mark to priceLo, fraction (−0.03 = 3 % below).
    positions: int  # Tracked positions with their liquidation price in the band now (all of them).
    longUsd: float  # Notional of those long positions (USD).
    shortUsd: float  # Notional of those short positions (USD).
    updatedAt: Optional[str]  # Newest poll among those positions.
    wallets: List[ZoneWallet]  # The largest of them, largest first (limit).


class WalletBand(_WalletBandRequired, total=False):
    longLevelUsd: float  # clusters only: long liquidations of this level in the current liquidation map (USD).
    shortLevelUsd: float  # clusters only: short liquidations of this level in the current liquidation map (USD).


class ZoneWallet(TypedDict):
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Wallet label (leaderboard display name).
    side: Side
    positionUsd: float  # Notional (USD).
    size: float  # Size in coins.
    entryPx: Optional[float]  # Entry price.
    leverage: Optional[float]  # Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral.
    leverageType: Optional[str]  # cross | isolated
    liqPx: Optional[float]  # Liquidation price.
    liqDistance: Optional[float]  # Signed distance from the mark to the liquidation price, fraction (−0.12 = 12 % below the mark).
    accountValue: Optional[float]  # Account value (USD).
    updatedAt: str  # When the wallet was last read.
    url: str  # The wallet page on the website.


class HeatmapWallets(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark now.
    bucketSize: Optional[float]  # Row width of the current liquidation map (USD).
    mapUpdatedAt: Optional[str]  # Time of the current liquidation map.
    bands: List[WalletBand]  # One band (lo / hi or price), or the clusters largest levels above the mark, then below it.


class StressWallet(TypedDict):
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Display label of the wallet (a label with a cited source, else its self-chosen leaderboard name), or null.
    side: str  # long or short.
    positionUsd: float  # Position notional at the mark of the last read (USD).
    liqPx: Optional[float]  # Liquidation price Hyperliquid reported at the last read.
    leverage: Optional[float]  # Leverage set for the market as Hyperliquid reports it (the cap of the margin, see leverageType), not notional ÷ account value.
    leverageType: Optional[str]  # cross | isolated
    updatedAt: str  # When the wallet was last read.
    url: str  # The wallet page on the website.


class StressSlice(TypedDict):
    usd: float  # Notional of the tracked positions whose liquidation price lies in the range (USD).
    positions: int  # Those positions.
    wallets: int  # Their wallets (one position per wallet and coin, so the same count on Hyperliquid).
    share: Optional[float]  # usd / tracked notional of the coin, both sides (fraction).
    depthUsd: Optional[float]  # Resting orders of the stored Hyperliquid order book in the same range (USD): bids for a fall, asks for a rise. null without a stored book or outside the plan (depthIncluded).
    depthComplete: Optional[bool]  # false = the stored book does not reach the end of the range, depthUsd counts what it shows.
    largest: List[StressWallet]  # The largest of those positions, largest first (one per band without a plan with the list).


class StressBand(TypedDict):
    move: float  # Signed move from the mark, fraction (-0.05 = a 5 % fall).
    price: float  # mark × (1 + move).
    side: str  # The side a move this way liquidates: long for a fall, short for a rise.
    band: StressSlice  # From the previous move of the same direction (or the mark) to this one.
    cumulative: StressSlice  # From the mark to this move.


class StressHitRate(TypedDict):
    move: float  # The fixed move whose band this is (signed fraction).
    side: str  # long or short.
    range: str  # Distance range of the band from the price, in percent ("2–5%").
    horizonHours: int  # Horizon of the measurement (24).
    n: int  # Scored past clusters of this coin and side in the range.
    reached: int  # Of those, reached by the price within the horizon.
    rate: float  # reached / n (fraction). A past measurement, not a forecast.
    small: bool  # n below 30.


class StressMinimum(TypedDict):
    """The shared lower bound below which state is few."""
    mappedUsd: float  # Least notional with a reachable liquidation price (USD).
    positions: int  # Least positions with a reachable liquidation price.


class StressTracked(TypedDict):
    """Every current tracked position of the coin, with or without a liquidation price."""
    positions: int  # Current tracked positions of the coin.
    wallets: int  # Their wallets.
    usd: float  # Their notional, both sides (USD).
    longUsd: float  # Long notional (USD).
    shortUsd: float  # Short notional (USD).
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Hyperliquid open interest of the coin (USD, long plus short).
    coverage: Optional[float]  # usd / openInterestUsd, at most 1 (fraction).


class StressMapped(TypedDict):
    """Positions with a liquidation price on the side the price can reach it from (not already past it)."""
    positions: int  # Positions with a liquidation price the price can reach from the mark.
    usd: float  # Their notional (USD).


class StressCustom(TypedDict):
    """The custom move (move parameter), else null."""
    move: float  # The custom move as read (signed fraction on the 0.5 % grid).
    price: float  # mark × (1 + move).
    side: str  # long or short.
    usd: float  # Cumulative notional from the mark to the move (USD).
    positions: int  # Those positions.
    depthUsd: Optional[float]  # Resting orders in the same range (USD).
    depthComplete: Optional[bool]  # false = the stored book does not reach the end of the range.
    largest: List[StressWallet]  # The largest of those positions.


class StressExcludedCrossed(TypedDict):
    """Already past their liquidation price at this mark."""
    positions: int  # Number of positions.
    usd: float  # Notional (USD).


class StressExcludedNoLiqPx(TypedDict):
    """No liquidation price reported (the margin covers the position)."""
    positions: int  # Number of positions.
    usd: float  # Notional (USD).


class StressExcludedBeyond(TypedDict):
    """Liquidation price more than 20 % from the mark."""
    positions: int  # Number of positions.
    usd: float  # Notional (USD).


class StressExcluded(TypedDict):
    """Tracked positions no move within ±20 % reaches."""
    crossed: StressExcludedCrossed  # Already past their liquidation price at this mark.
    noLiqPx: StressExcludedNoLiqPx  # No liquidation price reported (the margin covers the position).
    beyond: StressExcludedBeyond  # Liquidation price more than 20 % from the mark.


class StressBook(TypedDict):
    """The Hyperliquid order book the depth comes from, null without one or outside the plan."""
    venue: str  # hyperliquid
    at: Optional[str]  # Time of the stored book.
    lo: float  # Lowest price the stored book covers.
    hi: float  # Highest price the stored book covers.


class StressPlan(TypedDict):
    """What the plan of this caller includes."""
    largestPerBand: int  # Positions listed per band for this caller.
    customMove: bool  # A custom move is part of the plan.


class Stress(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark now.
    markAt: Optional[str]  # Time of the mark.
    asOf: Optional[str]  # Newest read among the counted positions.
    state: Literal["ok", "few", "none", "no_mark"]  # ok; few = below the shared lower bound of a meaningful map (minimum); none = no tracked position within reach; no_mark = no Hyperliquid mark.
    minimum: StressMinimum  # The shared lower bound below which state is few.
    tracked: StressTracked  # Every current tracked position of the coin, with or without a liquidation price.
    mapped: StressMapped  # Positions with a liquidation price on the side the price can reach it from (not already past it).
    bands: List[StressBand]  # Moves of 1, 2, 5, 10 and 20 % each way, ascending by move.
    custom: Optional[StressCustom]  # The custom move (move parameter), else null.
    excluded: StressExcluded  # Tracked positions no move within ±20 % reaches.
    book: Optional[StressBook]  # The Hyperliquid order book the depth comes from, null without one or outside the plan.
    depthIncluded: bool  # The plan includes the book depth per band (Pro, Desk and Business; free key and keyless: not included). The same on every coin.
    hitRates: List[StressHitRate]  # Past measurement per band up to 10 %, only from 10 scored observations of this coin.
    hitSince: Optional[str]  # First stored cluster observation of the coin.
    plan: StressPlan  # What the plan of this caller includes.
    method: str  # How the numbers are computed.


class ConcentrationSide(TypedDict):
    usd: float  # Tracked notional of the side (USD).
    wallets: int  # Wallets with a position on the side.
    top1: Optional[float]  # Share of the side held by its largest wallet (fraction).
    top5: Optional[float]  # Share held by its 5 largest wallets (fraction).
    top10: Optional[float]  # Share held by its 10 largest wallets (fraction).


class ConcentrationChangeLong(TypedDict):
    """Change of the long shares (fraction, now minus 24 h ago)."""
    top1: Optional[float]  # Change of the share of the largest wallet (fraction).
    top5: Optional[float]  # Change of the share of the 5 largest wallets (fraction).
    top10: Optional[float]  # Change of the share of the 10 largest wallets (fraction).


class ConcentrationChangeShort(TypedDict):
    """Change of the short shares (fraction, now minus 24 h ago)."""
    top1: Optional[float]  # Change of the share of the largest wallet (fraction).
    top5: Optional[float]  # Change of the share of the 5 largest wallets (fraction).
    top10: Optional[float]  # Change of the share of the 10 largest wallets (fraction).


class ConcentrationChange(TypedDict):
    long: ConcentrationChangeLong  # Change of the long shares (fraction, now minus 24 h ago).
    short: ConcentrationChangeShort  # Change of the short shares (fraction, now minus 24 h ago).
    wallets: int  # Wallets the comparison covers (tracked for at least 24 hours).
    changes: int  # Recorded position changes read for the window.


class ConcentrationLargest(TypedDict):
    """The largest single position of either side."""
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Display label of the wallet (a label with a cited source, else its self-chosen leaderboard name), or null.
    side: str  # long or short.
    positionUsd: float  # Notional (USD).
    share: Optional[float]  # positionUsd / trackedUsd (fraction).
    url: str  # The wallet page on the website.


class Concentration(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark now.
    asOf: Optional[str]  # Newest read among the counted positions.
    state: Literal["ok", "few", "none"]  # ok; few = fewer than 5 wallets on a side or less than $250K tracked; none = no tracked position.
    long: ConcentrationSide  # The long side.
    short: ConcentrationSide  # The short side.
    trackedUsd: float  # Tracked notional of both sides (USD).
    largest: Optional[ConcentrationLargest]  # The largest single position of either side.
    change24h: Optional[ConcentrationChange]  # The shares now minus 24 hours ago over the wallets tracked for at least 24 hours; null when the changes of the window cannot be read in full, and for state few.
    method: str  # How the numbers are computed.


class VaultRow(TypedDict):
    rank: int  # Rank in this list.
    address: str  # Vault address.
    name: Optional[str]  # Vault name as set by its leader.
    leader: Optional[str]  # Address of the vault leader.
    tvl: Optional[float]  # Total value locked (USD).
    apr: Optional[float]  # Annual percentage rate as reported (fraction, 0.12 = 12 %).
    pnlDay: Optional[float]  # PnL of the last day (USD), as reported by the venue: mark-to-market, including unrealized PnL of open positions. Read with the vault list about once a day (meta.updatedAt is the read time).
    pnlWeek: Optional[float]  # PnL of the last week (USD), as pnlDay.
    pnlMonth: Optional[float]  # PnL of the month window of the venue (USD), as pnlDay: realized and unrealized together.
    pnlAll: Optional[float]  # PnL since creation (USD), as pnlDay.
    ageDays: Optional[int]  # Days since creation.
    createdAt: Optional[str]  # Creation time of the vault.
    followers: Optional[int]  # Followers listed (read for the largest open vaults).
    followersCapped: bool  # The listed followers reached the list maximum: at least this many.
    leaderCommission: Optional[float]  # Leader commission (fraction).
    isClosed: bool  # The vault is closed.
    allowDeposits: Optional[bool]  # The vault takes deposits (null = not read).
    relationship: Optional[str]  # normal, parent or child (child vaults are left out).


class Vaults(TypedDict):
    board: str  # top (Free: the 25 largest by TVL) or full.
    sort: str  # Sort column.
    total: int  # Vaults matching the filters.
    historySince: Optional[str]  # First day of our daily vault history (YYYY-MM-DD).
    detailsCovered: int  # Vaults with followers and commission read.
    vaults: List[VaultRow]  # One row per vault, in the chosen order.


class BuybackWindow(TypedDict):
    hype: float  # HYPE bought.
    usd: float  # USD spent.
    avgPx: Optional[float]  # Average price (USD per HYPE).
    fills: int  # Fills.
    complete: bool  # Our collection covers the whole window.


HyperliquidProtocolGapsItem = TypedDict("HyperliquidProtocolGapsItem", {"from": str, "to": str}, total=False)


class HyperliquidProtocolWindows(TypedDict):
    """Last 24 hours, 7 days, 30 days and since the start of our collection."""
    h24: BuybackWindow  # Last 24 hours.
    d7: BuybackWindow  # Last 7 days.
    d30: BuybackWindow  # Last 30 days.
    all: BuybackWindow  # Since the start of our collection.


class HyperliquidProtocolDailyItem(TypedDict):
    day: str  # UTC day.
    hype: float  # HYPE bought that day.
    usd: float  # USD spent that day.
    avgPx: Optional[float]  # Average price (USD per HYPE).
    fills: int  # Fills that day.
    complete: bool  # Our collection covers the whole day.
    today: bool  # Today, still running.


class HyperliquidProtocolRecentItem(TypedDict):
    ts: str  # Fill time.
    px: float  # Price (USD per HYPE).
    sz: float  # HYPE bought.
    usd: float  # USD spent.
    hash: Optional[str]  # Transaction hash.


class HyperliquidProtocolHoldings(TypedDict):
    """Holdings of the Assistance Fund."""
    hype: Optional[float]  # HYPE held.
    entryNtl: Optional[float]  # USD paid for the HYPE held.
    avgEntry: Optional[float]  # Average entry price (USD per HYPE).
    usdc: Optional[float]  # USDC held.
    at: str  # When read.


class HyperliquidProtocolSupply(TypedDict):
    """HYPE supply."""
    total: Optional[float]  # Total HYPE supply.
    circulating: Optional[float]  # Circulating HYPE supply.
    at: str  # When read.


class HyperliquidProtocolHlp(TypedDict):
    """HLP, the protocol vault."""
    ts: str  # When read.
    name: str  # Vault name.
    address: str  # Vault address.
    apr: Optional[float]  # APR as reported (fraction).
    tvl: Optional[float]  # Account value (USD).
    pnlAll: Optional[float]  # PnL since creation (USD).
    pnlMonth: Optional[float]  # PnL of the last month (USD).
    pnlWeek: Optional[float]  # PnL of the last week (USD).
    pnlDay: Optional[float]  # PnL of the last day (USD).
    accountValue: List[List[float]]  # [ms, USD] points (all time, at most 400).
    pnl: List[List[float]]  # [ms, USD] points (all time, at most 400).


class HyperliquidProtocol(TypedDict):
    since: Optional[str]  # Start of our collection of the Assistance Fund fills.
    gaps: List[HyperliquidProtocolGapsItem]  # Recorded gaps of the collection.
    windows: HyperliquidProtocolWindows  # Last 24 hours, 7 days, 30 days and since the start of our collection.
    daily: List[HyperliquidProtocolDailyItem]  # Buybacks per UTC day, newest first.
    recent: List[HyperliquidProtocolRecentItem]  # Newest buyback fills.
    holdings: Optional[HyperliquidProtocolHoldings]  # Holdings of the Assistance Fund.
    supply: Optional[HyperliquidProtocolSupply]  # HYPE supply.
    hypeMark: Optional[float]  # HYPE mark on Hyperliquid.
    hlp: Optional[HyperliquidProtocolHlp]  # HLP, the protocol vault.
    updatedAt: Optional[str]  # Newest stored value.


class CorrStat(TypedDict):
    corr: Optional[float]  # Correlation of daily returns, -1 to 1.
    beta: Optional[float]  # Beta to BTC.
    days: int  # Daily returns both coins have in the window.


class _CorrelationCoinsItemRequired(TypedDict):
    coin: str  # Coin.


class CorrelationCoinsItem(_CorrelationCoinsItemRequired, total=False):
    d30: CorrStat  # Correlation and beta to BTC over the last 30 days.
    d90: CorrStat  # Over the last 90 days (every plan).
    d365: CorrStat  # Over the last 365 days (Pro and up).


class Correlation(TypedDict):
    base: str  # The reference coin (BTC).
    windowsDays: List[int]  # Windows of your plan: 30 (every plan), 90 (every plan), 365 (Pro and up).
    coins: List[CorrelationCoinsItem]  # One row per coin; a window outside your plan is left out.


class ClusterObservation(TypedDict):
    id: int  # Observation id (the id column of the dataset files cluster_observations and cluster_hits).
    observedAt: str  # When the cluster was recorded.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: str  # long or short: the side whose positions the cluster would liquidate.
    bucketPx: float  # Lower edge of the price bucket.
    bucketTop: float  # Upper edge of the price bucket.
    usd: float  # Position notional that would be liquidated in the bucket (USD).
    positions: int  # Tracked positions in the bucket.
    mark: float  # Hyperliquid mark at the observation.
    distancePct: float  # Distance from the mark to the near edge of the bucket, in percent.
    rank: int  # Rank among the clusters of its side at the observation (1 = largest).
    horizonHours: int  # Horizon the outcome is given for.
    outcome: str  # reached | not_reached | open (observed less than the horizon ago).
    reachedAt: Optional[str]  # First touch by the sampled Hyperliquid mark within the horizon.
    minutesToReach: Optional[int]  # Minutes from the observation to the touch.


class ScoreboardRules(TypedDict):
    """The fixed rules behind the numbers."""
    minUsd: float  # Smallest recorded cluster (USD).
    topN: int  # Clusters recorded per coin and side at most (the largest buckets).
    rangePct: float  # Clusters within this many percent of the mark are recorded.
    repeatHours: int  # The same bucket is recorded at most once per this many hours.
    horizons: List[int]  # Horizons in hours.
    minSample: int  # Below this many scored clusters no rate is given.
    smallSample: int  # Below this many scored clusters a rate is flagged small.
    distanceBands: List[str]  # Distance bands of the comparison (percent from the mark to the near edge).


class ScoreboardCoinsItemHorizonsItem(TypedDict):
    horizonHours: int  # Horizon in hours.
    clusters: int  # Scored clusters (observed at least the horizon ago).
    reached: int  # Of those, touched by the price within the horizon.
    hitRate: Optional[float]  # reached / clusters (fraction).
    medianMinutesToReach: Optional[float]  # Median minutes to the touch over the reached ones.
    medianDistancePct: Optional[float]  # Median distance from the mark in percent.


class ScoreboardCoinsItem(TypedDict):
    coin: str  # Coin, or ALL for every coin.
    since: Optional[str]  # First observation.
    horizons: List[ScoreboardCoinsItemHorizonsItem]  # One entry per horizon (4, 24, 72 hours).


class ScoreboardCurrentClustersItemHorizonsItem(TypedDict):
    horizonHours: int  # Horizon in hours.
    n: int  # Scored past clusters like it.
    reached: int  # Of those, reached within the horizon.
    rate: Optional[float]  # reached / n (fraction); null below minSample.
    ci: Optional[List[float]]  # 95 % Wilson interval [low, high] (fractions).
    small: bool  # n is at least minSample but below smallSample.


class ScoreboardCurrentClustersItem(TypedDict):
    side: Side
    bucketPx: float  # Lower edge of the bucket (USD).
    bucketTop: float  # Upper edge of the bucket (USD).
    usd: float  # Liquidations in the bucket (USD).
    positions: int  # Tracked positions in the bucket.
    distancePct: float  # Percent from the mark to the near edge of the bucket.
    rank: int  # 1 = the largest of its coin now.
    distanceBand: str  # Distance band of the comparison.
    scope: Literal["coin", "all_coins"]  # coin = past clusters of this coin; all_coins = this coin had fewer than minSample scored at 24 hours, so every coin (same side and band).
    horizons: List[ScoreboardCurrentClustersItemHorizonsItem]  # How often past clusters like it were reached, per horizon.


class ScoreboardCurrent(TypedDict):
    """With coin: the big clusters of its liquidation map now and how often similar past ones were reached; null without coin."""
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark now.
    mapUpdatedAt: Optional[str]  # Time of the current liquidation map.
    clusters: List[ScoreboardCurrentClustersItem]  # The big clusters of the liquidation map now (same rule as the recorded ones).


class Scoreboard(TypedDict):
    method: str  # How clusters are recorded and scored.
    rules: ScoreboardRules  # The fixed rules behind the numbers.
    coins: List[ScoreboardCoinsItem]  # Per coin, most scored clusters first (ALL first without coin).
    current: Optional[ScoreboardCurrent]  # With coin: the big clusters of its liquidation map now and how often similar past ones were reached; null without coin.


class HeatmapCluster(TypedDict):
    price: float  # Lower edge of the price bucket.
    usd: float  # Long + short that would be liquidated in the bucket (USD).
    longUsd: float  # Long positions (USD).
    shortUsd: float  # Short positions (USD).
    distance: Optional[float]  # Signed distance from the mark, fraction (−0.03 = 3 % below).


class _LiquidationSummaryByVenueItemRequired(TypedDict):
    venue: str  # Trading venue the row comes from.
    longUsd: float  # Long (USD).
    shortUsd: float  # Short (USD).
    count: int  # Number of items (liquidations, positions …) in the group.


class LiquidationSummaryByVenueItem(_LiquidationSummaryByVenueItemRequired, total=False):
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.


class LiquidationSummaryByCoinItem(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    longUsd: float  # Long (USD).
    shortUsd: float  # Short (USD).
    count: int  # Number of items (liquidations, positions …) in the group.


class LiquidationSummarySeriesItemPartial(TypedDict):
    """Only on an hour that is not covered by every venue (longUsd and shortUsd are null) but by some: the sums of exactly those venues. Absent when no venue covered the hour and on a fully covered hour."""
    venues: List[str]  # The venues that covered the hour.
    longUsd: float  # Long, these venues only (USD).
    shortUsd: float  # Short, these venues only (USD).


class _LiquidationSummarySeriesItemRequired(TypedDict):
    t: str  # Start of the UTC hour.
    longUsd: Optional[float]  # Long; null = hour not covered (USD).
    shortUsd: Optional[float]  # Short; null = hour not covered (USD).


class LiquidationSummarySeriesItem(_LiquidationSummarySeriesItemRequired, total=False):
    partial: LiquidationSummarySeriesItemPartial  # Only on an hour that is not covered by every venue (longUsd and shortUsd are null) but by some: the sums of exactly those venues. Absent when no venue covered the hour and on a fully covered hour.


class _LiquidationSummaryRequired(TypedDict):
    hours: float  # Window in hours.
    totalUsd: float  # Total (USD).
    longUsd: float  # Long positions liquidated (USD).
    shortUsd: float  # Short positions liquidated (USD).
    count: int  # Number of items (liquidations, positions …) in the group.
    byVenue: List[LiquidationSummaryByVenueItem]  # One row per venue. An exchange that is withheld (meta.restricted) has no row; its liquidations are then inside the totals over venues only.
    byCoin: List[LiquidationSummaryByCoinItem]  # The 50 coins with the most USD.
    largest: Optional[Liquidation]  # Largest single liquidation in the window (of a venue the API serves), null when there is none.
    series: List[LiquidationSummarySeriesItem]  # Hourly series, oldest → newest. null = the hour is not covered (before coveredSince, a CEX stream was silent for more than 30 min inside it, or nothing was recorded in it); 0 = covered, nothing liquidated.
    coveredSince: Optional[str]  # From when every venue stream was collected (totals before that are incomplete).
    updatedAt: Optional[str]  # Newest stored liquidation in the window.


class LiquidationSummary(_LiquidationSummaryRequired, total=False):
    hourlySumsBefore: Optional[str]  # Liquidations before this time are kept as hourly sums only (single events 120 days, then hourly sums): they count in totals, per venue / coin and the series. Of those hours every Hyperliquid liquidation (no time limit) and the exchange liquidations of $10,000 or more (3 years) are kept as single events: largest is the largest single event after this time or, when bigger, the largest kept single event before it. null = no compacted hours in the window.
    offlineMinutes: int  # Minutes of the window in which no data was collected, so those liquidations are missing from every total. Absent when 0.


class _LiquidationsByPriceVenuesItemRequired(TypedDict):
    venue: str  # Trading venue the row comes from.
    usd: float  # Liquidated (USD).
    count: int  # Number of items (liquidations, positions …) in the group.


class LiquidationsByPriceVenuesItem(_LiquidationsByPriceVenuesItemRequired, total=False):
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.


class LiquidationsByPriceTotals(TypedDict):
    """Every print of the window (of the venue filter), the ones outside the rows included."""
    longUsd: float  # Liquidated longs (USD).
    shortUsd: float  # Liquidated shorts (USD).
    unknownUsd: float  # Prints without a side (USD).
    count: int  # Prints in the window.
    outsideUsd: float  # Prints at the thin ends of the price range (0.5 % of the USD at each end): counted in the totals, not drawn as rows (USD).
    outsideCount: int  # Prints at the thin ends of the price range.


class LiquidationsByPriceHalfBand(TypedDict):
    """The narrowest run of rows that holds at least half of the USD of the window (the prints outside the rows included); null without prints."""
    low: float  # Lower edge of the band.
    high: float  # Upper edge of the band (exclusive).
    share: float  # Share of the USD of the window inside the band, fraction (at least 0.5).
    longUsd: float  # Liquidated longs in the band (USD).
    shortUsd: float  # Liquidated shorts in the band (USD).


class LiquidationsByPriceRowsItem(TypedDict):
    priceLow: float  # Lower edge of the price step (inclusive).
    priceHigh: float  # Upper edge of the price step (exclusive).
    longUsd: float  # Liquidated longs (USD).
    shortUsd: float  # Liquidated shorts (USD).
    unknownUsd: float  # Prints without a side (USD).
    longCount: int  # Prints of liquidated longs.
    shortCount: int  # Prints of liquidated shorts.


LiquidationsByPrice = TypedDict("LiquidationsByPrice", {"coin": str, "hours": int, "from": str, "to": str, "priceNow": Optional[float], "step": Optional[float], "venue": str, "venues": List[LiquidationsByPriceVenuesItem], "totals": LiquidationsByPriceTotals, "halfBand": Optional[LiquidationsByPriceHalfBand], "rows": List[LiquidationsByPriceRowsItem]}, total=False)


class LongShortRowHl(TypedDict):
    """Hyperliquid from the tracked positions; null when no tracked position exists."""
    longUsd: float  # Tracked long notional (USD).
    shortUsd: float  # Tracked short notional (USD).
    longAccounts: int  # Tracked wallets with a long position.
    shortAccounts: int  # Tracked wallets with a short position.
    ratio: Optional[float]  # longUsd / shortUsd.


class LongShortRowBinance(TypedDict):
    """Binance long/short account ratios (only while Binance is switched on and we may pass it on through the API)."""
    accountRatio: Optional[float]  # Long / short accounts.
    topAccountRatio: Optional[float]  # Top traders, accounts.
    topPositionRatio: Optional[float]  # Top traders, positions.


class LongShortRowBybit(TypedDict):
    """Bybit long/short account ratio (only while Bybit is switched on and we may pass it on through the API)."""
    accountRatio: Optional[float]  # Long / short accounts.


class LongShortRowGate(TypedDict):
    """Gate long/short ratios (5-minute statistics of the exchange). API 1.59.0."""
    accountRatio: Optional[float]  # Long / short accounts.
    topAccountRatio: Optional[float]  # Top traders, accounts.
    topPositionRatio: Optional[float]  # Top traders, positions.


class LongShortRowHtx(TypedDict):
    """HTX long/short ratios of the top traders; HTX publishes no ratio of all accounts. API 1.59.0."""
    topAccountRatio: Optional[float]  # Top traders, accounts (buy / sell).
    topPositionRatio: Optional[float]  # Top traders, positions (buy / sell).


class _LongShortRowRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    hl: Optional[LongShortRowHl]  # Hyperliquid from the tracked positions; null when no tracked position exists.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class LongShortRow(_LongShortRowRequired, total=False):
    t: str  # History only (a request with from, to or interval): start of the bucket.
    differentAssets: Dict[str, str]  # Exchange id to what it lists. Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.
    binance: Optional[LongShortRowBinance]  # Binance long/short account ratios (only while Binance is switched on and we may pass it on through the API).
    bybit: Optional[LongShortRowBybit]  # Bybit long/short account ratio (only while Bybit is switched on and we may pass it on through the API).
    gate: Optional[LongShortRowGate]  # Gate long/short ratios (5-minute statistics of the exchange). API 1.59.0.
    htx: Optional[LongShortRowHtx]  # HTX long/short ratios of the top traders; HTX publishes no ratio of all accounts. API 1.59.0.
    changes: Dict[str, LongShortChange]  # API 1.93.0, board only (no time window): per measure with a value now, keyed like the series of GET /long-short/{coin}/history (hyperliquid = USD ratio of the tracked positions, hyperliquid_accounts, binance, binance_top_account, binance_top_position, bybit, ...), the ratio 4 h, 24 h, 7 d and 30 d ago (API 1.95.0: 30 d on every plan, 90 d and 1 y from Pro on, by the plan's history) and the change since.


class _LongShortChangeRequired(TypedDict):
    ago4h: Optional[float]  # Ratio about 4 hours ago: the stored value closest to that moment, accepted within half the step of the stored values there, at least an hour and at most 12 hours (an hour where values are stored hourly or finer, the day's value where only daily values are stored; API 1.96.0); null where the history does not reach.
    change4h: Optional[float]  # Ratio now / ago4h - 1.
    ago24h: Optional[float]  # Ratio about 24 hours ago (same rule).
    change24h: Optional[float]  # Ratio now / ago24h - 1.
    ago7d: Optional[float]  # Ratio about 7 days ago (same rule).
    change7d: Optional[float]  # Ratio now / ago7d - 1.
    ago30d: Optional[float]  # Ratio about 30 days ago (same rule). API 1.95.0, every plan.
    change30d: Optional[float]  # Ratio now / ago30d - 1. API 1.95.0.


class LongShortChange(_LongShortChangeRequired, total=False):
    ago90d: Optional[float]  # Ratio about 90 days ago (same rule). API 1.95.0, only with at least 90 days of history (a free key and up since API 1.98.0; Pro and up before); absent otherwise.
    change90d: Optional[float]  # Ratio now / ago90d - 1. API 1.95.0, same keys.
    ago1y: Optional[float]  # Ratio about 1 year ago (same rule). API 1.95.0, only on plans with a year of history (Pro and up); absent otherwise.
    change1y: Optional[float]  # Ratio now / ago1y - 1. API 1.95.0, same plans.


class WhaleRowTop(TypedDict):
    """Largest position."""
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Side
    usd: float  # Notional (USD).
    leverage: Optional[float]  # Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral.
    liqPx: Optional[float]  # Liquidation price of the position: as the venue reports it (Hyperliquid, Lighter), or computed by us from the position's margin and the venue's rules where the venue reports none (dYdX, GMX).
    liqDistance: Optional[float]  # Signed fraction.


class _WhaleRowRequired(TypedDict):
    address: str  # Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2).
    label: Optional[str]  # Label, else the self-chosen leaderboard name.
    labelSource: Optional[str]  # Evidence link of a label, "curated-label" (a label without a link) or "hyperliquid-leaderboard" (self-chosen name, unverified).
    accountValue: Optional[float]  # Account value (USD).
    pnlMonth: Optional[float]  # 30-day PnL (USD).
    pnlAllTime: Optional[float]  # All-time PnL (USD).
    positionsUsd: float  # Open notional (USD).
    positionCount: int  # Number of open positions.
    top: Optional[WhaleRowTop]  # Largest position.
    liquidations: Optional[int]  # Fill-confirmed liquidations in the stored history (null for Lighter accounts: liquidations are not attributed per account).
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class WhaleRow(_WhaleRowRequired, total=False):
    venue: Literal["hyperliquid", "lighter", "lighter_rh", "dydx", "gmx"]  # Venue of the position (present for the rows of the other venues; absent = Hyperliquid).
    l1Address: Optional[str]  # Lighter: the account’s Ethereum address.
    wallet: str  # Venues other than Hyperliquid (API 1.62.0): the wallet the account belongs to (dYdX owner, GMX address, Lighter index).
    walletUrl: str  # Venues other than Hyperliquid: the wallet page on Blockmetric.


class StopCoverage(TypedDict):
    """Which wallets the stop map covers (the largest tracked wallets in the rotation, main dex only)."""
    walletsFresh: int  # Wallets whose open orders were read within the freshness limit (default 3 h).
    walletsWithOrders: int  # Of those, wallets with at least one order (on this coin, when a coin is given).
    oldestFetch: Optional[str]  # Oldest open-orders read among the covered wallets.
    newestFetch: Optional[str]  # Newest open-orders read among the covered wallets.


class StopBucket(TypedDict):
    px: float  # Lower edge of the price bucket.
    top: float  # Upper edge.
    stopSellUsd: float  # Sell stop orders (trigger when the price falls to them) (USD).
    stopBuyUsd: float  # Buy stop orders (trigger when the price rises to them) (USD).
    tpSellUsd: float  # Sell take-profit orders (USD).
    tpBuyUsd: float  # Buy take-profit orders (USD).
    orders: int  # Number of orders.
    wallets: int  # Number of distinct wallets.


class StopMapTotals(TypedDict):
    """Sums over the rows of this object."""
    stopSellUsd: float  # Sell stops (USD).
    stopBuyUsd: float  # Buy stops (USD).
    tpSellUsd: float  # Sell TPs (USD).
    tpBuyUsd: float  # Buy TPs (USD).
    limitBuyUsd: float  # Resting buy limits (USD).
    limitSellUsd: float  # Resting sell limits (USD).
    orders: int  # Number of orders.
    wallets: int  # Number of distinct wallets.


class StopMap(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark.
    bucketSize: float  # Bucket width (same rule as the liquidation map).
    buckets: List[StopBucket]  # Buckets within ±30 % of the mark, ascending.
    totals: StopMapTotals  # Sums over the rows of this object.
    coverage: StopCoverage
    updatedAt: Optional[str]  # Newest order read.


class StopMapSnapshotTotals(TypedDict):
    """Sums over the rows of this object."""
    stopSellUsd: float  # Sell stops (USD).
    stopBuyUsd: float  # Buy stops (USD).
    tpSellUsd: float  # Sell TPs (USD).
    tpBuyUsd: float  # Buy TPs (USD).
    limitBuyUsd: float  # Resting buy limits (USD).
    limitSellUsd: float  # Resting sell limits (USD).
    orders: int  # Number of orders.
    wallets: int  # Number of distinct wallets.


class StopMapSnapshot(TypedDict):
    """API 1.100.0: one stored snapshot of the stop / take-profit map of a coin (GET /whales/stops/history)."""
    id: int  # Id of the snapshot; the order key together with ts.
    ts: str  # The 15-minute slot of the snapshot.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark at the snapshot.
    wallets: int  # Wallets with orders on the coin in the map.
    orders: int  # Orders in the map.
    bucketSize: Optional[float]  # Bucket width (same rule as the liquidation map).
    buckets: List[StopBucket]  # Buckets within ±30 % of the mark, ascending, as GET /whales/stops showed them then.
    totals: StopMapSnapshotTotals  # Sums over the rows of this object.
    coverage: StopCoverage
    ordersUpdatedAt: Optional[str]  # Newest order read the map was built from.


class WhaleOrderLife(TypedDict):
    """API 1.100.0: the life of one whale order as our reads saw it (GET /whales/orders/history)."""
    id: int  # Id of the order life; the order key together with firstSeen.
    address: str  # Hyperliquid address, lowercase.
    oid: int  # Hyperliquid order id.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    kind: Literal["stop", "take_profit", "limit"]  # stop = stop-loss or stop-entry, take_profit, limit = resting limit order of $50,000 or more.
    side: Literal["buy", "sell"]  # Side of the order.
    price: float  # Order price (trigger price of a stop or take-profit).
    size: float  # Size in coins; a whole-position order follows the position at each read.
    usd: float  # Notional at the order price (USD).
    reduceOnly: bool  # Reduce-only order.
    positionTpsl: bool  # Take-profit or stop of the whole position.
    wholePosition: bool  # The size is the polled position size.
    attached: bool  # Attached to an order (a child take-profit or stop).
    orderType: Optional[str]  # Order type as Hyperliquid sent it.
    triggerCondition: Optional[str]  # Trigger condition as Hyperliquid sent it.
    placedAt: Optional[str]  # When the order was placed, as Hyperliquid sent it.
    firstSeen: str  # The first read that showed the order.
    lastSeen: str  # The last read that showed the order.
    goneAt: Optional[str]  # The first read that no longer showed it; null while open or when not observed.
    endReason: Optional[Literal["removed", "modified", "unobserved"]]  # null = open at the last read; removed = gone between two reads (filled, cancelled or triggered is not known); modified = same order with a new price or size (a new row follows); unobserved = the wallet left the rotation.


class WhaleOrdersHistoryOpenOrdersItem(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    kind: str  # Kind of the item (enum of this field).
    side: str  # Position side (long / short); for trades and orders the side named in the description.
    price: float  # Price in the quote currency of the venue (USD / USDT / USDC).
    size: float  # Order size in coins (for a whole-position take-profit or stop: the position size at that read).
    usd: float  # Notional (USD).
    reduceOnly: bool  # Reduce-only order.
    positionTpsl: bool  # Take-profit or stop of the whole position.
    attached: bool  # Take-profit or stop attached to a parent order.
    orderType: Optional[str]  # Order type as Hyperliquid sent it, e.g. Stop Market.
    placedAt: Optional[str]  # When the order was placed.
    fetchedAt: str  # When the portfolio history was read.
    distance: Optional[float]  # Signed distance mark → order price, fraction of the mark.


class WhaleOrdersHistoryOpen(TypedDict):
    """With address: the wallet’s open orders of this coin at its last read; null when never read."""
    fetchedAt: str  # The last read of the wallet’s open orders.
    orders: List[WhaleOrdersHistoryOpenOrdersItem]  # Open orders of this coin at that read, largest first.


class _WhaleOrdersHistoryRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    orders: List[WhaleOrderLife]  # Newest first by firstSeen.


class WhaleOrdersHistory(_WhaleOrdersHistoryRequired, total=False):
    """API 1.100.0: GET /whales/orders/history."""
    address: str  # Hyperliquid address, lowercase.
    open: Optional[WhaleOrdersHistoryOpen]  # With address: the wallet’s open orders of this coin at its last read; null when never read.


class TraderHistoryDaysItemPnl(TypedDict):
    """PnL per window as listed that day (USD)."""
    day: Optional[float]  # Last 24 hours.
    week: Optional[float]  # Last 7 days.
    month: Optional[float]  # Last 30 days.
    allTime: Optional[float]  # All time.


class TraderHistoryDaysItemVolume(TypedDict):
    """Traded volume per window as listed that day (USD)."""
    day: Optional[float]  # Last 24 hours.
    week: Optional[float]  # Last 7 days.
    month: Optional[float]  # Last 30 days.
    allTime: Optional[float]  # All time.


class TraderHistoryDaysItemRank(TypedDict):
    """Rank by PnL in each window among every listed wallet of that day (1 = highest)."""
    day: Optional[int]  # Last 24 hours.
    week: Optional[int]  # Last 7 days.
    month: Optional[int]  # Last 30 days.
    allTime: Optional[int]  # All time.


class TraderHistoryDaysItem(TypedDict):
    day: str  # UTC day (YYYY-MM-DD).
    accountValue: Optional[float]  # Account value with sub-accounts and spot balances (USD).
    pnl: TraderHistoryDaysItemPnl  # PnL per window as listed that day (USD).
    volume: TraderHistoryDaysItemVolume  # Traded volume per window as listed that day (USD).
    rank: TraderHistoryDaysItemRank  # Rank by PnL in each window among every listed wallet of that day (1 = highest).
    updatedAt: str  # Our last read of that day.


class TraderHistory(TypedDict):
    """API 1.100.0: GET /traders/{address}/history."""
    address: str  # Hyperliquid address, lowercase.
    days: List[TraderHistoryDaysItem]  # One row per UTC day the wallet was among the 1,000 largest by PnL of any window, oldest first.


class ContextWindowTriggersItem(TypedDict):
    eventId: int  # Id of the radar event (GET /radar/events).
    kind: Optional[str]  # Its kind.


ContextWindow = TypedDict("ContextWindow", {"id": int, "coin": str, "from": str, "to": str, "triggers": List[ContextWindowTriggersItem], "samples": int, "complete": bool, "fields": List[str], "rows": List[List[Optional[float]]]}, total=False)


class SpotPairHistoryReadingsItem(TypedDict):
    ts: str  # Time of the reading.
    bucketMin: int  # 5 = 5-minute reading, 60 = last reading of the hour.
    mark: Optional[float]  # Hyperliquid mark price.
    mid: Optional[float]  # Mid price between the best bid and ask.
    prevDayPx: Optional[float]  # Price 24 hours before, as Hyperliquid sent it.
    dayNotionalVolume: Optional[float]  # 24h notional volume in the quote token.
    circulatingSupply: Optional[float]  # Circulating supply of the base token, as Hyperliquid sent it.
    totalSupply: Optional[float]  # Total supply of the base token, as Hyperliquid sent it.


class SpotPairHistory(TypedDict):
    """API 1.100.0: GET /spot-pairs/{pair}/history."""
    key: str  # The stored key of the pair (@142, PURR/USDC, #12).
    pair: Optional[str]  # Pair by token names where it is a USDC pair we list.
    baseToken: Optional[str]  # Base token of the pair, e.g. PURR; null when the pair is not one we list.
    quoteToken: Optional[str]  # Quote token of the pair, e.g. USDC; null when the pair is not one we list.
    readings: List[SpotPairHistoryReadingsItem]  # Oldest first.


class StopOverlayItem(TypedDict):
    """Heatmap layer item: side long = sell orders (long exits, drawn like long liquidations), short = buy orders."""
    price: float  # Bucket middle.
    label: str  # Plain-language label.
    side: Side
    usd: float  # Orders in the bucket (USD).


class StopTableRowNearestBelow(TypedDict):
    """Largest sell-stop bucket below the mark."""
    px: float  # Price (lower edge of a price bucket where the object is a bucket).
    usd: float  # Sell stops (USD).
    distance: float  # Fraction of the mark.


class StopTableRowNearestAbove(TypedDict):
    """Largest buy-stop bucket above the mark."""
    px: float  # Price (lower edge of a price bucket where the object is a bucket).
    usd: float  # Buy stops (USD).
    distance: float  # Fraction of the mark.


class StopTableRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark price.
    stopSellUsd: float  # Sell stops (USD).
    stopBuyUsd: float  # Buy stops (USD).
    tpSellUsd: float  # Sell TPs (USD).
    tpBuyUsd: float  # Buy TPs (USD).
    orders: int  # Number of orders.
    wallets: int  # Number of distinct wallets.
    nearestBelow: Optional[StopTableRowNearestBelow]  # Largest sell-stop bucket below the mark.
    nearestAbove: Optional[StopTableRowNearestAbove]  # Largest buy-stop bucket above the mark.


class WhaleStops(TypedDict):
    coin: Optional[str]  # The coin of `map` / `overlay`; null = per-coin table.
    map: Optional[StopMap]  # Stop / take-profit buckets of the coin (with ?coin=), else null.
    overlay: List[StopOverlayItem]  # Items to draw on top of the liquidation heatmap.
    table: List[StopTableRow]  # Per-coin table (without coin), largest first.
    limited: bool  # Rows were left out by the plan (free key: the top 10 rows of the per-coin table).
    coverage: StopCoverage
    method: str  # How the figures are computed, in plain words.


class TraderRowPnl(TypedDict):
    """Hyperliquid leaderboard PnL per window (USD): the account with its sub-accounts and spot balances, deposits / withdrawals not counted."""
    day: Optional[float]  # Last 24 hours.
    week: Optional[float]  # Last 7 days.
    month: Optional[float]  # Last 30 days.
    allTime: Optional[float]  # All time.


class TraderRowRoi(TypedDict):
    """Hyperliquid leaderboard ROI per window (fraction)."""
    day: Optional[float]  # Last 24 hours.
    week: Optional[float]  # Last 7 days.
    month: Optional[float]  # Last 30 days.
    allTime: Optional[float]  # All time.


class TraderRowVlm(TypedDict):
    """Traded volume per window (USD)."""
    day: Optional[float]  # Last 24 hours.
    week: Optional[float]  # Last 7 days.
    month: Optional[float]  # Last 30 days.
    allTime: Optional[float]  # All time.


class TraderRowObserved(TypedDict):
    """From the opens and closes our position polls saw (empty for free keys)."""
    closes: int  # Position closes we observed.
    wins: int  # Of those, closes with a profit.
    winRate: Optional[float]  # wins / closes, from 10 closes on.
    avgHoldMin: Optional[float]  # Average holding time in minutes (open → close pairs), from 3 pairs on.
    holds: int  # Open→close pairs seen.
    since: Optional[str]  # First observed event.


class TraderRowRisk(TypedDict):
    """Risk figures from the Hyperliquid portfolio history (top traders), else null."""
    maxDrawdownUsd: Optional[float]  # Largest peak-to-trough fall of the account value in USD.
    maxDrawdownPct: Optional[float]  # Fraction of the account value at the peak (0.17 = 17 %). Deprecated: use maxDrawdown (same value).
    maxDrawdown: Optional[float]  # Largest fall as a fraction of the account value at the peak (0.17 = 17 %).
    sharpe: Optional[float]  # Annualised mean / standard deviation of the 30-day portfolio returns, no risk-free rate.
    fetchedAt: Optional[str]  # When the portfolio history was read.


class TraderRowBook(TypedDict):
    """Open tracked positions of the wallet, else null."""
    positionsUsd: float  # Open tracked notional (USD).
    positions: int  # Number of positions.
    longShare: Optional[float]  # Long notional / total.
    avgLeverage: Optional[float]  # Notional-weighted.


class TraderRow(TypedDict):
    rank: int  # Rank in the current sort.
    address: str  # Hyperliquid address, lowercase.
    label: Optional[str]  # Label, else the self-chosen leaderboard name (unverified).
    labelSource: Optional[str]  # Evidence link of a label, "curated-label" (a label without a link) or "hyperliquid-leaderboard".
    accountValue: Optional[float]  # Account value (USD).
    pnl: TraderRowPnl  # Hyperliquid leaderboard PnL per window (USD): the account with its sub-accounts and spot balances, deposits / withdrawals not counted.
    roi: TraderRowRoi  # Hyperliquid leaderboard ROI per window (fraction).
    vlm: TraderRowVlm  # Traded volume per window (USD).
    observed: TraderRowObserved  # From the opens and closes our position polls saw (empty for free keys).
    risk: Optional[TraderRowRisk]  # Risk figures from the Hyperliquid portfolio history (top traders), else null.
    book: Optional[TraderRowBook]  # Open tracked positions of the wallet, else null.
    styles: List[Literal["scalper", "swing", "position", "high turnover", "high leverage", "mostly long", "mostly short"]]  # Style tags from observed behaviour (scalper, swing, position, high_turnover, high_leverage, mostly_long, mostly_short).
    sizeCohort: Optional[Literal["shrimp", "fish", "dolphin", "shark", "whale"]]  # Size cohort by account value: shrimp < $10K, fish, dolphin, shark, whale ≥ $10M.
    pnlCohort: Optional[Literal["top", "profitable", "flat", "losing", "rekt"]]  # PnL cohort by all-time PnL: top ≥ +$1M, profitable, flat, losing, rekt ≤ −$1M.
    updatedAt: str  # Leaderboard row time.


class Traders(TypedDict):
    rows: List[TraderRow]  # The rows of this view.
    total: int  # Rows matching the filters.
    updatedAt: Optional[str]  # Newest leaderboard run.
    riskUpdatedAt: Optional[str]  # Newest portfolio read (drawdown, Sharpe).
    full: bool  # false = free key: the top 100 of the chosen sort, every column, no search, style filter or paging.
    rules: str  # Who the chosen sort lists.
    method: str  # How the figures are computed, in plain words.


CohortRowChange = TypedDict("CohortRowChange", {"15m": Optional[float], "1h": Optional[float], "4h": Optional[float], "24h": Optional[float], "3d": Optional[float], "7d": Optional[float]}, total=False)


class CohortRow(TypedDict):
    dim: Literal["size", "pnl"]  # Cohort dimension: size (account value) or pnl (all-time PnL).
    cohort: str  # Cohort key within its dimension.
    label: str  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).
    longUsd: float  # Long notional (USD).
    shortUsd: float  # Short notional (USD).
    longWallets: int  # Wallets on the long side.
    shortWallets: int  # Wallets on the short side.
    longShare: Optional[float]  # longUsd / (longUsd + shortUsd).
    change: CohortRowChange  # Change of longShare against the snapshot that long ago (fraction points); windows beyond the plan history are missing.


class CohortChange(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    address: str  # Hyperliquid address, lowercase.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    kind: Literal["open", "close", "increase", "decrease", "flip", "liquidated"]  # Kind of the item (enum of this field).
    side: Optional[Side]  # Position side (long / short); for trades and orders the side named in the description.
    usdDelta: float  # Signed USD change.
    price: Optional[float]  # Price in the quote currency of the venue (USD / USDT / USDC).
    sizeCohort: Optional[Literal["shrimp", "fish", "dolphin", "shark", "whale"]]  # Size cohort by account value: shrimp < $10K, fish, dolphin, shark, whale ≥ $10M.
    pnlCohort: Optional[Literal["top", "profitable", "flat", "losing", "rekt"]]  # PnL cohort by all-time PnL: top ≥ +$1M, profitable, flat, losing, rekt ≤ −$1M.


class CohortsNetFlow1hItem(TypedDict):
    dim: Literal["size", "pnl"]  # Cohort dimension: size (account value) or pnl (all-time PnL).
    cohort: str  # Cohort key within its dimension.
    longUsd: float  # Long notional in USD.
    shortUsd: float  # Short notional in USD.
    events: int  # Events of this view (newest first) or their count.


class Cohorts(TypedDict):
    coin: str  # Coin or ALL.
    snapshotAt: Optional[str]  # Newest 5-min snapshot.
    rows: List[CohortRow]  # The rows of this view.
    since: Optional[str]  # Oldest snapshot.
    changes: List[CohortChange]  # Recent position changes ≥ $50k with cohorts.
    netFlow1h: List[CohortsNetFlow1hItem]  # Net notional added per cohort and side in the last hour.
    maxMinutes: int  # Longest trend window of the plan.


class _SmartMoneyEventWalletsItemRequired(TypedDict):
    address: str  # Hyperliquid address, lowercase.
    usd: float  # Notional in USD.
    ts: str  # Time of the event (ISO 8601 UTC).


class SmartMoneyEventWalletsItem(_SmartMoneyEventWalletsItemRequired, total=False):
    lists: List[Literal["allTime", "month", "roi"]]  # Smart-money lists the wallet was on at the time of the event (events from 2026-11-03 on).


class SmartMoneyEvent(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    severity: int  # 1 info, 2 notable, 3 major, 4 critical.
    title: str  # One-line factual title in our own words.
    side: Optional[Side]  # Position side (long / short); for trades and orders the side named in the description.
    count: Optional[int]  # Wallets that converged.
    usd: Optional[float]  # Notional in USD.
    wallets: List[SmartMoneyEventWalletsItem]  # Number of distinct wallets.


class _SmartMoneyPositioningItemRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    longUsd: float  # Long notional in USD.
    shortUsd: float  # Short notional in USD.
    longWallets: int  # Wallets on the long side.
    shortWallets: int  # Wallets on the short side.


class SmartMoneyPositioningItem(_SmartMoneyPositioningItemRequired, total=False):
    updatedAt: Optional[str]  # Newest poll of these positions.


class SmartMoneyExcluded(TypedDict, total=False):
    """Excluded wallets per reason."""
    vault: int  # Hyperliquid vaults (including HLP).
    many_positions: int  # Deprecated: use manyPositions (same value).
    resting_orders: int  # Deprecated: use restingOrders (same value).
    high_fills: int  # Deprecated: use highFills (same value).
    turnover: int  # Wallets whose 30-day volume is a large multiple of the account value (market making / HFT).
    hedged: int  # Delta-neutral books (long and short notional nearly equal).
    manyPositions: int  # Wallets with many open positions (market makers, multi-asset algos).
    restingOrders: int  # Wallets with many resting limit orders (a quoted book).
    highFills: int  # Wallets with very many fills per hour (market making).
    notTrading: int  # All-time PnL above 20 × the all-time volume (token holdings, airdrops).


class _SmartMoneySettingsRequired(TypedDict):
    k: int  # Wallets needed for a convergence event.
    windowMin: float  # Window of a convergence in minutes.
    minUsd: float  # Minimum position change per wallet in USD.
    top: int  # All-time PnL list size.


class SmartMoneySettings(_SmartMoneySettingsRequired, total=False):
    """Detector settings in force."""
    monthTop: int  # 30-day PnL list size (0 = off).
    monthMinAccountUsd: float  # Lowest account value of the 30-day list (USD).
    monthMinRoi: float  # Lowest 30-day ROI as a fraction (0.05 = 5 %).
    roiTop: int  # All-time ROI list size (0 = off).
    roiMinAccountUsd: float  # Lowest account value of the ROI list (USD).
    roiMinPnlUsd: float  # Lowest all-time PnL of the ROI list (USD).
    maxWallets: int  # Most smart wallets in all.


class SmartMoneyLists(TypedDict):
    """Wallets per list after the filters (a wallet on two lists counts on both)."""
    allTime: SmartMoneyList  # The list ranked by all-time PnL.
    month: SmartMoneyList  # The list ranked by 30-day PnL.
    roi: SmartMoneyList  # The list ranked by all-time ROI.


class _SmartMoneyRequired(TypedDict):
    events: List[SmartMoneyEvent]  # Events of this view (newest first) or their count.
    positioning: List[SmartMoneyPositioningItem]  # Open tracked positions of the smart wallets.
    wallets: int  # Smart wallets after the filters.
    candidates: int  # Leaderboard wallets checked from the top of the lists (smart wallets plus excluded ones).
    excluded: SmartMoneyExcluded  # Excluded wallets per reason.
    delayMinutes: int  # Minutes the events are delayed for the caller’s plan (0 = real time).
    settings: SmartMoneySettings  # Detector settings in force.
    method: str  # How the figures are computed, in plain words.


class SmartMoney(_SmartMoneyRequired, total=False):
    lists: SmartMoneyLists  # Wallets per list after the filters (a wallet on two lists counts on both).
    leaderboardAt: Optional[str]  # Newest Hyperliquid leaderboard run the set is built from.


class SmartMoneyList(TypedDict):
    wallets: int  # Number of distinct wallets.
    floor: Optional[float]  # Ranking value of the last wallet on the list: all-time or 30-day PnL in USD, all-time ROI as a fraction.


class ApiStatusFeedsItem(TypedDict):
    id: str  # Stable feed id, e.g. hl-markets, binance-liq.
    label: str  # Plain-English name as on /status, e.g. "Binance liquidations".
    state: Literal["ok", "warn", "bad", "off"]  # ok = operational, warn = delayed, bad = down, off = set up but no data delivered yet (does not count against status).
    lastUpdate: Optional[str]  # Newest successful update of the feed.
    ageSec: Optional[int]  # Seconds since the last update.


class ApiStatusSourcesItem(TypedDict):
    source: str  # Data source id or name of this item.
    health: Literal["ok", "warn", "bad"]  # ok, warn (delayed) or bad (down).
    lastRun: Optional[str]  # Last successful run (ISO 8601 UTC).
    ageSec: Optional[int]  # Seconds since the last update.


class ApiStatusJobsItem(TypedDict):
    job: str  # The data feed id (since 1.56.0; the same id as in feeds).
    label: str  # Plain-English name of the feed.
    source: str  # Source of the newest update of the feed: a venue by name or an input by its kind.
    lastRun: str  # Newest successful update of the feed.
    ageSec: int  # Seconds since the last update.
    expectedIntervalSec: int  # How often the feed is expected to update, in seconds.
    health: Literal["ok", "warn", "bad"]  # The state of the feed: ok = operational, warn = delayed, bad = down.


class ApiStatusCoverageWallets(TypedDict):
    """Number of distinct wallets."""
    total: int  # Tracked wallets.
    polled: int  # Wallets read at least once.
    withPositions: int  # Wallets with at least one open position.


class ApiStatusCoveragePositions(TypedDict):
    """Open positions of the tracked wallets."""
    count: int  # Number of items (liquidations, positions …) in the group.
    totalUsd: float  # Open notional (USD).
    longUsd: float  # Long (USD).
    shortUsd: float  # Short (USD).
    coins: int  # Number of coins.


class ApiStatusCoverageMarketsItem(TypedDict):
    venue: Venue
    coins: int  # Number of coins.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class ApiStatusCoverageEvents(TypedDict):
    """Events of this view (newest first) or their count."""
    radar: int  # Stored radar events.
    positionEvents: int  # Stored whale position changes.
    liquidations24h: int  # Liquidations in the last 24 hours.
    liquidations24hUsd: float  # Liquidations in the last 24 h (USD).


class ApiStatusCoverageLiqLevels(TypedDict):
    """Liquidation map: coins, price buckets and the last update."""
    coins: int  # Number of coins.
    buckets: int  # Price buckets.
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class ApiStatusCoverageHeatmap(TypedDict):
    """The liquidation heatmap over time."""
    coins: int  # Coins with stored heatmap snapshots.
    updatedAt: Optional[str]  # Newest heatmap snapshot.


class ApiStatusCoverage(TypedDict):
    """What the service covers right now (API 1.56.0): the public figures of the deprecated GET /stats, in the same shapes, read from a stored summary that is rebuilt every few minutes (the whole-table counts less often), never counted on the request."""
    wallets: ApiStatusCoverageWallets  # Number of distinct wallets.
    positions: ApiStatusCoveragePositions  # Open positions of the tracked wallets.
    markets: List[ApiStatusCoverageMarketsItem]  # Markets per venue.
    events: ApiStatusCoverageEvents  # Events of this view (newest first) or their count.
    liqLevels: ApiStatusCoverageLiqLevels  # Liquidation map: coins, price buckets and the last update.
    heatmap: ApiStatusCoverageHeatmap  # The liquidation heatmap over time.


class ApiStatusUptimeCurrentMonth(TypedDict):
    """Availability of the current UTC month."""
    month: str  # UTC month, YYYY-MM.
    availability: Optional[float]  # SLA availability so far (fraction).
    breached: bool  # Below the SLA target so far.


class ApiStatusUptime(TypedDict):
    """Measured availability: share of the measured time in which the probes of this endpoint answered (api), the core data jobs ran (data), or both (sla). From 23 December 2026 counted by the minute: a minute is down when two of the three probes confirm the failure or when all three go silent next to a failure, and any other minute without a measurement is left out. Before that, by 5-minute slots, a slot without a measurement unavailable. currentMonth follows the SLA of the terms: 5-minute slots up to December 2026, minutes of the UTC month from January 2027, a minute without a measurement unavailable."""
    since: Optional[str]  # Start of monitoring; figures cover only the time since.
    slaTarget: float  # Monthly availability target of the SLA of Business (and of Pro, Desk and API Dev subscriptions ordered before 4 December 2026, 21:00 UTC); fraction, 0.995 = 99.5 %.
    api: AvailabilityFigures
    data: AvailabilityFigures
    sla: AvailabilityFigures
    currentMonth: ApiStatusUptimeCurrentMonth  # Availability of the current UTC month.


class ApiStatusIncidentsItem(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    title: str  # One-line factual title in our own words.
    impact: Literal["maintenance", "minor", "major"]  # maintenance, minor or major.
    components: List[str]  # Affected parts of the service.
    startedAt: str  # Start of the incident (ISO 8601 UTC).
    resolvedAt: Optional[str]  # End of the incident (ISO 8601 UTC); null while open.


class ApiStatus(TypedDict):
    status: Literal["operational", "degraded", "down"]  # State of the item (enum of this field).
    apiVersion: str  # Semantic version of the v1 contract.
    time: str  # Server time.
    feeds: List[ApiStatusFeedsItem]  # Data feeds as on /status (API 1.13.0); status follows them.
    sources: List[ApiStatusSourcesItem]  # Per data source: health and last run.
    jobs: List[ApiStatusJobsItem]  # One entry per data feed that delivered (since 1.56.0). Deprecated: use feeds (since 1.13.0); still sent until v2.
    coverage: ApiStatusCoverage  # What the service covers right now (API 1.56.0): the public figures of the deprecated GET /stats, in the same shapes, read from a stored summary that is rebuilt every few minutes (the whole-table counts less often), never counted on the request.
    uptime: ApiStatusUptime  # Measured availability: share of the measured time in which the probes of this endpoint answered (api), the core data jobs ran (data), or both (sla). From 23 December 2026 counted by the minute: a minute is down when two of the three probes confirm the failure or when all three go silent next to a failure, and any other minute without a measurement is left out. Before that, by 5-minute slots, a slot without a measurement unavailable. currentMonth follows the SLA of the terms: 5-minute slots up to December 2026, minutes of the UTC month from January 2027, a minute without a measurement unavailable.
    incidents: List[ApiStatusIncidentsItem]  # Open incidents and those of the last 7 days (as posted on /status).


class AvailabilityFigures(TypedDict):
    last24h: Optional[float]  # Fraction of the measured time that was available, last 24 h.
    last7d: Optional[float]  # Last 7 days.
    last30d: Optional[float]  # Last 30 days.
    last90d: Optional[float]  # Last 90 days.


FlowVenue = Literal["hyperliquid", "binance", "bybit"]


BookVenueName = Literal["hyperliquid", "binance", "bybit", "gate", "htx", "kucoin", "aster", "bitget", "dydx", "lighter"]


TakerFlowVenue = Literal["hyperliquid", "binance", "bybit", "lighter", "gate", "aster", "bitget"]


class BookLevel(TypedDict):
    px: float  # Lower edge of the price bucket.
    usd: float  # Resting liquidity in the bucket (USD).


class _BookVenueRequired(TypedDict):
    venue: BookVenueName
    layer: Literal["fine", "coarse", "book"]  # fine / coarse = Hyperliquid l2Book with 3 / 2 significant figures (the coarse layer leaves out the fine range); book = local CEX order book.
    step: float  # Bucket size (price).
    mid: float  # Mid price (latest trade of the venue, else the book).
    ts: str  # Snapshot time.
    lo: float  # Lowest price covered.
    hi: float  # Highest price covered.
    bids: List[BookLevel]  # Bid buckets, from the price downwards.
    asks: List[BookLevel]  # Ask buckets, from the price upwards.
    bidUsd: float  # All bids of the snapshot (USD).
    askUsd: float  # All asks of the snapshot (USD).
    bid1pct: float  # Bids within 1 % of the mid (USD).
    ask1pct: float  # Asks within 1 % of the mid (USD).


class BookVenue(_BookVenueRequired, total=False):
    depth1pctPartial: Literal[true]  # Present (true) when the book does not reach 1 % on a side of the mid (lo / hi): bid1pct / ask1pct are then the depth up to the edge of the book, a lower bound, not the full 1 % depth.
    snapshotEverySec: int  # Present on a snapshot book (API 1.72.0): the venue sends no stream for this market, its book is read once per this many seconds (REST snapshot venues, the Binance / Bybit breadth tier for markets without a streamed book, Lighter). Absent = a streamed book.


class Wall(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    venue: BookVenueName
    layer: Literal["fine", "coarse", "book"]  # Storage layer the data was read from (enum of this field).
    side: Literal["bid", "ask"]  # Position side (long / short); for trades and orders the side named in the description.
    px: float  # Lower edge of the bucket.
    top: float  # Upper edge of the bucket.
    usd: float  # Size at the last sighting (USD).
    maxUsd: float  # Largest size seen (USD).
    firstUsd: float  # Size when first seen (USD).
    firstSeen: str  # First time this item was observed (ISO 8601 UTC).
    lastSeen: str  # Last time this item was observed (ISO 8601 UTC).
    endedAt: Optional[str]  # When it ended (ISO 8601 UTC); null while active.
    status: Literal["active", "pulled", "filled", "gone"]  # pulled = removed before the price traded into it (not proof of spoofing); filled = the price traded into it while it shrank (consumed or cancelled at the touch); gone = left the observed range.
    distancePct: float  # Distance from the price when first seen (fraction, 0.01 = 1 %). Deprecated: use distance (same value).
    minDistancePct: float  # Closest distance to the price (fraction). Deprecated: use minDistance (same value).
    distance: float  # Distance from the price when first seen, fraction (0.01 = 1 %).
    minDistance: float  # Closest distance to the price, fraction.
    touchedAt: Optional[str]  # First time the price traded into the bucket.
    lifetimeSec: int  # Seconds from first sighting to the end (or the last sighting).
    history: List[List[float]]  # [secondsSinceFirstSeen, usd] at size changes of 20 % or more.


class BookHeatmapCandles(TypedDict):
    """OHLC of taker trades per column."""
    o: List[Optional[float]]  # Open price per column (null = no trade).
    h: List[Optional[float]]  # High price per column.
    l: List[Optional[float]]  # Low price per column.
    c: List[Optional[float]]  # Close price per column.
    venue: Optional[FlowVenue]  # Trading venue the row comes from.


class BookHeatmapCoarseItem(TypedDict):
    venue: BookVenueName
    step: float  # Price step of the buckets.


class _BookHeatmapRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    venues: List[BookVenueName]  # Venues covered by this view.
    times: List[str]  # Column start times, oldest to newest.
    colMs: int  # Column width in milliseconds.
    prices: List[float]  # Lower edge of each price row, ascending.
    rowStep: float  # Price step between rows.
    bid: List[List[float]]  # bid[timeIndex][priceIndex]: resting bids in USD, computed by us: the sum of the stored order book buckets that fall in the cell, not rounded. Each stored bucket holds its USD value at 3 significant digits (whole dollars below $1,000), the precision the book is stored with.
    ask: List[List[float]]  # Same shape, resting asks.
    mid: List[Optional[float]]  # Mid price per column (null without a snapshot).
    candles: BookHeatmapCandles  # OHLC of taker trades per column.
    maxUsd: float  # Largest cell (USD).
    coarse: List[BookHeatmapCoarseItem]  # Coarse layers whose buckets can be wider than a row (each drawn whole in the row of its centre).
    updatedAt: Optional[str]  # Newest data time of this item (ISO 8601 UTC).


class BookHeatmap(_BookHeatmapRequired, total=False):
    topLevelsUntil: str  # Present when the window draws Hyperliquid history from before our own collection: the time of its newest such snapshot. Hyperliquid columns up to it hold the top 20 price levels per side, a narrower band around the price than the later columns (meta.warnings says so too).


class OrderbookDepthItem(TypedDict):
    pct: float  # Band around the mid (fraction, 0.01 = 1 %). Deprecated: use band (same value).
    band: float  # Band around the mid, fraction (0.01 = 1 %).
    bidUsd: float  # Bids in the band (USD).
    askUsd: float  # Asks in the band (USD).
    imbalance: Optional[float]  # (bids - asks) / (bids + asks).


class _OrderbookRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mid: Optional[float]  # Mid price between the best bid and ask.
    updatedAt: Optional[str]  # Newest snapshot.
    venues: List[BookVenue]  # Venues covered by this view.
    depth: List[OrderbookDepthItem]  # Resting liquidity within bands around the mid (1 / 2 / 5 %).
    walls: List[Wall]  # Active walls and walls that ended in the last hour, active first, largest first.
    heatmap: Optional[BookHeatmap]  # Order book heatmap over time (with ?hours=), else null.


class Orderbook(_OrderbookRequired, total=False):
    bbo: List[BboQuote]  # Best bid and offer with size per venue now: every venue that gives them for each of its markets, a quote only while fresh.
    bboHistory: BboHistory


class BboQuote(TypedDict):
    venue: str  # Venue id (binance, bybit, gate, kucoin, htx, aster, bitget, hyperliquid; a venue only while it gives a quote for each of its markets).
    source: Literal["stream", "snapshot"]  # stream = a streamed feed (the venue order book we hold, or the venue own best bid and offer channel on Hyperliquid); snapshot = the venue all-markets ticker every slotSec seconds, or on Hyperliquid the order book of a market asked once a minute.
    slotSec: Optional[int]  # Seconds between two snapshots; null for a streamed book.
    bidPx: float  # Best bid, in the coin unit.
    bidSz: float  # Size at the best bid, coins.
    bidUsd: float  # Size at the best bid (USD).
    askPx: float  # Best ask, in the coin unit.
    askSz: float  # Size at the best ask, coins.
    askUsd: float  # Size at the best ask (USD).
    mid: float  # (bid + ask) ÷ 2.
    spreadBps: float  # (ask − bid) ÷ mid in basis points.
    exchangeTime: Optional[str]  # The venue own time of the quote; null where it sends none.
    receivedAt: str  # When we received it.
    ageMs: int  # Milliseconds since receivedAt.


class BboHistoryVenuesItemPointsItem(TypedDict):
    t: str  # Sample time.
    bidPx: float  # Best bid.
    bidSz: float  # Size at the best bid, coins.
    askPx: float  # Best ask.
    askSz: float  # Size at the best ask, coins.
    bidUsd: Optional[float]  # Size at the best bid (USD).
    askUsd: Optional[float]  # Size at the best ask (USD).
    spreadBps: float  # (ask − bid) ÷ mid in basis points.
    source: Literal["stream", "snapshot"]  # stream = a streamed feed, snapshot = the venue all-markets ticker, or on Hyperliquid the order book of a market asked once a minute.
    receivedAt: Optional[str]  # API 1.102.0: when the quote was last confirmed current (streamed) or received (snapshot), to the millisecond; null on samples stored without it.


class BboHistoryVenuesItem(TypedDict):
    venue: str  # Venue id.
    points: List[BboHistoryVenuesItemPointsItem]  # Oldest first.


BboHistoryGapsItem = TypedDict("BboHistoryGapsItem", {"venue": str, "reason": Literal["not_recorded", "no_quote"], "from": str, "to": Optional[str]}, total=False)


BboHistory = TypedDict("BboHistory", {"stepSec": int, "from": str, "to": str, "venues": List[BboHistoryVenuesItem], "gaps": List[BboHistoryGapsItem]}, total=False)


class FlowPoint(TypedDict):
    """One bar of taker flow. Bars in which no data was collected are left out, so consecutive points can be more than one step apart; a gap is no data, not zero flow. cvd carries on across a gap."""
    t: str  # Bar start.
    buyUsd: float  # Taker buys (USD).
    sellUsd: float  # Taker sells (USD).
    delta: float  # Buys minus sells (USD).
    cvd: float  # Cumulative delta since the window start (USD).


class VolumeProfileLevelsItem(TypedDict):
    px: float  # Lower edge.
    buyUsd: float  # Taker buys (USD).
    sellUsd: float  # Taker sells (USD).


class VolumeProfileValueArea(TypedDict):
    """Smallest range around the POC with 70 % of the volume."""
    lo: float  # Lower edge.
    hi: float  # Upper edge.


VolumeProfile = TypedDict("VolumeProfile", {"coin": str, "from": str, "to": str, "step": float, "levels": List[VolumeProfileLevelsItem], "totalUsd": float, "poc": Optional[float], "valueArea": Optional[VolumeProfileValueArea], "venues": List[BookVenueName]}, total=False)


class FlowByVenueItem(TypedDict):
    venue: TakerFlowVenue
    market: Literal["perp", "spot"]  # perp = perpetual futures, spot = spot market.
    points: List[FlowPoint]  # Bars of the series, oldest first.
    buyUsd: float  # Taker buys (USD).
    sellUsd: float  # Taker sells (USD).


class FlowBySizeItemPointsItem(TypedDict):
    t: str  # Start of the bucket or bar (ISO 8601 UTC).
    delta: float  # Buys minus sells (USD).
    cvd: float  # Cumulative delta (USD).


class FlowBySizeItem(TypedDict):
    bucket: Literal["lt10k", "10k_100k", "100k_1m", "gt1m"]  # Print size: lt10k, 10k_100k, 100k_1m, gt1m.
    label: str  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).
    points: List[FlowBySizeItemPointsItem]  # Bars of the series, oldest first. Can have gaps like total.
    buyUsd: float  # Taker buys (USD).
    sellUsd: float  # Taker sells (USD).


class FlowWhales(TypedDict):
    """Tracked Hyperliquid whales (either side of the trade)."""
    points: List[FlowPoint]  # Bars of the series, oldest first.
    buyUsd: float  # Bought by tracked whales (USD).
    sellUsd: float  # Sold by tracked whales (USD).


class FlowTotals(TypedDict):
    """Sums over the rows of this object."""
    buyUsd: float  # Taker buys (USD).
    sellUsd: float  # Taker sells (USD).
    delta: float  # Buys minus sells (USD).
    trades: int  # Prints.


class FlowResolution(TypedDict, total=False):
    """How each perpetual line of byVenue is built (API 1.68.0): minute = our own bars from every trade, hour = the venue's own hourly taker buy and sell volume only (a venue whose trades we do not record, or a coin outside the recorded set), mixed = both (hourly volume for the hours our own bars miss or hold only in part). Venues without a line are missing."""
    hyperliquid: Literal["minute", "hour", "mixed"]  # How the hyperliquid line is built (minute, hour or mixed).
    binance: Literal["minute", "hour", "mixed"]  # How the binance line is built (minute, hour or mixed).
    bybit: Literal["minute", "hour", "mixed"]  # How the bybit line is built (minute, hour or mixed).
    lighter: Literal["minute", "hour", "mixed"]  # How the lighter line is built (minute, hour or mixed).
    gate: Literal["minute", "hour", "mixed"]  # How the gate line is built (minute, hour or mixed).
    aster: Literal["minute", "hour", "mixed"]  # How the aster line is built (minute, hour or mixed).
    bitget: Literal["minute", "hour", "mixed"]  # How the bitget line is built (minute, hour or mixed).


Flow = TypedDict("Flow", {"coin": str, "stepMinutes": int, "from": str, "to": str, "total": List[FlowPoint], "byVenue": List[FlowByVenueItem], "bySize": List[FlowBySizeItem], "whales": Optional[FlowWhales], "totals": FlowTotals, "updatedAt": Optional[str], "profile": VolumeProfile, "resolution": FlowResolution}, total=False)


class _ScreenerRowRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    mark: Optional[float]  # Hyperliquid mark; for a coin without a Hyperliquid market, or one whose Hyperliquid reading is older than 30 minutes, the mark of the enabled exchange with the largest open interest; null without a current reading.
    change1h: Optional[float]  # Price change in 1 h, fraction.
    change24h: Optional[float]  # Price change in 24 h, fraction.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: the same sum with every contract counted once on every exchange (USD).
    oiUsd: Optional[float]  # Open interest of the enabled venues added up in each exchange’s own counting (some count long plus short, see openInterestUsd of GET /markets), dYdX and GMX among them (API 1.94.0; GMX half of its long plus short); a venue whose newest market reading is older than 30 minutes is left out (meta.warnings names it, API 1.76.0) (USD).
    oiChange1h: Optional[float]  # Open interest change in 1 h (venues with a value at both times), fraction.
    oiChange24h: Optional[float]  # Open interest change in 24 h, fraction.
    volume24hUsd: Optional[float]  # Hyperliquid 24 h volume (coins without a current Hyperliquid market: summed over the exchanges with a current reading that report one) (USD).
    fundingApr: Optional[float]  # Hyperliquid funding now, annualised fraction (null for a coin without a current Hyperliquid reading).
    fundingPredApr: Optional[float]  # Predicted next Hyperliquid funding, annualised fraction.
    lsHl: Optional[float]  # Tracked Hyperliquid long USD / short USD.
    lsBinanceTop: Optional[float]  # Binance top traders long/short (positions); null when Binance is switched off.
    liq24hUsd: Optional[float]  # Liquidations in 24 h (CEX as reported; Hyperliquid every account, the newest hours tracked wallets) (USD).
    liq24hLongUsd: Optional[float]  # Long liquidations in 24 h (USD).
    liq24hShortUsd: Optional[float]  # Short liquidations in 24 h (USD).
    clusterDistance: Optional[float]  # Signed distance mark → nearest big liquidation cluster, fraction (−0.03 = 3 % below).
    clusterUsd: Optional[float]  # USD in that cluster (USD).
    clusterSide: Optional[Literal["long", "short"]]  # Dominant side of the cluster.
    rsi1h: Optional[float]  # RSI(14) of 1h candles, 0–100.
    rsi4h: Optional[float]  # RSI(14) of 4h candles, 0–100.
    vol24h: Optional[float]  # 24 h realised volatility of 1h closes, annualised fraction.
    maxLeverage: Optional[int]  # Maximum leverage the venue allows on this market.


class ScreenerRow(_ScreenerRowRequired, total=False):
    fundingAprByVenue: Dict[str, float]  # With byVenue=true: funding now per venue (venue id to annualised fraction), every venue with a current rate; withheld exchanges are missing.
    fundingAprOiWeighted: Optional[float]  # With byVenue=true: funding of the venues in fundingAprByVenue weighted by open interest (sum of open interest × rate over the summed open interest), annualised fraction; null without open interest or where a withheld exchange lists the coin.
    longShortByVenue: Dict[str, float]  # With byVenue=true: every stored long/short ratio per venue (key as in GET /long-short/{coin}/history: binance, binance_top_account, binance_top_position, bybit, gate, gate_top_account, gate_top_position, htx_top_account, htx_top_position, hyperliquid, hyperliquid_accounts), newest value of the last hour; never added up across venues.


class _PredictedCellRequired(TypedDict):
    fundingHourly: float  # Predicted rate per hour, fraction.
    fundingApr: float  # Annualised (hourly × 24 × 365), fraction.
    intervalHours: float  # Funding interval of the venue in hours.
    nextFundingTime: Optional[str]  # Next funding time of the venue.


class PredictedCell(_PredictedCellRequired, total=False):
    differentAsset: str  # Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so.


class PredictedFundingRowByVenue(TypedDict, total=False):
    """Per venue (hyperliquid, lighter, binance, bybit, gate; switched-off venues are missing)."""
    hyperliquid: PredictedCell  # Predicted funding of the coin on hyperliquid.
    lighter: PredictedCell  # Predicted funding of the coin on lighter.
    binance: PredictedCell  # Predicted funding of the coin on binance.
    bybit: PredictedCell  # Predicted funding of the coin on bybit.
    gate: PredictedCell  # Predicted funding of the coin on gate.


class PredictedFundingRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    byVenue: PredictedFundingRowByVenue  # Per venue (hyperliquid, lighter, binance, bybit, gate; switched-off venues are missing).
    updatedAt: str  # Newest data time of this item (ISO 8601 UTC).


class _PredictedHistoryCellRequired(TypedDict):
    fundingHourly: float  # Predicted rate per hour, fraction.
    fundingApr: float  # Annualised (hourly × 24 × 365), fraction.
    intervalHours: float  # Funding interval of the venue in hours at this reading.
    nextFundingTime: Optional[str]  # Next settlement of the venue at or after the slot start.


class PredictedHistoryCell(_PredictedHistoryCellRequired, total=False):
    observedAt: Optional[str]  # When the stored reading of the slot was taken (UTC); null on slots stored before 15 December 2026. Sent since API 1.84.0.
    nextFundingTimeSource: Optional[Literal["published", "rolled", "rule"]]  # Where nextFundingTime comes from: published = the venue stated this time; rolled = a stated time that had already passed, moved forward by whole funding intervals; rule = no time stated, the venue settles every full hour by protocol rule. null without a time, and on slots stored before 15 December 2026 unless the time was rolled or follows the rule. Sent since API 1.84.0.


class FundingIntervalChange(TypedDict):
    venue: Literal["hyperliquid", "lighter", "binance", "bybit", "gate"]  # Venue whose funding interval changed.
    coin: str  # Coin.
    oldIntervalHours: float  # Funding interval in hours before the change.
    newIntervalHours: float  # Funding interval in hours after the change.
    lastSeenOld: str  # The last reading with the old interval (UTC).
    firstSeenNew: str  # The first reading with the new interval (UTC). The change happened between lastSeenOld and firstSeenNew.


class PredictedFundingSlotByVenue(TypedDict, total=False):
    """Per venue with a reading in this slot (hyperliquid, lighter, binance, bybit, gate; withheld and switched-off venues are missing). fundingHourly is a fraction per hour, fundingApr the same rate annualised (× 24 × 365), nextFundingTime the next settlement at or after the slot start, observedAt the time of the stored reading, nextFundingTimeSource the origin of nextFundingTime."""
    hyperliquid: PredictedHistoryCell  # Predicted funding of the coin on hyperliquid in this slot.
    lighter: PredictedHistoryCell  # Predicted funding of the coin on lighter in this slot.
    binance: PredictedHistoryCell  # Predicted funding of the coin on binance in this slot.
    bybit: PredictedHistoryCell  # Predicted funding of the coin on bybit in this slot.
    gate: PredictedHistoryCell  # Predicted funding of the coin on gate in this slot.


class PredictedFundingSlot(TypedDict):
    t: str  # Start of the 15-minute slot (UTC); the values are the first reading of the prediction in that slot.
    byVenue: PredictedFundingSlotByVenue  # Per venue with a reading in this slot (hyperliquid, lighter, binance, bybit, gate; withheld and switched-off venues are missing). fundingHourly is a fraction per hour, fundingApr the same rate annualised (× 24 × 365), nextFundingTime the next settlement at or after the slot start, observedAt the time of the stored reading, nextFundingTimeSource the origin of nextFundingTime.


class SentimentInput(TypedDict):
    id: Literal["momentum", "volatility", "funding", "oi", "longShort", "liquidations", "whales"]  # Stable id of the item; on paginated feeds the order key together with ts.
    name: str  # Name of the input, e.g. "Price momentum".
    weight: int  # Fixed weight of the input (of 100).
    status: Literal["ok", "collecting", "missing", "off"]  # ok = counted; collecting = fewer than method.minSamples earlier daily values; missing = no data for the period; off = a source of it is switched off.
    samples: int  # Earlier daily values in the 365-day lookback.
    score: Optional[float]  # 0–100: percentile against its own lookback (volatility inverted); null unless ok.
    points: Optional[float]  # Points this input adds to the total (weight renormalised over the counted inputs); null unless ok.


SentimentLabel = Literal["Extreme fear", "Fear", "Neutral", "Greed", "Extreme greed"]


class SentimentDay(TypedDict):
    day: str  # UTC date of the 00:00 value (YYYY-MM-DD).
    at: str  # 00:00 UTC of that day.
    score: float  # 0–100.
    label: SentimentLabel  # Label of the band the rounded score falls into (method.bands).
    weightUsed: int  # Sum of the weights of the inputs that counted (of 100).


class SentimentCurrent(TypedDict):
    """Current value with its breakdown; null while less than method.minWeight of the weight has enough history."""
    at: str  # Time of the value.
    score: float  # 0–100.
    label: SentimentLabel  # Label of the band the rounded score falls into.
    daily: bool  # true: no fresh intraday value, this is the latest daily value at 00:00 UTC.
    weightUsed: int  # Sum of the weights of the inputs that counted (of 100; at least method.minWeight).
    components: List[SentimentInput]  # Affected parts of the service.


SentimentMethodBandsItem = TypedDict("SentimentMethodBandsItem", {"from": int, "to": int, "label": SentimentLabel}, total=False)


class SentimentMethod(TypedDict):
    """The fixed rules of the index (/historical-data#sentiment)."""
    lookbackDays: int  # Days of daily values every input is ranked against.
    minSamples: int  # Earlier daily values an input needs before it counts.
    minWeight: int  # Minimum weight (of 100) of the counted inputs for a value.
    bands: List[SentimentMethodBandsItem]  # Label bands on the rounded score.


class Sentiment(TypedDict):
    name: str  # Always "Blockmetric Sentiment".
    current: Optional[SentimentCurrent]  # Current value with its breakdown; null while less than method.minWeight of the weight has enough history.
    history: List[SentimentDay]  # Daily values at 00:00 UTC, oldest first; days without a score are left out.
    firstDay: Optional[str]  # First day with a score.
    method: SentimentMethod  # The fixed rules of the index (/historical-data#sentiment).


class SpreadLeg(TypedDict):
    venue: Venue
    fundingApr: Optional[float]  # Annualised funding, fraction; null for an exchange whose raw rates are withheld (meta.restricted).
    intervalHours: Optional[float]  # Funding interval in hours (null when unknown).
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest on this venue in its own counting; null when unknown or withheld (USD).


class FundingSpreadRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    basis: Literal["current", "predicted"]  # current = the venues’ rates now, predicted = predicted next rates.
    high: SpreadLeg  # The venue with the highest annualised funding of the coin.
    low: SpreadLeg  # The venue with the lowest annualised funding of the coin.
    spreadApr: float  # high − low, annualised fraction.
    spreadDaily: float  # Spread per day (spreadApr / 365), fraction.
    minOpenInterestUsd: Optional[float]  # Smaller openInterestUsd of the two legs; null when a leg is withheld (USD).
    venues: int  # Venues with a rate for this coin.
    updatedAt: str  # Newest data time of this item (ISO 8601 UTC).


class MovementFrom(TypedDict):
    """Start of the window (ISO 8601 UTC) or the sending side of a movement."""
    address: Optional[str]  # Wallet or contract address (EVM lowercase 0x…, or Bitcoin).
    label: Optional[str]  # Label with a cited source, else null (no sourced label).
    url: Optional[str]  # Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none.


class MovementTo(TypedDict):
    """End of the window (ISO 8601 UTC) or the receiving side of a movement."""
    address: Optional[str]  # Wallet or contract address (EVM lowercase 0x…, or Bitcoin).
    label: Optional[str]  # Display label: a label with a cited source, else the self-chosen leaderboard name (unverified).
    url: Optional[str]  # Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none.


Movement = TypedDict("Movement", {"id": str, "ts": str, "type": Literal["transfer", "exchange_in", "exchange_out", "exchange_exchange", "mint", "burn", "bridge", "dex_buy", "dex_sell", "perp_position", "big_trade"], "chain": str, "asset": str, "amount": Optional[float], "usd": Optional[float], "priceSource": Optional[str], "title": str, "context": Optional[str], "from": Optional[MovementFrom], "to": Optional[MovementTo], "txUrl": Optional[str], "details": Dict[str, str]}, total=False)


class ExchangeFlowsRowsItem(TypedDict):
    exchange: str  # Exchange name (as labelled from its own proof-of-reserves addresses).
    asset: str  # Asset symbol (stablecoins, ETH, BTC …).
    chains: List[str]  # Chains involved.
    inUsd: float  # Inflow (USD).
    outUsd: float  # Outflow (USD).
    netUsd: float  # In − out (USD).
    inAmount: float  # Units of the asset that flowed in (priced and unpriced).
    outAmount: float  # Units of the asset that flowed out.
    inCount: int  # Transfers in.
    outCount: int  # Transfers out.
    unpricedInCount: int  # Transfers in without a fresh price (not in any USD figure).
    unpricedOutCount: int  # Transfers out without a fresh price.
    unpricedInAmount: float  # Units of the unpriced inflows.
    unpricedOutAmount: float  # Units of the unpriced outflows.


class ExchangeFlowsByExchangeItem(TypedDict):
    exchange: str  # Exchange name (as labelled from its own proof-of-reserves addresses).
    inUsd: float  # Inflow (USD).
    outUsd: float  # Outflow (USD).
    netUsd: float  # In − out (USD).


class ExchangeFlows(TypedDict):
    windowHours: int  # Window in hours.
    since: str  # Start of the window (full hour).
    rows: List[ExchangeFlowsRowsItem]  # The rows of this view.
    byExchange: List[ExchangeFlowsByExchangeItem]  # Totals per exchange over all assets (priced transfers only).
    coverageFrom: Optional[str]  # First hour with data.
    updatedAt: Optional[str]  # Latest hour with data.


class LivePrice(TypedDict):
    coin: str  # The market under its Hyperliquid name (BTC, kPEPE); builder-deployed markets as dex:COIN.
    venue: Literal["hyperliquid"]  # Venue of the trade.
    price: float  # Price of the latest trade, as the venue reports it.
    ts: str  # Time of that trade.
    ageSec: int  # Seconds since the trade when answered.
    stale: bool  # true when the trade is older than 2 minutes or the live feed has not been refreshed for 20 seconds.


class TapePrint(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    venue: FlowVenue
    market: Literal["perp", "spot"]  # perp = perpetual futures, spot = spot market.
    side: Literal["buy", "sell"]  # Side of the taker.
    px: float  # Volume-weighted price of the print.
    usd: float  # Print size (USD).
    fills: int  # Trades merged into the print.
    taker: Optional[str]  # Hyperliquid address, lowercase.
    whale: bool  # The taker is a tracked Hyperliquid whale.


class TickTradeText(TypedDict, total=False):
    """Lighter only, since 1.98.0: the stored decimal text of px, sz or usd where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. The trades_lighter day files hold the same text."""
    px: str  # Stored decimal text of px.
    sz: str  # Stored decimal text of sz.
    usd: str  # Stored decimal text of usd.


class _TickTradeRequired(TypedDict):
    id: int  # Arrival number (rising across the store): the row id and the forward-polling position (after).
    ts: str  # Time of the event (ISO 8601 UTC).
    receivedAt: Optional[str]  # When our live feed received the trade; null for a trade taken from the fill record alone.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    market: Literal["perp", "hip3", "spot"]  # perp = perpetual futures, spot = spot market.
    dex: Optional[str]  # HIP-3 dex of the market (the part before the colon).
    side: Literal["buy", "sell"]  # Side of the taker.
    px: float  # Trade price, exactly as reported.
    sz: float  # Trade size in coins, exactly as reported.
    usd: float  # Computed by us: px × sz; Hyperliquid to 15 significant digits (the float noise of the product removed, every digit of the two reported values kept), Lighter decimal-exact (USD).
    tid: int  # Trade id (Hyperliquid: unique per coin; Lighter: unique over all markets).
    hash: Optional[str]  # Transaction hash (Hyperliquid: of the taker order).
    buyer: Optional[str]  # Hyperliquid address, lowercase.
    seller: Optional[str]  # Hyperliquid address, lowercase.
    block: Optional[int]  # Block number (Hyperliquid block, Lighter block height); null until the fill record hour (Hyperliquid) or the closed day (Lighter, unless the live feed sent it) is in.
    liquidation: Optional[bool]  # Either side was a liquidation fill; null until the fill record hour is in. Lighter: the trade type is liquidation.
    venue: Literal["hyperliquid", "lighter"]  # Venue of the trade (the venue parameter; since 1.88.0).
    type: Optional[str]  # Lighter trade type: trade | liquidation | deleverage | market-settlement; null for Hyperliquid (since 1.88.0).


class TickTrade(_TickTradeRequired, total=False):
    text: TickTradeText  # Lighter only, since 1.98.0: the stored decimal text of px, sz or usd where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. The trades_lighter day files hold the same text.


class _OrderbookDepthPointsItemRequired(TypedDict):
    venue: BookVenueName
    t: str  # Slot start: the minute (stepMinutes 1) or the start of the step.
    at: str  # Exact time of the stored book the point is from.
    mid: float  # (best bid + best ask) / 2 of that book.
    bid05: float  # Bids within 0.5 % below the mid (USD).
    ask05: float  # Asks within 0.5 % above the mid (USD).
    bid1: float  # Bids within 1 % below the mid (USD).
    ask1: float  # Asks within 1 % above the mid (USD).
    bid2: float  # Bids within 2 % below the mid (USD).
    ask2: float  # Asks within 2 % above the mid (USD).


class OrderbookDepthPointsItem(_OrderbookDepthPointsItemRequired, total=False):
    partial: List[Literal["bid05", "ask05", "bid1", "ask1", "bid2", "ask2"]]  # Present when the book ends before a band edge: the fields that hold the depth up to the edge of the book, a lower bound.


OrderbookDepthGapsItem = TypedDict("OrderbookDepthGapsItem", {"venue": BookVenueName, "reason": Literal["no_book", "sequence_gap", "crossed"], "from": str, "to": Optional[str]}, total=False)


OrderbookDepth = TypedDict("OrderbookDepth", {"coin": str, "from": str, "to": str, "stepMinutes": int, "bands": List[float], "venues": List[BookVenueName], "points": List[OrderbookDepthPointsItem], "gaps": List[OrderbookDepthGapsItem]}, total=False)


class TickCandlesCandlesItem(TypedDict):
    t: str  # Interval start (UTC).
    open: float  # Price of the first trade of the interval, exactly as reported.
    high: float  # Highest trade price, exactly as reported.
    low: float  # Lowest trade price, exactly as reported.
    close: float  # Price of the last trade of the interval, exactly as reported.
    volume: float  # Coins traded (Σ sz, summed exactly).
    quoteVolume: float  # Σ px × sz in the quote currency (USDC on almost every market), summed exactly.
    vwap: float  # Volume-weighted average price: volumeUsd / volume.
    trades: int  # Trades in the interval.
    buyVolume: float  # Coins bought by takers (sell side = volume − buyVolume).
    buyQuoteVolume: float  # Σ px × sz of the trades with a buying taker.
    firstTradeAt: str  # Exchange time of the first trade.
    lastTradeAt: str  # Exchange time of the last trade.


TickCandles = TypedDict("TickCandles", {"coin": str, "market": Literal["perp", "hip3", "spot"], "dex": Optional[str], "tf": Literal["1s", "5s", "15s", "30s", "1m"], "from": str, "to": str, "candles": List[TickCandlesCandlesItem]}, total=False)


class _EventEnvelopeDataRequired(TypedDict):
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["whale_open", "whale_close", "whale_liquidated", "big_liquidation", "liq_cascade", "funding_extreme", "funding_flip", "oi_spike", "hack", "depeg", "tvl_drop", "cex_outflow", "whale_near_liq", "record", "smart_money", "hl_market_change", "hl_manipulation", "hl_adl", "oracle_deviation", "vault_drawdown", "liq_extreme", "protocol_outflow", "incident", "unusual_outflow", "big_transfer", "stablecoin_mint", "stablecoin_burn", "dex_whale_trade", "risk_wallet_move", "risk_wallet_listed", "market_change", "test"]  # Kind of the item (enum of this field).
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Any  # Kind-specific details or null.
    source: Optional[str]  # Data source id or name of this item.


class EventEnvelopeData(_EventEnvelopeDataRequired, total=False):
    """One item of GET /radar/events."""
    truncated: bool  # true when an oversized event was shortened. Fetch it via GET /radar/events.


class _EventEnvelopeRequired(TypedDict):
    id: str  # "evt_<radar event id>": identical on retries; deduplicate on it.
    type: Literal["whale_open", "whale_close", "whale_liquidated", "big_liquidation", "liq_cascade", "funding_extreme", "funding_flip", "oi_spike", "hack", "depeg", "tvl_drop", "cex_outflow", "whale_near_liq", "record", "smart_money", "hl_market_change", "hl_manipulation", "hl_adl", "oracle_deviation", "vault_drawdown", "liq_extreme", "protocol_outflow", "incident", "unusual_outflow", "big_transfer", "stablecoin_mint", "stablecoin_burn", "dex_whale_trade", "risk_wallet_move", "risk_wallet_listed", "market_change", "test"]  # Event kind or "test".
    created: int  # Unix seconds of the event.
    data: EventEnvelopeData  # One item of GET /radar/events.


class EventEnvelope(_EventEnvelopeRequired, total=False):
    """Body of webhook deliveries and `data:` of stream events."""
    createdAt: str  # The same moment as `created`, ISO 8601 UTC to the millisecond as stored (API 1.14.0; to the millisecond since 1.98.0, before cut to the second; absent only on retries of older deliveries).


class MeKey(TypedDict):
    """The calling key; null with keyless access."""
    masked: str  # Prefix and last 4 characters (bm_live_…ABCD), never the key.
    name: Optional[str]  # Your label of the key.
    createdAt: str  # Created.
    expiresAt: Optional[str]  # Expiry; null = none.
    lastUsedAt: Optional[str]  # Last request with the key (updated at most once a minute).
    scopes: List[Literal["api", "node"]]  # api = this data API, node = the node gateway.
    ipAllowlist: List[str]  # CIDR ranges the key is limited to; empty = any address.
    allowedOrigins: List[str]  # Browser origins that may use the key; empty = server use only.


class MeLimits(TypedDict):
    """Limits of the plan."""
    perMinute: int  # Requests per minute (account, all keys).
    perDay: int  # Requests per UTC day.
    webhookEndpoints: int  # Webhook endpoints the plan includes.
    streams: int  # Concurrent live streams the plan includes.


class MeUsage(TypedDict):
    """Requests of the account in the current minute and UTC day (this request is not counted)."""
    minute: Optional[UsageWindow]  # The current one-minute window; null when unknown.
    day: Optional[UsageWindow]  # The current UTC day; null when unknown.


class MeOverage(TypedDict):
    """Requests beyond the daily limit (billed per 1,000 calls up to the monthly cap)."""
    available: bool  # The plan can bill requests beyond the daily limit (Business).
    enabled: bool  # Overage is switched on for the account.
    capUsd: Optional[float]  # Monthly cap of the overage cost in USD.
    pricePer1kUsd: Optional[float]  # Price per 1,000 calls beyond the daily limit in USD.
    monthCalls: int  # Calls billed as overage this UTC month.
    monthCostUsd: float  # Overage cost this UTC month (USD).


class MeAccess(TypedDict):
    """Data scope of the plan."""
    historyDays: int  # Days of history the plan reads.
    delayMinutes: int  # Feed delay in minutes (0 = real time).
    heatmapTimeframes: List[Literal["1m", "5m", "15m", "1h", "4h", "12h", "1d"]]  # Heatmap intervals of the plan.
    liqMapCoins: Optional[int]  # Coins with liquidation levels now (top by open interest); null = every coin.
    commercial: bool  # Whether the licence allows commercial use (see meta.license).


class Me(TypedDict):
    keyless: bool  # true = keyless access (X-Blockmetric-Access: public).
    key: Optional[MeKey]  # The calling key; null with keyless access.
    plan: Plan
    limits: MeLimits  # Limits of the plan.
    usage: MeUsage  # Requests of the account in the current minute and UTC day (this request is not counted).
    overage: MeOverage  # Requests beyond the daily limit (billed per 1,000 calls up to the monthly cap).
    access: MeAccess  # Data scope of the plan.
    restrictedVenues: List[Literal["binance", "bybit", "gate", "htx", "kucoin", "aster", "bitget"]]  # Exchanges whose raw rows the API withholds.


class UsageWindow(TypedDict):
    limit: int  # Requests allowed in the window.
    used: int  # Requests used.
    remaining: int  # Requests left.
    resetsAt: str  # When the window resets.


class _RadarEventDataWhaleRealizedRequired(TypedDict):
    realizedPnl: float  # Sum of closedPnl minus the fees of the closing fills, before funding (USD).
    feesUsd: float  # Fees of the closing fills only (opening fees of the position not included; negative = rebate) (USD).
    exitPx: float  # Size-weighted price of the closing fills.
    closedSz: float  # Closed size in coins (sum of the closing fills).
    heldMs: Optional[int]  # Holding time in ms from the open to the last closing fill, only when exact; null when the open is known as a window between two reads (see heldMinMs / heldMaxMs).
    basis: Literal["realized_fills_after_fees"]  # How realizedPnl is computed (closing fills, closing fees, before funding).


class RadarEventDataWhaleRealized(_RadarEventDataWhaleRealizedRequired, total=False):
    """close / decrease once the closing fills confirm it (absent before): the exact realized figures."""
    closedPnl: float  # Sum of closedPnl of the closing fills (USD).
    fills: int  # Number of closing fills.
    lastFillTime: str  # Time of the last closing fill.
    entryPx: Optional[float]  # Entry price Hyperliquid reported at the read before the close.
    heldMinMs: Optional[int]  # Shortest possible holding time in ms (the open happened between two reads).
    heldMaxMs: Optional[int]  # Longest possible holding time in ms.
    held: Optional[str]  # Holding time as text (e.g. 37h), only where both bounds give the same text.
    funding: Literal["not_included"]  # Funding is not in the fills: realizedPnl is before funding.


class RadarEventDataWhale(TypedDict, total=False):
    """data of whale_open (open, increase, flip), whale_close (close, decrease) and whale_liquidated: one position change of a tracked Hyperliquid wallet between two reads. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    venue: str  # hyperliquid.
    address: str  # Wallet address, lowercase.
    label: Optional[str]  # Display label (a label with a cited source, else the cleaned self-chosen leaderboard name), or null.
    accountValue: Optional[float]  # Account value at the read (USD).
    action: Literal["open", "increase", "flip", "close", "decrease", "liquidated"]  # The position change behind the event.
    side: Optional[Literal["long", "short"]]  # long or short, null when not reported.
    prevSide: Optional[Literal["long", "short"]]  # Side before the change, null when there was no position.
    usd: float  # Amount the event is judged by (USD): the new notional for a flip, else the absolute change; liquidated: the notional of the liquidation fills.
    usdDelta: Optional[float]  # Signed change of the notional (USD).
    sizeDelta: Optional[float]  # Signed change of the size in coins.
    size: Optional[float]  # Size after the change in coins.
    prevSize: Optional[float]  # Size before the change in coins.
    positionUsd: Optional[float]  # Notional after the change (USD).
    prevPositionUsd: Optional[float]  # Notional before the change (USD).
    price: Optional[float]  # Mark at the read, or the size-weighted price of the liquidation fills.
    entryPx: Optional[float]  # Entry price of the position.
    liqPx: Optional[float]  # Liquidation price Hyperliquid reported.
    leverage: Optional[float]  # Leverage set for the market as Hyperliquid reports it (the cap of the margin, see leverageType), not notional ÷ account value.
    leverageType: Optional[str]  # cross | isolated.
    pnlUsd: Optional[float]  # close / decrease: the realized PnL of the closing fills after their own fees (closing fees only, opening fees not included), before funding, once confirmed, null until then; liquidated: the closed PnL of the liquidation fills; events before 21.12.2026 may carry the unrealised PnL at the read before (USD).
    pnlBasis: Optional[Literal["realized_fills_after_fees", "closed_pnl_fills", "unrealized_last_poll"]]  # What pnlUsd is: realized_fills_after_fees = sum of closedPnl minus the fees of the closing fills only (before funding); closed_pnl_fills = closedPnl of the liquidation fills; unrealized_last_poll = older events only.
    realized: RadarEventDataWhaleRealized  # close / decrease once the closing fills confirm it (absent before): the exact realized figures.
    prevPolledAt: Optional[str]  # Read before the change.
    polledAt: str  # Read that saw the change.
    confirmed: bool  # true: confirmed by Hyperliquid liquidation fills of the wallet.
    liquidation: Dict[str, Any]  # whale_liquidated: the confirming liquidation fills (fills, sz, usd, px, time, hash, method, markPx, closedPnl).
    partial: bool  # true: a partial liquidation, the position shrank.
    basis: str  # trades_stream: the change was seen in the wallet fills and confirmed by the read.
    markMin: Optional[float]  # Lowest mark sampled between the two reads.
    markMax: Optional[float]  # Highest mark sampled between the two reads.
    positionEventId: Optional[int]  # id of the matching item of GET /whales/feed.


class RadarEventDataBigLiquidation(TypedDict, total=False):
    """data of big_liquidation: one liquidation order a venue reported. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    venue: Venue  # Venue that reported the liquidation.
    side: Optional[Literal["long", "short"]]  # Side of the liquidated position.
    usd: Optional[float]  # Notional of the order (USD).
    price: Optional[float]  # Price of the order.
    qty: Optional[float]  # Size in coins.
    sourceId: str  # The venue order id we stored.


class RadarEventDataLiqCascade(TypedDict, total=False):
    """data of liq_cascade: liquidations of one coin across venues within a short window. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    usd: float  # Sum of the liquidations in the window (USD).
    longUsd: float  # Long liquidations (USD).
    shortUsd: float  # Short liquidations (USD).
    count: int  # Liquidations in the window.
    windowMinutes: int  # Window length in minutes.
    byVenue: Dict[str, float]  # USD per venue (a withheld exchange is left out, its amount stays in the sums only where it cannot be read back).
    firstTs: str  # First liquidation of the window.
    lastTs: str  # Last liquidation of the window.
    venues: List[str]  # Venues in the window, when the amounts are withheld.
    incompleteVenues: List[str]  # Venues whose full record for the window was not in yet. The event is updated in place, with the same id, once it is.


class RadarEventDataFunding(TypedDict, total=False):
    """data of funding_extreme and funding_flip: the funding of one coin on one venue. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    venue: Venue  # Venue of the funding rate.
    fundingApr: Optional[float]  # Annualised funding, fraction.
    prevFundingApr: Optional[float]  # funding_flip: the annualised funding before the flip, fraction.
    fundingHourly: Optional[float]  # Funding per hour, fraction.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest of the market in the exchange’s own counting (USD).
    mark: Optional[float]  # Mark price.


class RadarEventDataOiSpike(TypedDict, total=False):
    """data of oi_spike: open interest of one coin on one venue rose fast, measured in coins. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    venue: Venue  # Venue of the open interest.
    change: float  # Change in coins from the lowest value of the window, fraction (0.2 = +20 %).
    direction: Literal["up", "down"]  # Direction only, while the exchange figures are withheld.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest now in the exchange’s own counting (USD).
    prevOpenInterestUsd: Optional[float]  # Open interest at the start of the window in the exchange’s own counting (USD).
    openInterestCoins: float  # Open interest now in coins: the open interest in USD divided by the mark at that read.
    prevOpenInterestCoins: float  # Open interest at the start of the window in coins (USD divided by the mark).
    windowMinutes: int  # Minutes from the lowest value to now.
    sinceTs: str  # Time of the lowest value.


class RadarEventDataDepeg(TypedDict, total=False):
    """data of depeg: a stablecoin away from $1 on consecutive price checks, its deepening and its recovery. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    name: str  # Stablecoin.
    symbol: str  # Stablecoin symbol.
    price: float  # Price in USD.
    deviation: float  # price − 1, fraction.
    change: float  # The same as deviation.
    priceTs: str  # Time of the price.
    phase: Literal["depeg", "deepened", "recovered"]  # depeg = first report, deepened = a higher severity, recovered = back near $1.
    depegSince: Optional[str]  # deepened / recovered: when the depeg was first reported.


class RadarEventDataTvlDrop(TypedDict, total=False):
    """data of tvl_drop: a fast fall of the TVL of a protocol (possible: TVL also moves with data changes). Every field is optional (older events, withheld exchange figures); further fields may be added."""
    name: str  # Protocol.
    slug: str  # Protocol id.
    category: Optional[str]  # Protocol category.
    tvlUsd: float  # TVL now (USD).
    prevTvlUsd: float  # Highest TVL of the window (USD).
    change: float  # Change from the highest value, fraction.
    windowMinutes: int  # Minutes from the highest value to now.
    possibleMethodologyChange: bool  # true: chains are missing from the new breakdown, likely a data change.
    missingChains: List[str]  # Chains missing from the new breakdown.
    sinceTs: str  # Time of the highest value.


class RadarEventDataCexOutflow(TypedDict, total=False):
    """data of cex_outflow: net outflow of the tracked wallets of one exchange, valued at current prices. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    name: str  # Exchange.
    usd: float  # Net outflow (USD).
    change: float  # Outflow / earlier balance, negative fraction.
    prevUsd: float  # Earlier balance of the tracked wallets (USD).
    byAsset: Dict[str, float]  # Signed flow per asset in USD.
    wallets: int  # Tracked wallets of the exchange.
    windowMinutes: int  # Window in minutes.
    sinceTs: str  # Start of the window.
    chain: str  # Chain of the balances.


class RadarEventDataIncidentAmountReportedItem(TypedDict):
    usd: float  # The value the source states, exactly as stated (USD).
    text: str  # The figure in the source’s own wording, e.g. "about $5.71 million".
    approximate: bool  # true: the wording marks the figure as approximate ("about", "~", "roughly").
    source: str  # Organisation of the linked report (the outlet, the security firm, the project).
    statedBy: Optional[str]  # The party the linked report names as the origin of the figure, null when it is the report’s own count.
    sourceType: Literal["project", "firm", "outlet", "authority"]  # Kind of the linked report.
    url: str  # The linked report that states the figure.
    date: Optional[str]  # UTC day of the report (YYYY-MM-DD): the day of an X post, else the day we linked it.


RadarEventDataIncidentChangesItem = TypedDict("RadarEventDataIncidentChangesItem", {"field": str, "from": Optional[str], "to": Optional[str]}, total=False)


class RadarEventDataIncident(TypedDict, total=False):
    """data of incident: a curated security incident (our own write-up with primary sources), or with update true one meaningful update of it. Every field is optional (older events, withheld exchange figures); further fields may be added."""
    incidentId: int  # Curated incident id (GET /security/incidents, id inc_<incidentId>).
    protocol: str  # Affected protocol or project.
    name: str  # Affected protocol or project. Deprecated: use protocol (same value).
    date: str  # UTC day of the incident (YYYY-MM-DD).
    type: str  # Incident type (exploit, oracle_manipulation, …).
    chains: List[str]  # Chains involved.
    amountUsd: Optional[float]  # Confirmed loss (a primary source we read, or our own on-chain sum); null without one, also when a figure is reported but not confirmed (USD).
    usd: Optional[float]  # Confirmed loss (USD). Deprecated: use amountUsd (same value).
    amountStatus: Literal["confirmed", "reported", "none"]  # confirmed: amountUsd is set. reported: a named party states a figure that we link and did not read ourselves. none: no figure.
    amountReportedUsd: Optional[float]  # Present with amountStatus "reported": the reported, not confirmed loss when every source states the same value, else null (USD).
    amountReportedMinUsd: Optional[float]  # Present with amountStatus "reported": lowest reported figure (USD).
    amountReportedMaxUsd: Optional[float]  # Present with amountStatus "reported": highest reported figure (USD).
    amountReportedText: Optional[str]  # Present with amountStatus "reported": the figure in the sources’ own wording, a range when they differ.
    amountReported: List[RadarEventDataIncidentAmountReportedItem]  # Present with amountStatus "reported": every reported figure with its source.
    amountText: Optional[str]  # The loss as the primary source words it, when it gives no single USD figure.
    recoveredUsd: Optional[float]  # Recovered or frozen amount (USD).
    status: str  # unknown | ongoing | funds_frozen | partially_recovered | recovered | not_recovered | resolved.
    sourceUrl: Optional[str]  # Primary source of the amount.
    historical: bool  # true: the event is a record, not news, and is never alerted, posted, webhooked or streamed: a seeded incident from before our live curation, or a quietly listed entry (quiet true).
    quiet: bool  # true: a quietly listed database entry (below the size bar of alerts, or filed from research after the fact). Present with historical true; the record keeps its own publication time.
    update: bool  # true: this event is an update of the incident (the incident itself is the event with the same incidentId and no update).
    updateId: int  # Update: id of the update in the incident history.
    updateOf: Optional[int]  # Update: id of the radar event of the incident.
    reasons: List[str]  # Update: why it is meaningful: amount, recovered, status, postmortem, attribution, or a linked agency release.
    changes: List[RadarEventDataIncidentChangesItem]  # Update: every field that changed.


class RadarEventWhaleOpen(TypedDict):
    """A radar event of kind whale_open with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["whale_open"]  # Always whale_open.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataWhale]  # Details of whale_open (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventWhaleClose(TypedDict):
    """A radar event of kind whale_close with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["whale_close"]  # Always whale_close.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataWhale]  # Details of whale_close (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventWhaleLiquidated(TypedDict):
    """A radar event of kind whale_liquidated with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["whale_liquidated"]  # Always whale_liquidated.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataWhale]  # Details of whale_liquidated (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventBigLiquidation(TypedDict):
    """A radar event of kind big_liquidation with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["big_liquidation"]  # Always big_liquidation.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataBigLiquidation]  # Details of big_liquidation (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventLiqCascade(TypedDict):
    """A radar event of kind liq_cascade with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["liq_cascade"]  # Always liq_cascade.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataLiqCascade]  # Details of liq_cascade (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventFundingExtreme(TypedDict):
    """A radar event of kind funding_extreme with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["funding_extreme"]  # Always funding_extreme.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataFunding]  # Details of funding_extreme (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventFundingFlip(TypedDict):
    """A radar event of kind funding_flip with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["funding_flip"]  # Always funding_flip.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataFunding]  # Details of funding_flip (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventOiSpike(TypedDict):
    """A radar event of kind oi_spike with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["oi_spike"]  # Always oi_spike.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataOiSpike]  # Details of oi_spike (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventDepeg(TypedDict):
    """A radar event of kind depeg with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["depeg"]  # Always depeg.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataDepeg]  # Details of depeg (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventTvlDrop(TypedDict):
    """A radar event of kind tvl_drop with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["tvl_drop"]  # Always tvl_drop.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataTvlDrop]  # Details of tvl_drop (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventCexOutflow(TypedDict):
    """A radar event of kind cex_outflow with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["cex_outflow"]  # Always cex_outflow.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataCexOutflow]  # Details of cex_outflow (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventIncident(TypedDict):
    """A radar event of kind incident with its typed data."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["incident"]  # Always incident.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Optional[RadarEventDataIncident]  # Details of incident (null when an oversized webhook body was shortened).
    source: Optional[str]  # Data source id of the event (for example radar).


class RadarEventOther(TypedDict):
    """A radar event of a kind without a data schema here; data stays open."""
    id: int  # Stable id of the item; on paginated feeds the order key together with ts.
    ts: str  # Time of the event (ISO 8601 UTC).
    kind: Literal["hack", "whale_near_liq", "record", "smart_money", "hl_market_change", "hl_manipulation", "hl_adl", "oracle_deviation", "vault_drawdown", "liq_extreme", "protocol_outflow", "unusual_outflow", "big_transfer", "stablecoin_mint", "stablecoin_burn", "dex_whale_trade", "risk_wallet_move", "risk_wallet_listed", "market_change"]  # A kind without its own data schema.
    severity: Severity
    coin: Optional[str]  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    title: str  # One-line factual title in our own words.
    body: Optional[str]  # Details in our own words, or null.
    data: Any  # Kind-specific details (JSON) or null: no fixed schema for these kinds yet.
    source: Optional[str]  # Data source id of the event (for example radar).


RadarEventTyped = Union[RadarEventWhaleOpen, RadarEventWhaleClose, RadarEventWhaleLiquidated, RadarEventBigLiquidation, RadarEventLiqCascade, RadarEventFundingExtreme, RadarEventFundingFlip, RadarEventOiSpike, RadarEventDepeg, RadarEventTvlDrop, RadarEventCexOutflow, RadarEventIncident, RadarEventOther]


class SpotPerpSpot(TypedDict):
    """Spot taker flow of the exchanges whose spot trades are recorded (empty venues: none for this coin)."""
    venues: List[str]  # Venues summed on this side.
    buyUsd: float  # Taker buys over the common bars (USD).
    sellUsd: float  # Taker sells over the common bars (USD).
    delta: float  # buyUsd - sellUsd (USD).


class SpotPerpPerp(TypedDict):
    """Perpetual taker flow of every venue served."""
    venues: List[str]  # Venues summed on this side.
    buyUsd: float  # Taker buys over the common bars (USD).
    sellUsd: float  # Taker sells over the common bars (USD).
    delta: float  # buyUsd - sellUsd (USD).


class SpotPerpPerpSameVenue(TypedDict):
    """Perpetual taker flow of the spot venues alone (same exchange, like for like)."""
    venues: List[str]  # Venues summed on this side.
    buyUsd: float  # Taker buys over the common bars (USD).
    sellUsd: float  # Taker sells over the common bars (USD).
    delta: float  # buyUsd - sellUsd (USD).


class SpotPerpPointsItem(TypedDict):
    t: str  # Bar start.
    spotCvd: float  # Cumulative spot taker delta (USD).
    perpCvd: float  # Cumulative perp taker delta, every venue (USD).
    perpSameVenueCvd: float  # Cumulative perp taker delta of the spot venues (USD).


SpotPerp = TypedDict("SpotPerp", {"coin": str, "hours": int, "stepMinutes": int, "from": str, "to": str, "spot": SpotPerpSpot, "perp": SpotPerpPerp, "perpSameVenue": SpotPerpPerpSameVenue, "spotShare": Optional[float], "reading": Optional[Literal["aligned", "diverging", "flat"]], "larger": Optional[Literal["spot", "perp"]], "bars": int, "summary": Optional[str], "points": List[SpotPerpPointsItem]}, total=False)


class BasisNowItem(TypedDict):
    venue: str  # Trading venue the row comes from.
    mark: float  # Mark price of the perpetual.
    index: float  # The venue's reference price: Hyperliquid's oracle price, an exchange's index price.
    basis: float  # (mark - index) ÷ index, fraction.
    updatedAt: str  # Time of the market reading.


class BasisSeriesItemStats(TypedDict):
    """Over the points of the series; null without points."""
    mean: float  # Mean basis (fraction).
    min: float  # Lowest basis.
    max: float  # Highest basis.
    last: float  # Newest basis.


class BasisSeriesItemPointsItem(TypedDict):
    t: str  # Bucket start.
    perp: float  # Perpetual price (mark or last trade).
    ref: float  # Reference price (oracle or last spot trade).
    basis: float  # (perp - ref) ÷ ref, fraction.


class BasisSeriesItem(TypedDict):
    venue: str  # Trading venue the row comes from.
    kind: Literal["index", "spot"]  # index: the venue's mark against its reference price (Hyperliquid's oracle price, an exchange's index price where stored; API 1.68.0); spot: last perp trade against last spot trade of the same exchange per bucket.
    stats: Optional[BasisSeriesItemStats]  # Over the points of the series; null without points.
    points: List[BasisSeriesItemPointsItem]  # Oldest first; a bucket without both prices is missing.


Basis = TypedDict("Basis", {"coin": str, "hours": int, "tf": Literal["5m", "1h"], "from": str, "to": str, "now": List[BasisNowItem], "series": List[BasisSeriesItem], "termStructure": Any, "termStructureNote": str}, total=False)


class _WhalesVsCrowdRequired(TypedDict):
    coin: str  # Coin, or ALL.
    hours: int  # Window in hours as applied.
    stepMinutes: Literal[5, 60]  # 5: every 5-minute snapshot (windows up to 48 hours); 60: hourly.
    since: Optional[str]  # Oldest cohort snapshot stored for the coin; null when none.
    now: Optional[WhaleCrowdReading]  # Newest counted reading of the last 30 minutes; null when none counted.
    summary: Optional[str]  # One plain sentence of the newest reading.
    oppositeShare: Optional[float]  # Share of the window readings in which the two groups lean opposite ways.
    wideGapShare: Optional[float]  # Share of the window readings with a gap of 20 points or more either way.
    gapMin: Optional[float]  # Lowest gap of the window.
    gapMax: Optional[float]  # Highest gap of the window.
    points: List[WhaleCrowdReading]  # Counted readings, oldest first (a thin snapshot is left out).


class WhalesVsCrowd(_WhalesVsCrowdRequired, total=False):
    to: str  # Window end as asked with to (API 1.98.0); absent when the window ends now. With to, now is the newest counted reading of the 30 minutes before it.


class WhaleCrowdReading(TypedDict):
    t: str  # Time of the cohort snapshot.
    whaleShare: float  # Long share of the tracked accounts worth $10M or more, in USD (fraction).
    whaleLongUsd: float  # Their long notional (USD).
    whaleShortUsd: float  # Their short notional (USD).
    whaleAccounts: int  # Accounts of $10M or more with a position in the coin.
    crowdShare: float  # Long share of the other tracked accounts with a known account value (below $10M), in accounts (fraction).
    crowdLongAccounts: int  # Crowd accounts long.
    crowdShortAccounts: int  # Crowd accounts short.
    gap: float  # whaleShare - crowdShare (fraction points: 0.2 = whales 20 points more long than the crowd).
    whaleLean: Optional[Literal["long", "short"]]  # long from 55 % long, short from 55 % short, null in between.
    crowdLean: Optional[Literal["long", "short"]]  # long from 55 % long, short from 55 % short, null in between.
    opposite: bool  # Both lean, opposite ways.


class FreshWalletsRoute(TypedDict):
    """The bridge route (Hyperliquid Bridge2 on Arbitrum); every route read is in routes."""
    chain: str  # Chain of the bridge.
    contract: str  # Bridge contract address.
    name: str  # Bridge name.


class FreshWalletsRoutesItem(TypedDict):
    id: Literal["bridge2", "cctp"]  # Route id.
    chain: str  # Chain whose contract is read.
    contract: str  # Contract read: the bridge, or the CCTP forwarder on HyperEVM.
    name: str  # Route name.
    since: Optional[str]  # Since when the route is read; null = for the whole window.


class FreshWalletsEventsItemFirstPosition(TypedDict):
    """The earliest opening on Hyperliquid at or after the deposit."""
    at: str  # Time of the opening.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Optional[Literal["long", "short"]]  # Position side (long / short); for trades and orders the side named in the description.
    usd: float  # Notional added (USD).
    price: Optional[float]  # Price of the opening.
    kind: Literal["open", "increase", "flip"]  # Kind of the position event.


class FreshWalletsEventsItem(TypedDict):
    depositAt: str  # Time of the deposit.
    address: str  # Hyperliquid address, lowercase.
    depositUsd: float  # Deposit (USD).
    asset: str  # Deposited asset.
    chain: str  # Chain of tx: arbitrum (bridge) or hyperevm (CCTP: the transaction that minted and credited the deposit).
    tx: str  # Transaction of the deposit.
    route: Literal["bridge2", "cctp"]  # API 1.76.0: route of the deposit.
    sourceChain: Optional[str]  # API 1.76.0: chain the deposit came from (CCTP: where the USDC was burned, e.g. ethereum, arbitrum, solana, base; domain:<n> for a domain we do not name; null = not found).
    firstPosition: FreshWalletsEventsItemFirstPosition  # The earliest opening on Hyperliquid at or after the deposit.
    minutes: int  # Minutes from the deposit to the opening.
    openUsdNow: float  # Open notional of the address now (tracked positions) (USD).
    walletUrl: str  # Wallet page.


FreshWallets = TypedDict("FreshWallets", {"hours": int, "withinHours": int, "from": str, "to": str, "deposits": int, "freshDeposits": int, "depositFloorUsd": float, "depositFloorSince": Optional[str], "route": FreshWalletsRoute, "routes": List[FreshWalletsRoutesItem], "cctpSince": Optional[str], "events": List[FreshWalletsEventsItem]}, total=False)


class PositionsDailyPointsItem(TypedDict):
    day: str  # UTC day (YYYY-MM-DD).
    ts: str  # Time of the snapshot.
    positions: int  # Positions of the coin (or every coin) read within the 24 hours before the snapshot.
    accounts: int  # Accounts holding them.
    longUsd: float  # Long notional (USD).
    shortUsd: float  # Short notional (USD).
    longAccounts: int  # Accounts long.
    shortAccounts: int  # Accounts short.
    longShare: Optional[float]  # longUsd ÷ (longUsd + shortUsd); null without positions.
    storedPositions: int  # Positions of that day stored one by one (from $10,000 notional).


class PositionsDailyPositionsItem(TypedDict):
    account: str  # Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2).
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    side: Literal["long", "short"]  # Position side (long / short); for trades and orders the side named in the description.
    size: float  # Size in coins.
    positionUsd: float  # Notional (USD).
    entryPx: Optional[float]  # Entry price (null where the venue gives none).
    liqPx: Optional[float]  # Liquidation price.
    liqSource: Optional[Literal["reported", "computed"]]  # reported by the venue or computed by us from its margin rules.
    leverage: Optional[float]  # Leverage as the venue gives it: Lighter the leverage set for the market, dYdX open notional ÷ equity of the subaccount, GMX position size ÷ collateral.
    readAt: str  # Last read of the position before the snapshot.


class PositionsDaily(TypedDict):
    venue: Literal["lighter", "lighter_rh", "dydx", "gmx"]  # Trading venue the row comes from.
    coin: str  # Coin, or ALL.
    days: int  # Days asked (UTC days back from today).
    firstDay: Optional[str]  # Oldest stored day of the venue (YYYY-MM-DD); null before any snapshot.
    lastDay: Optional[str]  # Newest stored day of the venue.
    points: List[PositionsDailyPointsItem]  # One point per stored day, oldest first.
    positionsDay: Optional[str]  # The day of positions (the newest day of the window).
    positions: List[PositionsDailyPositionsItem]  # Largest stored positions of positionsDay, largest first.


class PriceSpreadLegBbo(TypedDict):
    """Best bid and offer with size on this venue (the same quote as data.bbo of /orderbook); null where the venue has none or it is not fresh."""
    bidPx: float  # Best bid.
    bidSz: float  # Size at the best bid, coins.
    bidUsd: float  # Size at the best bid (USD).
    askPx: float  # Best ask.
    askSz: float  # Size at the best ask, coins.
    askUsd: float  # Size at the best ask (USD).
    spreadBps: float  # (ask − bid) ÷ mid in basis points.
    source: Literal["stream", "snapshot"]  # Data source id or name of this item.
    ageMs: int  # Age of the quote in ms.


class _PriceSpreadLegRequired(TypedDict):
    venue: str  # Venue id (hyperliquid, lighter, binance, bybit …).
    price: float  # Perp price on this venue, in its quote currency.
    priceKind: Literal["mark", "last", "oracle"]  # mark price; last = last trade where the venue has no mark price; oracle = the venue settlement price (dYdX, GMX).
    quote: Literal["USDT", "USDC", "USD"]  # Quote currency of the venue perps.
    ageSec: int  # Seconds since the price was stored.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest of the market (USD). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026).
    volume24hUsd: Optional[float]  # 24h volume of the market (USD).
    fundingHourly: Optional[float]  # Funding per hour, fraction; null where the venue has none stored.
    bidDepthUsd: Optional[float]  # Resting bids within 1% below the mid of the newest book snapshot; null = no book stored (USD).
    askDepthUsd: Optional[float]  # Resting asks within 1% above the mid of the newest book snapshot; null = no book stored (USD).


class PriceSpreadLeg(_PriceSpreadLegRequired, total=False):
    bbo: Optional[PriceSpreadLegBbo]  # Best bid and offer with size on this venue (the same quote as data.bbo of /orderbook); null where the venue has none or it is not fresh.


class PriceSpreadRow(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    high: PriceSpreadLeg  # Venue with the highest price.
    low: PriceSpreadLeg  # Venue with the lowest price.
    gapPct: float  # (high − low) ÷ low, fraction.
    gapBps: float  # The gap in basis points: gapPct × 10,000, computed by us at full precision.
    sizeUsd: Optional[float]  # Smaller of the bids within 1% on the high venue and the asks within 1% on the low venue; null when one side has no book (USD).
    fundingDiffHourly: Optional[float]  # Funding per hour of the high venue minus the low venue, fraction.
    fundingDiffApr: Optional[float]  # The same difference annualised, fraction.
    sameQuote: bool  # Both venues quote in the same currency (false: part of the gap is the USDT / USD difference).
    status: Literal["ok", "check"]  # check = gap of settings.checkPct or more, never ranked.
    updatedAt: str  # Newest price time of the compared legs.
    legs: List[PriceSpreadLeg]  # Every compared venue of the coin, highest price first.


class PriceSpreadsVenuesItem(TypedDict):
    venue: str  # Trading venue the row comes from.
    markets: int  # Markets with a stored price.
    fresh: int  # Markets compared (fresh and above the size floor).
    stale: int  # Markets with a price older than settings.maxAgeSec.
    thin: int  # Markets below the size floor.
    books: int  # Markets with a book snapshot.
    quote: Literal["USDT", "USDC", "USD"]  # Quote currency of the venue perps.
    priceKind: Literal["mark", "last", "oracle"]  # Which price of the venue is compared.
    newest: Optional[str]  # Newest stored price of the venue.


class PriceSpreadsSettings(TypedDict):
    """Detector settings in force."""
    maxAgeSec: int  # Older prices are never compared.
    minOiUsd: float  # Size floor by open interest (USD).
    minVolumeUsd: float  # Size floor by 24h volume where no open interest is stored (USD).
    checkPct: float  # Gaps at or above this fraction are flagged check.


class PriceSpreadsStablecoinsItemCellsItem(TypedDict):
    source: Literal["onchain", "hyperliquid", "binance", "bybit"]  # onchain = USD reference feed (updates on a 0.1 to 0.5% move or daily); hyperliquid = spot mid against USDC; binance / bybit = middle of best bid and ask.
    where: str  # Chain or venue name.
    quote: str  # What the price is in: USD, USDC or USDT.
    price: float  # Price in the quote currency of the venue (USD / USDT / USDC).
    bid: Optional[float]  # Best bid (exchange spot only).
    ask: Optional[float]  # Best ask (exchange spot only).
    at: str  # Time of the reading.
    stale: bool  # Older than the source freshness rule (not in maxDev).


class PriceSpreadsStablecoinsItem(TypedDict):
    coin: str  # Stablecoin, e.g. USDT, USDC, USDe.
    maxDev: Optional[float]  # Largest |price − 1| over the fresh readings, fraction.
    cells: List[PriceSpreadsStablecoinsItemCellsItem]  # Every reading of the stablecoin, one per source and pair.


class _PriceSpreadsRequired(TypedDict):
    rows: List[PriceSpreadRow]  # Ranked rows after the filters, up to limit.
    total: int  # Rows matching the filters before the plan limit and limit.
    venues: List[PriceSpreadsVenuesItem]  # Per venue: how many markets were compared and how fresh its prices are.
    settings: PriceSpreadsSettings  # Detector settings in force.
    stablecoins: List[PriceSpreadsStablecoinsItem]  # The stablecoin board.


class PriceSpreads(_PriceSpreadsRequired, total=False):
    check: List[PriceSpreadRow]  # Gaps of settings.checkPct or more (check=include only).


class PriceSpreadSide(TypedDict):
    venue: str  # Venue id.
    quote: Literal["USDT", "USDC", "USD"]  # Quote currency of the venue perps.
    priceKind: Literal["mark", "last", "oracle"]  # Which price of the venue is stored: mark; last = last trade where the venue has no mark price; oracle = the venue settlement price (dYdX, GMX).
    comparedNow: bool  # The venue is one of the coin compared venues right now (GET /spreads legs).


class PriceSpreadHistoryStats(TypedDict):
    """gapPct over the window; null without a bucket."""
    buckets: int  # Buckets in the window.
    last: float  # gapPct of the newest bucket.
    median: float  # Median gapPct (the upper one for an even count).
    min: float  # Lowest gapPct.
    max: float  # Highest gapPct.


class PriceSpreadHistoryPointsItem(TypedDict):
    t: str  # Bucket start.
    gapPct: float  # (priceA − priceB) ÷ priceB, signed fraction.
    priceA: float  # Stored price of venue a (its priceKind), exactly as stored.
    priceB: float  # Stored price of venue b (its priceKind), exactly as stored.
    bucketMin: Optional[int]  # Minutes the bucket spans (5 for the recent weeks, 60 before).


PriceSpreadHistory = TypedDict("PriceSpreadHistory", {"coin": str, "a": PriceSpreadSide, "b": PriceSpreadSide, "hours": int, "from": str, "to": str, "sameQuote": bool, "stats": Optional[PriceSpreadHistoryStats], "points": List[PriceSpreadHistoryPointsItem]}, total=False)


class InsuranceAsset(TypedDict):
    asset: str  # Asset the fund holds, e.g. USDT.
    balance: float  # Balance in the asset (no conversion).
    valueUsd: Optional[float]  # The exchange's own USD value; null where it reports none (USD).


class InsuranceFundPoolsItem(TypedDict):
    pool: str  # Pool id as the exchange names it.
    symbols: List[str]  # The exchange's symbols of the pool (empty for a venue-wide fund).
    coins: List[str]  # Coin names of those symbols.
    assets: List[InsuranceAsset]  # Balances of the pool per asset.
    at: str  # Venue time of the pool's newest balance.


class InsuranceFundHistoryPointsItem(TypedDict):
    t: str  # Time of the balance.
    balance: float  # Balance in the asset.
    valueUsd: Optional[float]  # The exchange's own USD value; null where it reports none (USD).


class InsuranceFundHistory(TypedDict):
    """The venue's total of one asset over the window (asset=, default its largest stablecoin)."""
    asset: Optional[str]  # Asset of the series.
    points: List[InsuranceFundHistoryPointsItem]  # Oldest first; stored when the balance changed and at least daily; the first point is the balance at the window start.


class InsuranceFund(TypedDict):
    venue: Literal["binance", "bybit", "gate", "dydx"]  # Trading venue the row comes from.
    at: str  # Venue time of the newest balance.
    assets: List[InsuranceAsset]  # Per asset the sum over the pools of the newest answer, stablecoins first.
    totalUsd: Optional[float]  # Sum of the exchange's own USD values when it reports one for every asset; else null (USD).
    pools: List[InsuranceFundPoolsItem]  # Pools of the newest answer.
    history: InsuranceFundHistory  # The venue's total of one asset over the window (asset=, default its largest stablecoin).


class AdlEvent(TypedDict):
    id: int  # Row id of our store (the keyset position of the pages).
    venue: Literal["lighter", "dydx"]  # Venue that flagged the fill as auto-deleveraging.
    sourceId: str  # The venue's fill or trade id.
    ts: str  # The venue's fill time.
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    market: Optional[str]  # The venue's market id or ticker.
    side: Optional[Literal["long", "short"]]  # Side of the position the ADL closed, where the venue says it (dYdX); null on Lighter.
    price: Optional[float]  # Fill price, exactly as the venue sent it.
    size: Optional[float]  # Fill size in units of the coin.
    usd: Optional[float]  # size × price (USD).
    makerIsAsk: Optional[bool]  # Lighter: the maker side of the trade was the ask; null elsewhere.
    bidAccount: Optional[str]  # Lighter: account index of the bid side; null elsewhere.
    askAccount: Optional[str]  # Lighter: account index of the ask side; null elsewhere.
    takerSizeBefore: Optional[float]  # Lighter: the taker's position size before the trade; null elsewhere.


class AdlRiskState(TypedDict):
    venue: Literal["binance", "bybit"]  # Trading venue the row comes from.
    symbol: str  # The venue's symbol of the market.
    coin: Optional[str]  # Our coin name; null for a symbol without a mapping.
    since: str  # The venue's time of this state; it holds until the next change.
    rating: Optional[str]  # Binance: the venue's ADL risk rating as sent (LOW, MEDIUM, HIGH); null on Bybit.
    poolBalance: Optional[float]  # Bybit: insurance pool balance in quote; null on Binance.
    pnlRatio: Optional[float]  # Bybit: the market's PnL drawdown ratio over the last 8 hours.
    triggerRatio: Optional[float]  # Bybit: the drawdown ratio at which the venue triggers ADL.
    balanceThreshold: Optional[float]  # Bybit: the pool balance above which the drawdown trigger applies.
    stopRatio: Optional[float]  # Bybit: the drawdown ratio at which a running ADL stops.
    quote: Optional[str]  # Bybit: the coin of the insurance pool, e.g. USDT.


class AdlRisk(TypedDict):
    markets: List[AdlRiskState]  # The newest state of every market, riskiest first (Binance by rating, Bybit by pnlRatio − triggerRatio).
    history: Optional[List[AdlRiskState]]  # With venue and symbol: the stored changes of that market in [from, to), oldest first; else null.


class _DexMarketRowRequired(TypedDict):
    coin: str  # Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA).
    t: str  # Start of the 5-minute bucket.
    mark: Optional[float]  # Oracle price (the venue's liquidation reference), not a trade price.
    openInterestOneSideUsd: Optional[float]  # API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD).
    openInterestUsd: Optional[float]  # Open interest as the venue counts it (dYdX one side, GMX long plus short) (USD).
    fundingHourly: Optional[float]  # Funding of the long side per hour, fraction (positive = longs pay).
    fundingLongHourly: Optional[float]  # Funding of the long side per hour, fraction.
    fundingShortHourly: Optional[float]  # Funding of the short side per hour, fraction (dYdX: the same rate as the long side).
    borrowLongHourly: Optional[float]  # GMX borrowing rate of the long side per hour, fraction; null on dYdX.
    borrowShortHourly: Optional[float]  # GMX borrowing rate of the short side per hour, fraction; null on dYdX.
    fundingSettledHourly: Optional[float]  # dYdX: the last settled hourly rate; null on GMX.
    longUsd: Optional[float]  # Long notional (USD).
    shortUsd: Optional[float]  # Short notional (USD).
    longAccounts: Optional[int]  # Accounts long.
    shortAccounts: Optional[int]  # Accounts short.
    longShare: Optional[float]  # longUsd ÷ (longUsd + shortUsd); null without both sides.
    volume24hUsd: Optional[float]  # Traded notional of the last 24 hours as the venue reports it (USD).


class DexMarketRow(_DexMarketRowRequired, total=False):
    volumeHourUsd: Optional[float]  # API 1.72.0: on hourly rows while the venues' own hourly history is loaded, the hour's traded volume from the venue's hourly candles (dYdX usdVolume; GMX Arbitrum pools: the position size their fills changed); null for an hour without one (USD).


class DexMarkets(TypedDict):
    venue: Literal["dydx", "gmx"]  # Trading venue the row comes from.
    coin: Optional[str]  # The market asked for; null for the newest bucket of every market.
    hours: Optional[int]  # Window in hours as applied; null without coin.
    stepMinutes: Literal[5, 60]  # 5: 5-minute buckets; 60: the last bucket of each hour (windows over 7 days).
    rows: List[DexMarketRow]  # Without coin: one row per market (newest bucket, not older than 15 minutes); with coin: oldest first.


class MarketsResponse(TypedDict):
    data: List[Market]
    meta: Meta


class MarketHistoryResponse(TypedDict):
    data: MarketHistory
    meta: Meta


class MarketStressResponse(TypedDict):
    data: Stress
    meta: Meta


class MarketConcentrationResponse(TypedDict):
    data: Concentration
    meta: Meta


class FundingResponse(TypedDict):
    data: List[FundingRow]
    meta: Meta


class FundingHeatmapResponse(TypedDict):
    data: FundingHeatmap
    meta: Meta


class OpenInterestResponse(TypedDict):
    data: OpenInterestByVenue
    meta: Meta


class LiquidationsResponse(TypedDict):
    data: List[Liquidation]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class LiqMapResponse(TypedDict):
    data: LiqMap
    meta: Meta


class TopPositionsResponse(TypedDict):
    data: List[Position]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class WhaleFeedResponse(TypedDict):
    data: List[PositionEvent]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class WalletResponse(TypedDict):
    data: Union[WalletDetail, VenueWalletDetail]  # WalletDetail for Hyperliquid (default), VenueWalletDetail with venue lighter, lighter_rh, dydx or gmx.
    meta: Meta


class WalletHistoryResponse(TypedDict):
    data: WalletHistory
    meta: Meta


class WalletActivityResponse(TypedDict):
    data: WalletActivity
    meta: Meta


class RadarEventsResponse(TypedDict):
    data: List[RadarEvent]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class StatsResponse(TypedDict):
    data: Stats
    meta: Meta


class CoinsResponse(TypedDict):
    data: List[Coin]
    meta: Meta


class HeatmapResponse(TypedDict):
    data: Heatmap
    meta: Meta


class HeatmapOpenInterestResponse(TypedDict):
    data: HeatmapOpenInterest
    meta: Meta


class HeatmapWalletsResponse(TypedDict):
    data: HeatmapWallets
    meta: Meta


class ScoreboardResponse(TypedDict):
    data: Scoreboard
    meta: Meta


class ClusterObservationsResponse(TypedDict):
    data: List[ClusterObservation]
    meta: Meta


class LiquidationSummaryResponse(TypedDict):
    data: LiquidationSummary
    meta: Meta


class LiquidationsByPriceResponse(TypedDict):
    data: LiquidationsByPrice
    meta: Meta


class LongShortResponse(TypedDict):
    data: List[LongShortRow]
    meta: Meta


class LongShortHistoryResponse(TypedDict):
    data: List[LongShortRow]
    meta: Meta


class WhalesResponse(TypedDict):
    data: List[WhaleRow]
    meta: Meta


class CandlesResponse(TypedDict):
    data: Candles
    meta: Meta


class SpotPairsResponse(TypedDict):
    data: List[SpotPair]
    meta: Meta


class WhaleStopsResponse(TypedDict):
    data: WhaleStops
    meta: Meta


class TradersResponse(TypedDict):
    data: Traders
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class WhaleStopsHistoryResponse(TypedDict):
    data: List[StopMapSnapshot]
    meta: Meta


class WhaleOrdersHistoryResponse(TypedDict):
    data: WhaleOrdersHistory
    meta: Meta


class TraderHistoryResponse(TypedDict):
    data: TraderHistory
    meta: Meta


class ContextWindowsResponse(TypedDict):
    data: List[ContextWindow]
    meta: Meta


class SpotPairHistoryResponse(TypedDict):
    data: SpotPairHistory
    meta: Meta


class CohortsResponse(TypedDict):
    data: Cohorts
    meta: Meta


class SmartMoneyResponse(TypedDict):
    data: SmartMoney
    meta: Meta


class OrderbookResponse(TypedDict):
    data: Orderbook
    meta: Meta


class FlowResponse(TypedDict):
    data: Flow
    meta: Meta


class TapeResponse(TypedDict):
    data: List[TapePrint]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class TradesResponse(TypedDict):
    data: List[TickTrade]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class TradeCandlesResponse(TypedDict):
    data: TickCandles
    meta: Meta


class OrderbookDepthResponse(TypedDict):
    data: OrderbookDepth
    meta: Meta


class ScreenerResponse(TypedDict):
    data: List[ScreenerRow]
    meta: Meta


class LiquidationPressureResponse(TypedDict):
    data: List[LiquidationPressureRow]
    meta: Meta


class PredictedFundingResponse(TypedDict):
    data: List[PredictedFundingRow]
    meta: Meta


class PredictedFundingHistoryResponse(TypedDict):
    data: List[PredictedFundingSlot]
    meta: Meta


class FundingIntervalChangesResponse(TypedDict):
    data: List[FundingIntervalChange]
    meta: Meta


class FundingSpreadsResponse(TypedDict):
    data: List[FundingSpreadRow]
    meta: Meta


class SentimentResponse(TypedDict):
    data: Sentiment
    meta: Meta


class SecurityIncidentsResponse(TypedDict):
    data: List[SecurityItem]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class SecurityWalletsResponse(TypedDict):
    data: List[ListedWallet]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class SecurityWalletResponse(TypedDict):
    data: ListedWalletDetail
    meta: Meta


class ReportsResponse(TypedDict):
    data: List[Report]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class ReportResponse(TypedDict):
    data: ReportDetail
    meta: Meta


class MovementsResponse(TypedDict):
    data: List[Movement]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class ExchangeFlowsResponse(TypedDict):
    data: ExchangeFlows
    meta: Meta


class MeResponse(TypedDict):
    data: Me
    meta: Meta


class VaultsResponse(TypedDict):
    data: Vaults
    meta: Meta


class HyperliquidProtocolResponse(TypedDict):
    data: HyperliquidProtocol
    meta: Meta


class CorrelationResponse(TypedDict):
    data: Correlation
    meta: Meta


class PricesResponse(TypedDict):
    data: List[LivePrice]
    meta: Meta


class SpotPerpResponse(TypedDict):
    data: SpotPerp
    meta: Meta


class BasisResponse(TypedDict):
    data: Basis
    meta: Meta


class WhalesVsCrowdResponse(TypedDict):
    data: WhalesVsCrowd
    meta: Meta


class FreshWalletsResponse(TypedDict):
    data: FreshWallets
    meta: Meta


class PositionsDailyResponse(TypedDict):
    data: PositionsDaily
    meta: Meta


class InsuranceFundResponse(TypedDict):
    data: Optional[InsuranceFund]
    meta: Meta


class DexMarketsResponse(TypedDict):
    data: DexMarkets
    meta: Meta


class SpreadsResponse(TypedDict):
    data: PriceSpreads
    meta: Meta


class SpreadHistoryResponse(TypedDict):
    data: PriceSpreadHistory
    meta: Meta


class AdlResponse(TypedDict):
    data: List[AdlEvent]
    meta: Meta  # meta.nextCursor is always present on this endpoint (null on the last page).


class AdlRiskResponse(TypedDict):
    data: AdlRisk
    meta: Meta


class StatusResponseMeta(TypedDict):
    updatedAt: Optional[str]
    source: str


class StatusResponse(TypedDict):
    data: ApiStatus
    meta: StatusResponseMeta


# Every REST operation: SDK method -> path, path parameters, query parameters, pagination.
OPERATIONS: Dict[str, Dict[str, Any]] = {
    "markets": {"operation_id": "getMarkets", "path": "/markets", "path_params": [], "query": ["venue", "coin", "limit", "type", "deployer", "fields", "format"], "paginated": False, "auth": True},
    "market_history": {"operation_id": "getMarketHistory", "path": "/markets/{coin}/history", "path_params": ["coin"], "query": ["venue", "tf", "interval", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "funding": {"operation_id": "getFunding", "path": "/funding", "path_params": [], "query": ["coin", "limit", "fields", "format"], "paginated": False, "auth": True},
    "funding_heatmap": {"operation_id": "getFundingHeatmap", "path": "/funding/heatmap", "path_params": [], "query": ["venue", "days", "coin", "cursor"], "paginated": False, "auth": True},
    "open_interest": {"operation_id": "getOpenInterest", "path": "/open-interest/{coin}", "path_params": ["coin"], "query": ["tf", "from", "to", "limit", "cursor"], "paginated": False, "auth": True},
    "coins": {"operation_id": "listCoins", "path": "/coins", "path_params": [], "query": ["coin", "limit", "fields", "format"], "paginated": False, "auth": True},
    "long_short": {"operation_id": "getLongShort", "path": "/long-short", "path_params": [], "query": ["coin", "from", "to", "interval", "tf", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "long_short_history": {"operation_id": "getLongShortHistory", "path": "/long-short/{coin}/history", "path_params": ["coin"], "query": ["tf", "interval", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "liquidations": {"operation_id": "listLiquidations", "path": "/liquidations", "path_params": [], "query": ["coin", "venue", "side", "type", "market", "minUsd", "sinceMinutes", "from", "to", "after", "limit", "cursor", "suspect", "fields", "format"], "paginated": True, "auth": True},
    "liquidation_summary": {"operation_id": "getLiquidationSummary", "path": "/liquidations/summary", "path_params": [], "query": ["coin", "hours", "type", "market", "from"], "paginated": False, "auth": True},
    "liquidations_by_price": {"operation_id": "getLiquidationsByPrice", "path": "/liquidations/by-price", "path_params": [], "query": ["coin", "hours", "from", "venue", "step"], "paginated": False, "auth": True},
    "liqmap": {"operation_id": "getLiqMap", "path": "/liqmap/{coin}", "path_params": ["coin"], "query": ["leverage"], "paginated": False, "auth": True},
    "liquidation_pressure": {"operation_id": "getLiquidationPressure", "path": "/liquidation-pressure", "path_params": [], "query": ["coin", "band", "sort", "minUsd", "limit"], "paginated": False, "auth": True},
    "candles": {"operation_id": "getCandles", "path": "/candles/{coin}", "path_params": ["coin"], "query": ["tf", "from", "to", "limit", "price", "market", "volume", "fields", "format"], "paginated": False, "auth": True},
    "spot_pairs": {"operation_id": "listSpotPairs", "path": "/candles/spot-pairs", "path_params": [], "query": ["limit", "fields", "format"], "paginated": False, "auth": True},
    "spot_pair_history": {"operation_id": "getSpotPairHistory", "path": "/spot-pairs/{pair}/history", "path_params": ["pair"], "query": ["from", "to", "limit", "cursor"], "paginated": False, "auth": True},
    "heatmap": {"operation_id": "getHeatmap", "path": "/heatmap/{coin}", "path_params": ["coin"], "query": ["tf", "hours", "from", "to", "end", "cells", "columns", "levels", "clusters", "venue", "stepMinutes", "layer"], "paginated": False, "auth": True},
    "heatmap_open_interest": {"operation_id": "getHeatmapOpenInterest", "path": "/heatmap/{coin}/open-interest", "path_params": ["coin"], "query": ["hours", "from", "to", "end", "venue", "bandPct"], "paginated": False, "auth": True},
    "heatmap_wallets": {"operation_id": "getHeatmapWallets", "path": "/heatmap/{coin}/wallets", "path_params": ["coin"], "query": ["lo", "hi", "price", "clusters", "side", "minUsd", "limit"], "paginated": False, "auth": True},
    "market_stress": {"operation_id": "getMarketStress", "path": "/markets/{coin}/stress", "path_params": ["coin"], "query": ["move", "limit"], "paginated": False, "auth": True},
    "market_concentration": {"operation_id": "getMarketConcentration", "path": "/markets/{coin}/concentration", "path_params": ["coin"], "query": [], "paginated": False, "auth": True},
    "vaults": {"operation_id": "getVaults", "path": "/vaults", "path_params": [], "query": ["sort", "minTvl", "closed", "q", "limit"], "paginated": False, "auth": True},
    "hyperliquid_protocol": {"operation_id": "getHyperliquidProtocol", "path": "/hyperliquid/protocol", "path_params": [], "query": ["days", "recent"], "paginated": False, "auth": True},
    "context_windows": {"operation_id": "listContextWindows", "path": "/hyperliquid/context-windows", "path_params": [], "query": ["coin", "from", "to", "limit", "cursor"], "paginated": False, "auth": True},
    "correlation": {"operation_id": "getCorrelation", "path": "/correlation", "path_params": [], "query": ["coins", "limit"], "paginated": False, "auth": True},
    "scoreboard": {"operation_id": "getScoreboard", "path": "/scoreboard", "path_params": [], "query": ["coin", "limit"], "paginated": False, "auth": True},
    "cluster_observations": {"operation_id": "listClusterObservations", "path": "/scoreboard/observations", "path_params": [], "query": ["coin", "side", "outcome", "horizon", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "top_positions": {"operation_id": "listTopPositions", "path": "/positions/top", "path_params": [], "query": ["coin", "side", "minUsd", "limit", "cursor", "venue", "fields", "format"], "paginated": True, "auth": True},
    "whales": {"operation_id": "listWhales", "path": "/whales", "path_params": [], "query": ["sort", "coin", "labelled", "limit", "venue", "fields", "format"], "paginated": False, "auth": True},
    "whale_feed": {"operation_id": "listWhaleEvents", "path": "/whales/feed", "path_params": [], "query": ["coin", "minUsd", "from", "since", "to", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "wallet": {"operation_id": "getWallet", "path": "/wallets/{address}", "path_params": ["address"], "query": ["limit", "venue"], "paginated": False, "auth": True},
    "wallet_activity": {"operation_id": "getWalletActivity", "path": "/wallets/{address}/activity", "path_params": ["address"], "query": ["limit"], "paginated": False, "auth": True},
    "wallet_history": {"operation_id": "getWalletHistory", "path": "/wallets/{address}/history", "path_params": ["address"], "query": ["from", "to", "positions", "venue"], "paginated": False, "auth": True},
    "whale_stops": {"operation_id": "getWhaleStops", "path": "/whales/stops", "path_params": [], "query": ["coin"], "paginated": False, "auth": True},
    "whale_stops_history": {"operation_id": "getWhaleStopsHistory", "path": "/whales/stops/history", "path_params": [], "query": ["coin", "from", "to", "limit", "cursor"], "paginated": False, "auth": True},
    "whale_order_history": {"operation_id": "listWhaleOrderHistory", "path": "/whales/orders/history", "path_params": [], "query": ["coin", "address", "kind", "from", "to", "limit", "cursor"], "paginated": False, "auth": True},
    "traders": {"operation_id": "listTraders", "path": "/traders", "path_params": [], "query": ["sort", "q", "search", "style", "minAccountValue", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "trader_history": {"operation_id": "getTraderHistory", "path": "/traders/{address}/history", "path_params": ["address"], "query": ["from", "to"], "paginated": False, "auth": True},
    "cohorts": {"operation_id": "getCohorts", "path": "/cohorts", "path_params": [], "query": ["coin", "dim", "cohort", "limit"], "paginated": False, "auth": True},
    "smart_money": {"operation_id": "getSmartMoney", "path": "/smart-money", "path_params": [], "query": ["coin", "limit"], "paginated": False, "auth": True},
    "orderbook": {"operation_id": "getOrderbook", "path": "/orderbook/{coin}", "path_params": ["coin"], "query": ["venue", "hours", "from", "to", "bboMinutes"], "paginated": False, "auth": True},
    "orderbook_depth": {"operation_id": "getOrderbookDepth", "path": "/orderbook/{coin}/depth", "path_params": ["coin"], "query": ["venue", "hours", "from", "to", "stepMinutes", "fields", "format"], "paginated": False, "auth": True},
    "flow": {"operation_id": "getFlow", "path": "/flow/{coin}", "path_params": ["coin"], "query": ["venue", "hours", "from", "to", "stepMinutes"], "paginated": False, "auth": True},
    "tape": {"operation_id": "listTape", "path": "/tape", "path_params": [], "query": ["coin", "venue", "side", "minUsd", "sinceMinutes", "from", "to", "after", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "trades": {"operation_id": "listTrades", "path": "/trades/{coin}", "path_params": ["coin"], "query": ["venue", "side", "minUsd", "address", "from", "to", "after", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "trade_candles": {"operation_id": "getTradeCandles", "path": "/trades/{coin}/candles", "path_params": ["coin"], "query": ["tf", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "screener": {"operation_id": "getScreener", "path": "/screener", "path_params": [], "query": ["coin", "sort", "dir", "minOiUsd", "byVenue", "limit", "fields", "format"], "paginated": False, "auth": True},
    "predicted_funding": {"operation_id": "getPredictedFunding", "path": "/funding/predicted", "path_params": [], "query": ["coin", "limit", "fields", "format"], "paginated": False, "auth": True},
    "predicted_funding_history": {"operation_id": "getPredictedFundingHistory", "path": "/funding/predicted/{coin}/history", "path_params": ["coin"], "query": ["venue", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "funding_interval_changes": {"operation_id": "listFundingIntervalChanges", "path": "/funding/interval-changes", "path_params": [], "query": ["coin", "venue", "from", "to", "limit", "cursor", "fields", "format"], "paginated": False, "auth": True},
    "funding_spreads": {"operation_id": "getFundingSpreads", "path": "/funding/spreads", "path_params": [], "query": ["coin", "basis", "minOiUsd", "limit", "fields", "format"], "paginated": False, "auth": True},
    "sentiment": {"operation_id": "getSentiment", "path": "/sentiment", "path_params": [], "query": ["days"], "paginated": False, "auth": True},
    "radar_events": {"operation_id": "listRadarEvents", "path": "/radar/events", "path_params": [], "query": ["kinds", "minSeverity", "coin", "from", "since", "to", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "security_incidents": {"operation_id": "listSecurityIncidents", "path": "/security/incidents", "path_params": [], "query": ["origin", "type", "chain", "minSeverity", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "security_wallets": {"operation_id": "listSecurityWallets", "path": "/security/wallets", "path_params": [], "query": ["category", "network", "source", "q", "movedDays", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "reports": {"operation_id": "listReports", "path": "/reports", "path_params": [], "query": ["from", "to", "coin", "limit", "cursor"], "paginated": True, "auth": True},
    "report": {"operation_id": "getReport", "path": "/reports/{date}", "path_params": ["date"], "query": [], "paginated": False, "auth": True},
    "security_wallet": {"operation_id": "getSecurityWallet", "path": "/security/wallets/{address}", "path_params": ["address"], "query": ["limit"], "paginated": False, "auth": True},
    "movements": {"operation_id": "listMovements", "path": "/movements", "path_params": [], "query": ["type", "chain", "asset", "minUsd", "labelled", "address", "from", "since", "to", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "exchange_flows": {"operation_id": "getExchangeFlows", "path": "/exchange-flows", "path_params": [], "query": ["hours", "from", "exchange", "asset"], "paginated": False, "auth": True},
    "stats": {"operation_id": "getStats", "path": "/stats", "path_params": [], "query": [], "paginated": False, "auth": True},
    "me": {"operation_id": "getMe", "path": "/me", "path_params": [], "query": [], "paginated": False, "auth": True},
    "prices": {"operation_id": "getPrices", "path": "/prices", "path_params": [], "query": ["coin", "fields", "format"], "paginated": False, "auth": True},
    "spot_perp_flow": {"operation_id": "getSpotPerpFlow", "path": "/flow/{coin}/spot-perp", "path_params": ["coin"], "query": ["hours", "from", "stepMinutes"], "paginated": False, "auth": True},
    "basis": {"operation_id": "getBasis", "path": "/markets/{coin}/basis", "path_params": ["coin"], "query": ["hours", "from", "to", "tf"], "paginated": False, "auth": True},
    "whales_vs_crowd": {"operation_id": "getWhalesVsCrowd", "path": "/cohorts/{coin}/whales-vs-crowd", "path_params": ["coin"], "query": ["hours", "from", "to"], "paginated": False, "auth": True},
    "fresh_wallets": {"operation_id": "listFreshWallets", "path": "/wallets/fresh", "path_params": [], "query": ["hours", "from", "withinHours", "minUsd", "limit"], "paginated": False, "auth": True},
    "daily_positions": {"operation_id": "getDailyPositions", "path": "/positions/daily", "path_params": [], "query": ["venue", "coin", "days", "limit"], "paginated": False, "auth": True},
    "insurance_fund": {"operation_id": "getInsuranceFund", "path": "/insurance-fund/{venue}", "path_params": ["venue"], "query": ["asset", "from", "to", "limit"], "paginated": False, "auth": True},
    "dex_markets": {"operation_id": "getDexMarkets", "path": "/dex-markets/{venue}", "path_params": ["venue"], "query": ["coin", "hours"], "paginated": False, "auth": True},
    "spreads": {"operation_id": "getSpreads", "path": "/spreads", "path_params": [], "query": ["coin", "venue", "minGapBps", "minSizeUsd", "quote", "sort", "check", "limit"], "paginated": False, "auth": True},
    "adl": {"operation_id": "listAdlEvents", "path": "/adl", "path_params": [], "query": ["venue", "coin", "side", "minUsd", "from", "to", "limit", "cursor", "fields", "format"], "paginated": True, "auth": True},
    "adl_risk": {"operation_id": "getAdlRisk", "path": "/adl/risk", "path_params": [], "query": ["venue", "coin", "symbol", "from", "to", "limit"], "paginated": False, "auth": True},
    "spread_history": {"operation_id": "getSpreadHistory", "path": "/spreads/{coin}/history", "path_params": ["coin"], "query": ["a", "b", "hours", "from", "to", "fields", "format"], "paginated": False, "auth": True},
    "status": {"operation_id": "getStatus", "path": "/status", "path_params": [], "query": [], "paginated": False, "auth": False},
}
