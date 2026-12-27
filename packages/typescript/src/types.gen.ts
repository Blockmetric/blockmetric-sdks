/* Generated from the Blockmetric OpenAPI document at release time. Do not edit by hand. */
/* OpenAPI 1.103.0 */

export const API_VERSION = "1.103.0"

/** Trading venue. */
export type Venue = "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget"

/** Position side (for liquidations: the side of the liquidated position). */
export type Side = "long" | "short"

/** 1 info, 2 notable, 3 major, 4 critical. */
export type Severity = 1 | 2 | 3 | 4

/** Risk radar event kind. */
export type RadarEventKind = "whale_open" | "whale_close" | "whale_liquidated" | "big_liquidation" | "liq_cascade" | "funding_extreme" | "funding_flip" | "oi_spike" | "hack" | "depeg" | "tvl_drop" | "cex_outflow" | "whale_near_liq" | "record" | "smart_money" | "hl_market_change" | "hl_manipulation" | "hl_adl" | "oracle_deviation" | "vault_drawdown" | "liq_extreme" | "protocol_outflow" | "incident" | "unusual_outflow" | "big_transfer" | "stablecoin_mint" | "stablecoin_burn" | "dex_whale_trade" | "risk_wallet_move" | "risk_wallet_listed" | "market_change"

/** Kind of whale position change (liquidated = confirmed by the wallet’s Hyperliquid liquidation fills). */
export type PositionEventKind = "open" | "close" | "increase" | "decrease" | "flip" | "liquidated"

/** The caller's plan. */
export type Plan = "free" | "pro" | "desk" | "api_dev" | "api_pro"

export interface Meta {
  /** Newest data timestamp in the response; null when there is no data yet. */
  updatedAt: string | null
  /** What the data is built from, comma-separated: venues by name, every other input by its kind. Deprecated: use sources (the same inputs as a list); still sent until v2. */
  source: string
  /** What this response is built from: venues by name, every other input by its kind (onchain, price_feed, protocol_data, exchange_reserves, news, risk_lists). The credit line is meta.attribution.text. */
  sources: ("hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx" | "binance" | "bybit" | "gate" | "bitget" | "kucoin" | "htx" | "aster" | "onchain" | "price_feed" | "protocol_data" | "exchange_reserves" | "news" | "risk_lists")[]
  /** Deprecated: use GET /me (the caller's plan and its limits); still sent until v2. */
  plan: Plan
  /** Feed delay of the caller's plan in minutes. Deprecated: use GET /me; every plan is real time, so this is always 0. Still sent until v2. */
  delayMinutes: number
  /** Whether the caller's licence allows commercial use (with attribution). Deprecated: use license (license.id and license.display say what the licence allows); still sent until v2. */
  commercial: boolean
  license: License
  /** Ready-made credit (API 1.13.0). Display licences show it next to the data (license.attributionRequired). */
  attribution: {
    /** "Data by Blockmetric · Source: Blockmetric Research": the credit line for this response. */
    text: string
    /** Link the credit must carry. */
    url: string
  }
  /** The history window of the caller’s plan (API 1.14.0): rows before historyFrom are not served. */
  access: {
    /** Days of history the caller’s plan may read. */
    historyDays: number
    /** Oldest time the caller may read right now (now − historyDays). */
    historyFrom: string
    /** API 1.92.0: oldest time of daily buckets (tf=1d of /candles/{coin}, /open-interest/{coin}, /markets/{coin}/history) when the plan reads daily series beyond historyFrom; absent otherwise (daily buckets then follow historyFrom). */
    dailyHistoryFrom?: string
  }
  /** Paginated lists only: pass as ?cursor= for the next page; null on the last page. */
  nextCursor?: string | null
  /** Paginated lists only: the complete URL of the next page (same parameters + cursor); null on the last page. */
  nextUrl?: string | null
  /** Forward polling (?after=) only: pass as ?after= on the next poll: the id of the newest row returned, else the id that was given. */
  nextAfter?: number
  /** Only when the request was not served exactly as asked (API 1.14.0); absent otherwise. */
  warnings?: ({
    /** clamped = a value outside its range was replaced by the nearest allowed one; history = cut to the plan history; coverage = part of the window was not collected; restricted = withheld exchange data was left out of an aggregate (meta.restricted). */
    code: "clamped" | "history" | "coverage" | "restricted"
    /** The parameter concerned. */
    param: string
    /** What was served instead, in plain words. */
    message: string
    /** The value asked for. */
    requested?: string | number
    /** The value used. */
    applied?: string | number
  })[]
  /** Exchanges whose rows and own sums are withheld from this response (sums over several venues stay). Absent when nothing is withheld, which is the default. */
  restricted?: ("binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget")[]
}

/** What the caller may do with this response (see /terms#api-license). */
export interface License {
  /** Licence tier of the caller: keyless (no key, header X-Blockmetric-Access: public: non-commercial, attribution), personal (Free / Pro / Desk keys), internal (API Dev, legacy plan: one organisation, plus display to up to 1,000 monthly users with attribution), display (Business: any business use incl. your own product, attribution required), enterprise (contract). */
  id: "keyless" | "personal" | "internal" | "display" | "enterprise"
  /** Whether the data may be shown to people outside the licensee (end users of its own product). */
  display: boolean
  /** Whether the attribution must be shown next to the data, linked to the site. */
  attributionRequired: boolean
  /** Short attribution text ("Data by Blockmetric"); null when no attribution duty applies. Deprecated: use meta.attribution.text, the credit line to show next to the data (attributionRequired says when); still sent until v2. */
  attribution: string | null
  /** Whether raw redistribution / resale is allowed (Enterprise only). */
  redistribution: boolean
  /** Monthly active end users a display licence covers; null when not applicable. */
  mauCap: number | null
  /** Licence terms. */
  terms: string
}

export interface ErrorBody {
  /** snake_case on purpose (doc_url, request_id); the rest of the API is camelCase. */
  error: {
    /** Stable machine-readable code (see the error catalogue). */
    code: "invalid_param" | "unauthorized" | "key_required" | "plan_required" | "scope_required" | "ip_not_allowed" | "origin_not_allowed" | "source_restricted" | "linked_account" | "https_required" | "not_found" | "method_not_allowed" | "rate_limited" | "daily_limit_exceeded" | "stream_limit" | "service_busy" | "internal_error"
    /** Human-readable explanation; may change, do not parse it. */
    message: string
    /** Error catalogue entry for this code. */
    doc_url: string
    /** Same as the X-Request-Id header; quote it when contacting support. */
    request_id: string
    /** Whether the same request can succeed later (429 after Retry-After, 5xx with backoff). API 1.14.0. */
    retryable: boolean
    /** The query or path parameter the error is about (API 1.14.0). */
    param?: string
    /** Only on daily_limit_exceeded of a free key: one sentence with the daily limit of Free and of the next plan. Text for people; show it, do not parse it (API 1.98.0). */
    hint?: string
    /** Sent together with hint: where the plans and their request limits are compared (API 1.98.0). */
    upgrade_url?: string
  }
}

export interface Market {
  venue: Venue
  /** Coin name as on Hyperliquid. */
  coin: string
  /** Mark price. On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index. */
  mark: number | null
  /** Oracle / index price. */
  oracle: number | null
  /** Hourly funding rate, fraction (0.0001 = 0.01 %/h). */
  fundingHourly: number | null
  /** Annualised funding (hourly × 24 × 365), fraction. */
  fundingApr: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest (USD). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included. */
  openInterestUsd: number | null
  /** 24h volume (USD). */
  volume24hUsd: number | null
  /** Mark premium over the oracle, fraction. */
  premium: number | null
  /** Maximum leverage. */
  maxLeverage: number | null
  /** Venue mid price ((best bid + best ask) / 2) at the sample time. Hyperliquid only, else null. */
  mid: number | null
  /** Average fill price of a market sell of the venue impact notional (not the best bid). Hyperliquid only, else null. */
  impactBid: number | null
  /** Average fill price of a market buy of the venue impact notional (not the best ask). Hyperliquid only, else null. */
  impactAsk: number | null
  /** (impactAsk − impactBid) / their mid, in basis points. Null without both. */
  impactSpreadBps: number | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string
  /** GET /markets with venue hyperliquid (the default): tracked positions on this coin (API 1.56.0). Absent on other venues. */
  trackedPositions?: number
  /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
  differentAsset?: string
  /** GET /markets with venue hyperliquid (the default): whether a liquidation map exists (GET /liqmap/{coin}; API 1.56.0). Absent on other venues. */
  hasLiqMap?: boolean
}

export interface MarketHistory {
  /** Coin name as on Hyperliquid. */
  coin: string
  /** The venue of this history (the venue parameter, default hyperliquid). API 1.42.0. */
  venue: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget"
  /** Bucket interval: 5m, 1h or 1d. */
  tf: "5m" | "1h" | "1d"
  /** HIP-3 dex of the market (the part before the colon, e.g. xyz); null on the main dex and on other venues. */
  dex: string | null
  /** Who sets the oracle price: hyperliquid (main-dex perps, from external spot sources) or deployer (HIP-3: the market's deployer). null on other venues (no oracle price is stored for them). */
  oracleSetBy: "hyperliquid" | "deployer" | null
  /** Oldest → newest; a bucket without a sample is missing (nothing interpolated). tf=1d: one bucket per UTC day, each value the last one of the day. */
  points: ({
    /** Bucket start (UTC). */
    t: string
    /** Mark price, last sample of the bucket. */
    mark: number | null
    /** Hyperliquid oracle price: the index price Hyperliquid computes from external spot sources and uses for funding; not a trade price. On HIP-3 markets the market's deployer sets it. Last sample of the bucket; null before we recorded it. */
    oracle: number | null
    /** Premium as Hyperliquid reports it in the market context (fraction): the funding input from the impact prices against the oracle. Last sample of the bucket. */
    premium: number | null
    /** Average fill price of a market sell of the venue impact notional (not the best bid). Last sample of the bucket that had the impact prices. */
    impactBid: number | null
    /** Average fill price of a market buy of the venue impact notional (not the best ask). Same sample as impactBid. */
    impactAsk: number | null
    /** Hourly funding rate, fraction (0.0001 = 0.01 %/h): the venue rate divided by its funding interval in hours, last sample of the bucket. On venues that settle every hour (Hyperliquid, Lighter) the last sample of an hourly bucket is the rate settled at the end of that hour; on venues with a longer interval (most exchange contracts: 4 or 8 hours) it is the running rate of the period, which the venue settles only at its funding time, not a settled rate. */
    fundingHourly: number | null
    /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts. In the unit openInterestUnit names. */
    openInterestOneSideUsd: number | null
    /** Open interest, last sample of the bucket, in the unit openInterestUnit names (USD for our own samples). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). */
    openInterestUsd: number | null
    /** Unit of openInterestUsd: USD = our own samples (exchange values converted with the USDT rate); USDT = the exchange’s own history for the time before our own collection (Binance, Bybit, Gate, HTX, KuCoin, Bitget; hourly buckets), values unchanged. null without open interest. API 1.42.0. */
    openInterestUnit: "USD" | "USDT" | null
    /** Long/short ratio, last value of the bucket. Hyperliquid: longUsd / shortUsd of the wallets we track. Binance, Bybit, Gate: long accounts / short accounts of all accounts on the exchange. null on every other venue and where nothing is stored. API 1.42.0. */
    longShortRatio: number | null
    /** Binance, Gate, HTX: long / short accounts of the top traders. null elsewhere. API 1.42.0. */
    topAccountRatio: number | null
    /** Binance, Gate, HTX: long / short positions of the top traders. null elsewhere. API 1.42.0. */
    topPositionRatio: number | null
    /** Hyperliquid only: tracked long notional. null elsewhere. API 1.42.0 (USD). */
    longUsd: number | null
    /** Hyperliquid only: tracked short notional. null elsewhere. API 1.42.0 (USD). */
    shortUsd: number | null
    /** false: the bucket is still forming and its values can change. */
    closed: boolean
    /** tf=1d only (API 1.92.0): mean of the hourly funding values stored for the day (fraction per hour); times 24 the funding of the day. null when the day has none. */
    fundingHourlyMean?: number | null
    /** tf=1d only (API 1.92.0): how many hourly funding values fundingHourlyMean averages (24 on a venue that settles every hour; before our own collection one per settlement, 3 for an 8-hour interval). */
    fundingHours?: number
  })[]
}

export interface FundingHeatmapCoin {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest of the coin on the venue when the view was built (the row order), in the venue’s own counting (GMX: long plus short) (USD). */
  openInterestUsd: number
  /** Per column: funding paid over the covered hours of the column, a fraction of the position (what a 1x long paid per dollar; negative = it received). null where nothing is stored. Computed by us from the stored hourly rates (rate × covered time), at full double precision; days prepared before 22.12.2026 hold 7 decimals until they are read again. */
  funding: (number | null)[]
  /** Per column: the same funding annualised over its covered hours (fraction). null where nothing is stored. */
  apr: (number | null)[]
  /** Per column: hours covered by stored funding (0 = nothing stored, never filled in). */
  hours: number[]
  /** The columns of the window added up. */
  cumulative: {
    /** Funding over the covered hours of the window (fraction): what a 1x long paid per dollar of position, negative = it received. */
    funding: number
    /** Average annualised funding over the covered hours (fraction); null without covered hours. */
    apr: number | null
    /** Hours of the window covered by stored funding. */
    hoursCovered: number
    /** Hours of the window up to now, from the first stored funding of the coin on. */
    hoursInRange: number
    /** Columns with any covered time. */
    daysCovered: number
  }
}

export interface FundingHeatmap {
  /** The venue of the heatmap (the venue parameter, default hyperliquid). */
  venue: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "bitget" | "aster" | "dydx" | "gmx"
  /** Window in UTC days (the days parameter after the plan clamp). */
  days: number
  /** Width of a column: day (UTC) up to 365 days, week (Monday to Sunday, UTC) above. */
  step: "day" | "week"
  /** Start date of each column (YYYY-MM-DD, UTC), oldest first; the last column runs to `to`. */
  columns: string[]
  /** Start date of the first column (YYYY-MM-DD); null without a stored view. */
  from: string | null
  /** End of the last column: the time the view reaches (now when it was built); null without a stored view. */
  to: string | null
  /** One row per coin, largest open interest first: the markets of this page (cells in the order of columns). */
  coins: FundingHeatmapCoin[]
  /** Coins whose older history for this window is still being read from storage (no row yet). */
  preparing: string[]
  /** Day of the first stored funding row over the rows (YYYY-MM-DD). */
  firstStored: string | null
  /** When the view was built from the stored history (the first page every 20 minutes, later pages every 4 hours); null without a stored view. */
  builtAt: string | null
  /** true: the view is older than its rhythm allows (the first page an hour, a later page 8 hours; served all the same, with builtAt). */
  stale: boolean
  /** Page of every market of the venue shown (1 = the largest markets; API 1.73.0). Absent with coin. */
  page?: number
  /** Pages of the venue now (0 without a stored view). Absent with coin. */
  pages?: number
  /** Markets of the venue over all pages. Absent with coin. */
  total?: number
}

export interface OiCell {
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts. In the unit `unit` names. */
  openInterestOneSideUsd: number | null
  /** Open interest in the unit `unit` names: the last value of the bucket (daily: the newest value of the UTC day). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). */
  openInterestUsd: number
  /** USD = our own samples (exchange values converted with the USDT rate); USDT = the exchange’s open-interest history for the time before our own collection (Binance, Bybit, Gate, HTX, KuCoin, Bitget), values unchanged. */
  unit: "USD" | "USDT"
  /** API 1.94.0, pool venues (GMX) only: open interest as the venue states it, long plus short (openInterestUsd is half of it). */
  longPlusShortUsd?: number
}

export interface OpenInterestByVenue {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Bucket interval: 1h or 1d. */
  tf: "1h" | "1d"
  /** Open interest of the coin per venue right now (the latest market state). */
  now: {
    /** API 1.102.0: the same sum with every contract counted once on every exchange (USD). */
    openInterestOneSideUsd: number | null
    /** Current open interest summed over the venues in byVenue that are not stale (see excludedVenues), openInterestUsd added up in each exchange’s own counting (USD). */
    totalUsd: number | null
    /** Newest update among the venues counted in totalUsd. */
    updatedAt: string | null
    /** API 1.76.0: venues left out of totalUsd because their newest market reading of any coin is older than 30 minutes (a stalled feed), or their reading of this coin is that much older than the coin's newest one (a market the venue stopped quoting); they stay in byVenue with stale true. Empty when none. */
    excludedVenues: string[]
    /** Current open interest per venue; venues without the coin are missing. */
    byVenue: {
      /** Open interest of the coin on hyperliquid now. */
      hyperliquid?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on lighter now. */
      lighter?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on binance now. */
      binance?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on bybit now. */
      bybit?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on gate now. */
      gate?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
        openInterestOneSideUsd: number | null
        /** Open interest at updatedAt (USD). In the own counting of Gate, which differs from contract to contract. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on htx now. */
      htx?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on kucoin now. */
      kucoin?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
        openInterestOneSideUsd: number | null
        /** Open interest at updatedAt (USD). In the own counting of KuCoin, which does not match the contracts traded there. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on aster now. */
      aster?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on bitget now. */
      bitget?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: long plus short, twice openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on dydx now. dYdX: open interest one side (contracts times the oracle price). */
      dydx?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). In the exchange’s own counting: every contract once, equal to openInterestOneSideUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
      }
      /** Open interest of the coin on gmx now. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so. */
      gmx?: {
        /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums (USD). */
        openInterestOneSideUsd: number
        /** Open interest at updatedAt (USD). One side, half of longPlusShortUsd. */
        openInterestUsd: number
        /** openInterestUsd / totalUsd (fraction); null when the venue is stale. */
        share: number | null
        /** When the venue last reported it. */
        updatedAt: string | null
        /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
        differentAsset?: string
        /** API 1.76.0: true when the venue is in excludedVenues (its value is its last reading, not counted in totalUsd); absent otherwise. */
        stale?: boolean
        /** API 1.94.0: open interest as GMX states it, long plus short (openInterestUsd is half of it) (USD). */
        longPlusShortUsd?: number
      }
    }
  }
  /** Oldest → newest; a bucket in which no venue has a value is missing. */
  points: ({
    /** Bucket start (UTC). */
    t: string
    /** API 1.102.0: the same sum with every contract counted once on every exchange (USD). */
    openInterestOneSideUsd: number | null
    /** Sum of openInterestUsd in byVenue, in the own counting of each exchange (a USDT value counts as USD). */
    totalUsd: number
    /** API 1.76.0: how many venues totalUsd sums in this bucket (the keys of byVenue). A jump of totalUsd together with a change of venues comes from a venue that started or stopped reporting, not from the market. */
    venues: number
    /** Open interest per venue in this bucket, canonical venue order; a venue without a value is missing (never filled in). */
    byVenue: {
      /** Open interest of the coin on hyperliquid in this bucket. */
      hyperliquid?: OiCell
      /** Open interest of the coin on lighter in this bucket. */
      lighter?: OiCell
      /** Open interest of the coin on binance in this bucket. */
      binance?: OiCell
      /** Open interest of the coin on bybit in this bucket. */
      bybit?: OiCell
      /** Open interest of the coin on gate in this bucket. */
      gate?: OiCell
      /** Open interest of the coin on htx in this bucket. */
      htx?: OiCell
      /** Open interest of the coin on kucoin in this bucket. */
      kucoin?: OiCell
      /** Open interest of the coin on aster in this bucket. */
      aster?: OiCell
      /** Open interest of the coin on bitget in this bucket. */
      bitget?: OiCell
      /** Open interest of the coin on dydx in this bucket. dYdX: open interest one side (contracts times the oracle price). */
      dydx?: OiCell
      /** Open interest of the coin on gmx in this bucket. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so. */
      gmx?: OiCell
    }
    /** false: the bucket is still forming and its values can change. */
    closed: boolean
  })[]
}

export interface FundingCell {
  /** Hourly funding rate, fraction. null on GMX (a pool venue has one rate per side: GET /dex-markets/gmx). */
  fundingHourly: number | null
  /** Annualised funding, fraction. null on GMX. */
  fundingApr: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest (USD; GMX: half of oiStatedUsd). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). */
  openInterestUsd: number | null
  /** Mark price (dYdX and GMX: the oracle price). */
  mark: number | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string
  /** API 1.94.0, GMX only: open interest as GMX states it, long plus short (USD). */
  oiStatedUsd?: number | null
  /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
  differentAsset?: string
}

export interface FundingRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid open interest in Hyperliquid’s own counting, long plus short (sort key) (USD). */
  hlOpenInterestUsd: number | null
  /** Funding per venue; venues without the coin are missing. dYdX and GMX (API 1.94.0) on the coins a market venue lists. On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index. Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included. */
  byVenue: {
    /** Funding of the coin on hyperliquid. */
    hyperliquid?: FundingCell
    /** Funding of the coin on lighter. */
    lighter?: FundingCell
    /** Funding of the coin on binance. */
    binance?: FundingCell
    /** Funding of the coin on bybit. */
    bybit?: FundingCell
    /** Funding of the coin on gate. */
    gate?: FundingCell
    /** Funding of the coin on htx. */
    htx?: FundingCell
    /** Funding of the coin on kucoin. */
    kucoin?: FundingCell
    /** Funding of the coin on aster. */
    aster?: FundingCell
    /** Funding of the coin on bitget. */
    bitget?: FundingCell
    /** Funding of the coin on dydx. dYdX: open interest one side (contracts times the oracle price). */
    dydx?: FundingCell
    /** Funding of the coin on gmx. GMX is a pool venue: openInterestUsd counts one side, half of longPlusShortUsd (long plus short as GMX states it); every total counts it so. */
    gmx?: FundingCell
  }
  /** Highest minus lowest annualised funding across every venue that quotes the coin (also withheld exchanges), fraction. null with fewer than two venues, and while exchange rows are withheld also unless at least 3 venues quote the coin and neither end of the spread is a rate shown in byVenue (it would give the rate of one exchange). */
  aprSpread: number | null
  /** Largest absolute annualised funding of any venue, fraction. */
  maxAbsApr: number | null
}

export interface Liquidation {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  venue: Venue
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Side of the liquidated position. */
  side: "long" | "short" | null
  /** Fill price. */
  price: number | null
  /** Quantity in coins. */
  qty: number | null
  /** Notional (USD). */
  usd: number | null
  /** Only with suspect=include (API 1.72.0): null for a plausible row, else why the print failed our plausibility check. price_band = the price lay outside the band around the coin’s reference prices when it arrived; range = outside the band around the venue’s own price range of that moment (20 % for an average fill price, 30 % for an order or bankruptcy price); qty_volume = the notional is larger than the venue’s whole traded volume of that 5-minute bucket. Such rows are stored as the venue sent them and left out of every list, total, stream and webhook by default. */
  suspect?: "price_band" | "range" | "qty_volume" | null
  /** Since 1.100.0: the exact decimal text of price or qty, taken from the exchange’s own figures, where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. Where the exact text is stored, price and qty are its nearest number. */
  text?: {
    /** Exact decimal text of price. */
    price?: string
    /** Exact decimal text of qty. */
    qty?: string
  }
  /** Since 1.100.0, on every row of GET /liquidations and every frame of the liquidations stream: when we received the venue’s live message (ISO 8601, ms), beside ts, the venue’s own time. null where it was not recorded: rows stored before 2 December 2026, Hyperliquid fill-record rows and rows filled in afterwards. */
  receivedAt?: string | null
  /** Since 1.100.0, on every row of GET /liquidations and every frame of the liquidations stream: how the row came into our store. live = received from the venue’s live stream as it happened; archive = Hyperliquid’s fill record, read hourly about 1 to 2 hours after the event; backfill = a liquidation of our own collection time the stream did not deliver, filled in afterwards from the venue’s history; history = read from a venue’s history for a time outside our live collection. null = not recorded (rows stored before 2 December 2026, gap repairs and tracked-wallet confirmations); such a row is as exact as any other. A backfilled row can cover several orders of one position. Treat unknown values like history. */
  origin?: "live" | "archive" | "backfill" | "history" | null
}

export interface LiqBucket {
  /** Lower edge of the price bucket. */
  px: number
  /** Long positions liquidated in this bucket (USD). */
  longUsd: number
  /** Short positions liquidated in this bucket (USD). */
  shortUsd: number
  /** Positions in the bucket. */
  positions: number
}

export interface LiqMap {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Current Hyperliquid mark. */
  mark: number | null
  /** Width of a price bucket. */
  bucketSize: number | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string | null
  /** Price buckets ascending within ±50 % of the mark; long liquidations sit below the mark, short liquidations above it. */
  buckets: LiqBucket[]
  /** Sums over the rows of this object. */
  totals: {
    /** Total long (USD). */
    longUsd: number
    /** Total short (USD). */
    shortUsd: number
    /** Number of positions. */
    positions: number
  }
  /** API 1.74.0, once recorded: the levels beyond ±50 % of the mark from the same snapshot as buckets (buckets plus far.buckets are every level of the coin, none twice). Absent while not recorded. */
  far?: {
    /** Range of buckets as a fraction of the mark (0.5 = ±50 %); far holds every level beyond it. */
    beyondPct: number
    /** Every level beyond ±beyondPct, ascending, on the same bucket size: longs below mark × (1 − beyondPct) down to 0, shorts above mark × (1 + beyondPct) without an upper cap. */
    buckets: LiqBucket[]
    /** Sums over the rows of this object. */
    totals: {
      /** Total long beyond the range (USD). */
      longUsd: number
      /** Total short beyond the range (USD). */
      shortUsd: number
      /** Number of positions. */
      positions: number
    }
  }
  /** API 1.75.0, with far: totals plus far.totals, every level of the coin (each position counted once). totals keeps its ±50 %. Absent without far. */
  totalsAll?: {
    /** Total long, every level (USD). */
    longUsd: number
    /** Total short, every level (USD). */
    shortUsd: number
    /** Number of positions. */
    positions: number
  }
  /** API 1.77.0, with ?leverage= only: buckets and totals hold the positions of these bands, read now from the tracked positions (far and totalsAll are absent). */
  leverage?: {
    /** The leverage bands of buckets and totals: the four standard bands low to high, then the fine bands low to high. */
    bands: ("1-5" | "5-10" | "10-25" | "25+" | "1-2" | "2-3" | "3-5" | "10-20" | "20-25" | "25-50" | "50+")[]
    /** Range of buckets as a fraction of the mark (0.5 = ±50 %). */
    rangePct: number
    /** Totals of every band over the same positions (positions without a stored leverage are in no band). */
    everyBand: {
      /** Total long, every band (USD). */
      longUsd: number
      /** Total short, every band (USD). */
      shortUsd: number
      /** Number of positions. */
      positions: number
    }
  }
  /** API 1.93.0: long liquidations below the mark against short liquidations above it within each band, from the buckets returned (a bucket counts by its midpoint). null when the coin has no levels. */
  pressure?: {
    /** The bands 1, 2, 5 and 10 % of the mark, narrowest first, cumulative. */
    bands: PressureBand[]
  } | null
}

export interface PressureBand {
  /** Distance from the mark as a fraction (0.05 = 5 %). */
  band: number
  /** Long liquidations between the mark and band below it (USD). */
  longUsd: number
  /** Short liquidations between the mark and band above it (USD). */
  shortUsd: number
  /** longUsd / shortUsd; null when shortUsd is 0. */
  ratio: number | null
  /** (longUsd - shortUsd) / (longUsd + shortUsd), from -1 (only shorts) to 1 (only longs); null when both are 0. */
  imbalance: number | null
}

export interface LiquidationPressureRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark of the levels. */
  mark: number
  /** The bands 1, 2, 5 and 10 % of the mark, narrowest first, cumulative. */
  bands: PressureBand[]
}

export interface Position {
  /** Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2). */
  address: string
  /** Wallet label (curated label or leaderboard display name). */
  label: string | null
  /** Account value (USD). */
  accountValue: number | null
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  side: Side
  /** Size in coins. */
  size: number
  /** Entry price. */
  entryPx: number | null
  /** Notional (USD). */
  positionUsd: number
  /** Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral. */
  leverage: number | null
  /** cross | isolated */
  leverageType: string | null
  /** Liquidation price. */
  liqPx: number | null
  /** Signed distance from the mark to the liquidation price, fraction (−0.12 = 12 % below the mark). */
  liqDistance: number | null
  /** Hyperliquid mark price. */
  mark: number | null
  /** Margin used (dYdX cross positions: computed, the notional times the market's initial margin fraction; the venue reports margin per subaccount only) (USD). */
  marginUsed: number | null
  /** Unrealised PnL (USD). */
  unrealizedPnl: number | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string
  /** Venue of the position (present for the rows of the other venues; absent = Hyperliquid). */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Set (computed) when liqPx is computed by us from the position's margin and the venue's rules, not reported by the venue: dYdX, GMX, and Lighter positions moved by trades since their read. Absent = reported by the venue. */
  liqSource?: "computed"
}

export interface PositionEvent {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Hyperliquid address, lowercase. */
  address: string
  /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
  label: string | null
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  kind: PositionEventKind
  /** Position side (long / short); for trades and orders the side named in the description. */
  side: "long" | "short" | null
  /** Change in coins. */
  sizeDelta: number | null
  /** Change (USD). */
  usdDelta: number | null
  /** Price in the quote currency of the venue (USD / USDT / USDC). */
  price: number | null
  /** Kind-specific details (JSON) or null. */
  data: unknown
}

export interface Wallet {
  /** Hyperliquid address, lowercase. */
  address: string
  /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
  label: string | null
  /** Account value (USD). */
  accountValue: number | null
  /** 30-day PnL (leaderboard) (USD). */
  pnlMonth: number | null
  /** 30-day volume (leaderboard) (USD). */
  vlmMonth: number | null
  /** How the wallet was found (e.g. hl_leaderboard). */
  source: string | null
  /** Polling priority (1 = most often). */
  priority: number
  /** First time this item was observed (ISO 8601 UTC). */
  firstSeen: string
  /** Last time the wallet was read from Hyperliquid (ISO 8601 UTC), null = not yet. */
  lastPolledAt: string | null
  /** Number of open positions. */
  positionCount: number | null
}

export interface WalletDetail {
  /** The wallet itself: address, label and stored account data. */
  wallet: Wallet
  /** Current positions, largest first. */
  positions: Position[]
  /** Latest position events, newest first. Before we tracked the wallet: its moves built from its own fills in the fill archive (data.origin = hl_archive, negative id). */
  events: PositionEvent[]
  /** Sums over the rows of this object. */
  totals: {
    /** Open notional (USD). */
    positionUsd: number
    /** Long notional (USD). */
    longUsd: number
    /** Short notional (USD). */
    shortUsd: number
    /** Unrealised PnL summed over the positions that report one (USD). */
    unrealizedPnl: number
    /** Positions without a reported unrealised PnL (left out of unrealizedPnl, not counted as 0). */
    unrealizedPnlMissing: number
    /** API 1.77.0: the leverage the open book really carries, positionUsd ÷ wallet.accountValue (the value that backs the positions: on a unified or portfolio margin account the collateral in the spot balances). The leverage of each position is the one set on the venue; a cross position draws on the whole account. Null without a position or an account value above 0. */
    accountLeverage?: number | null
  }
  /** Always "hyperliquid" (API 1.62.0; the other venues answer with VenueWalletDetail). */
  venue?: "hyperliquid"
}

export interface VenueWalletDetail {
  /** Venue of the wallet. */
  venue: "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** The wallet: its id, its page and the totals of its stored accounts. */
  wallet: {
    /** The wallet id: Lighter account index, dYdX owner address (dydx1…) or GMX address (0x…). */
    address: string
    /** The wallet page on Blockmetric. */
    url: string
    /** Open notional of every stored account (USD). */
    positionsUsd: number
    /** Open positions */
    positionCount: number
    /** Account value summed over the accounts that report one (USD). */
    accountValue: number | null
    /** When the first account of the wallet was stored. */
    firstSeen: string | null
    /** Newest read of the wallet’s accounts. */
    lastPolledAt: string | null
  }
  /** Stored accounts of the wallet, largest open notional first. */
  accounts: ({
    /** Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2). */
    account: string
    /** Where the account sits: "Subaccount 128 (isolated)" on dYdX, the chain on GMX; null on Lighter. */
    part: string | null
    /** Lighter: the name the owner chose (unverified). */
    label: string | null
    /** Lighter: the account’s Ethereum address. */
    l1Address: string | null
    /** Account value (Lighter: as reported; dYdX: equity of the subaccount) (USD). */
    accountValue: number | null
    /** 30-day PnL of the Lighter leaderboard (USD). */
    pnl30d: number | null
    /** All-time PnL of the Lighter leaderboard (USD). */
    pnlAllTime: number | null
    /** First time this item was observed (ISO 8601 UTC). */
    firstSeen: string | null
    /** Last read of the account; its positions are the state of that read. */
    lastPolledAt: string | null
    /** Open positions of the account, largest first. */
    positions: Position[]
  })[]
  /** Every open position of the wallet, largest first. */
  positions: Position[]
  /** API 1.91.0: the wallet’s stored moves, newest first, at the wallet depth of the plan (empty before the venue’s first stored move, said in meta.warnings). */
  events: VenuePositionEvent[]
}

export interface VenuePositionEvent {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the read that showed the move. */
  ts: string
  /** The wallet: a 0x address (Hyperliquid, GMX, lowercase), the Lighter account index or the dYdX owner address (every subaccount). */
  address: string
  /** Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2). */
  account: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** close = the position is gone (a read does not tell a close by hand from a liquidation). */
  kind: "open" | "close" | "increase" | "decrease" | "flip"
  /** Side after the move (close, decrease: the side that was held). */
  side: "long" | "short"
  /** Change of the absolute size in coins (> 0 grew; flip: the new size). */
  sizeDelta: number
  /** sizeDelta at price (at the read’s own notional per coin where no mark is stored) (USD). */
  usdDelta: number
  /** The venue’s mark at the read. */
  price: number | null
  /** The position before and after the move and the two reads it lies between. */
  data: {
    /** Size before, in coins. */
    prevSize: number
    /** Size after, in coins (0 = closed). */
    newSize: number
    /** Side before the move (null = no position before). */
    prevSide: "long" | "short" | null
    /** Notional after, as read (USD). */
    positionUsd: number
    /** Notional before, as read (USD). */
    prevPositionUsd: number
    /** Entry price. */
    entryPx: number | null
    /** Liquidation price after the move. */
    liqPx: number | null
    /** Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral. */
    leverage: number | null
    /** The read before the move; null = the account was not in the previous complete scan (dYdX, GMX). */
    prevReadAt: string | null
    /** The read that showed the move. */
    readAt: string
    /** read = a read of the account; trades = followed from the venue’s public trades between two reads (Lighter). */
    basis: "read" | "trades"
  }
}

export interface WalletEodDay {
  /** UTC day of the daily snapshot (YYYY-MM-DD). */
  day: string
  /** Time of the snapshot (taken as the UTC day begins). */
  ts: string
  /** Open perp positions of the wallet in the snapshot (every size). */
  positions: number
  /** Long notional (USD). */
  longUsd: number
  /** Short notional (USD). */
  shortUsd: number
  /** Perp account value as the snapshot holds it (null where the snapshot has no such column) (USD). */
  accountValue: number | null
  /** API 1.91.0, with ?venue=: accounts of the wallet with a position in the snapshot (dYdX subaccounts, GMX chains). */
  accounts?: number
}

export interface WalletEodPosition {
  /** UTC day of the snapshot (YYYY-MM-DD). */
  day: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Position side (long / short); for trades and orders the side named in the description. */
  side: "long" | "short"
  /** Size in coins. */
  size: number
  /** Notional (USD). */
  notional: number
  /** Entry price. */
  entryPx: number | null
  /** Liquidation price (null = none). */
  liqPx: number | null
  /** Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral. */
  leverage: number | null
  /** cross | isolated */
  leverageType: string | null
  /** API 1.91.0, with ?venue=: the account the position sits in. */
  account?: string
  /** API 1.91.0, with ?venue=: the read the snapshot took the position from. */
  readAt?: string
}

export interface VaultHistoryPoint {
  /** Sample time of Hyperliquid’s vault portfolio. */
  ts: string
  /** Account value (USD). */
  accountValue: number | null
  /** All-time PnL (USD). */
  pnl: number | null
}

export interface WalletHistory {
  /** The wallet: a 0x address (Hyperliquid, GMX, lowercase), the Lighter account index or the dYdX owner address (every subaccount). */
  address: string
  /** The open book once a day, oldest first. */
  eod: WalletEodDay[]
  /** Positions from $10,000 notional: of the newest snapshot (positions=latest) or of every snapshot (positions=all), oldest day first, largest first. */
  positions: WalletEodPosition[]
  /** A vault: its account value, all-time PnL and followers over time; null for any other address. */
  vault: {
    /** Oldest first. */
    points: VaultHistoryPoint[]
    /** Followers per UTC day as our vault reads saw them, oldest first. */
    followers: {
      /** YYYY-MM-DD */
      day: string
      /** Followers listed (100 = at least 100). */
      followers: number
    }[]
  } | null
  /** What is stored for every wallet: the snapshot days and how far the moves from the fill archive reach (null = not stored yet). With venue: movesFrom = the day of the venue’s first stored move, movesUntil null. */
  coverage: {
    /** First stored snapshot day (YYYY-MM-DD). */
    eodFrom: string | null
    /** Newest stored snapshot day. */
    eodTo: string | null
    /** Notional from which positions are stored (USD). */
    positionsMinUsd: number | null
    /** First day of the wallet moves built from the fill archive (GET /wallets/{address} events). */
    movesFrom: string | null
    /** How far the fill archive has been read for those moves (exclusive). */
    movesUntil: string | null
  }
  /** API 1.91.0, with ?venue=: the venue of the wallet (absent for Hyperliquid). */
  venue?: "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** API 1.91.0, with ?venue=: the wallet page on Blockmetric. */
  url?: string
}

export interface WalletActivityItem {
  /** "p:<id>" a polled position change, "f:<id>" a move built from the fill archive, "m:<id>" an on-chain movement. */
  id: string
  /** Time of the change or of the block. */
  ts: string
  /** Kind of the item (enum of this field). */
  kind: "position" | "transfer"
  /** hyperliquid, ethereum, arbitrum or base. */
  network: string
  /** kind position: the Hyperliquid position change; null for a transfer. */
  position: {
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    /** open | increase | decrease | close | flip | liquidated */
    change: string
    /** Position side (long / short); for trades and orders the side named in the description. */
    side: "long" | "short" | null
    /** Signed change of the size in coins. */
    sizeDelta: number | null
    /** Signed change of the notional (USD). */
    usdDelta: number | null
    /** Stored price of the change (fill archive: average fill price). */
    price: number | null
    /** Data source id or name of this item. */
    source: "poller" | "hl_archive"
  } | null
  /** kind transfer: the stored on-chain movement; null for a position change. */
  transfer: {
    /** Chain of the movement: ethereum, arbitrum or base. */
    chain: string
    /** Transaction hash. */
    tx: string
    /** transfer | exchange_in | exchange_out | exchange_exchange | mint | burn | bridge | dex_buy | dex_sell */
    type: string
    /** Relative to the wallet: in = received, out = sent, self = both sides are the wallet. */
    direction: "in" | "out" | "self"
    /** Asset symbol (stablecoins, ETH, BTC …). */
    asset: string
    /** Amount in units of the asset, every stored digit. */
    amount: number
    /** USD at detection (null: no fresh price) (USD). */
    usd: number | null
    /** The other side of the movement (for a DEX trade the pool); null for a transfer to itself. */
    counterparty: {
      /** Wallet or contract address (EVM lowercase 0x…, or Bitcoin). */
      address: string | null
      /** Sourced label, null when we have none. */
      label: string | null
      /** Kind of the item (enum of this field). */
      kind: string | null
    } | null
  } | null
}

export interface WalletActivity {
  /** Hyperliquid address, lowercase. */
  address: string
  /** Start of the plan history the movements, heatmap and exchange flows cover. */
  from: string
  /** Newest first, at most limit. */
  items: WalletActivityItem[]
  /** Order book heatmap over time (with ?hours=), else null. */
  heatmap: {
    /** cells[weekday][hour]: weekday 0 = Monday … 6 = Sunday, hour 0–23 UTC. */
    cells: number[][]
    /** Events counted. */
    total: number
    /** Events counted per source. */
    bySource: {
      /** Polled position changes. */
      positions: number
      /** Moves from the fill archive. */
      fills: number
      /** On-chain movements. */
      transfers: number
    }
    /** Oldest counted event. */
    firstTs: string | null
    /** Newest counted event. */
    lastTs: string | null
    /** A source had more rows in the window than capPerSource: its newest ones were counted (firstTs says how far back). */
    capped: boolean
    /** Rows counted at most per source. */
    capPerSource: number
  }
  /** Exchange addresses from the exchanges’ own proof-of-reserves lists. */
  exchangeFlows: {
    /** Sent to exchange addresses (USD). */
    depositUsd: number
    /** Received from exchange addresses (USD). */
    withdrawalUsd: number
    /** withdrawalUsd − depositUsd (USD). */
    netUsd: number
    /** Transfers with exchange addresses counted. */
    transfers: number
    /** Largest total first. */
    rows: {
      /** Exchange name (as labelled from its own proof-of-reserves addresses). */
      exchange: string
      /** Transfers from the wallet to the exchange. */
      deposits: number
      /** Their USD at detection (USD). */
      depositUsd: number
      /** Transfers from the exchange to the wallet. */
      withdrawals: number
      /** Their USD at detection (USD). */
      withdrawalUsd: number
      /** withdrawalUsd − depositUsd (USD). */
      netUsd: number
      /** Transfers without a USD value (counted, not valued). */
      unpriced: number
      /** Chains involved. */
      chains: string[]
      /** Newest transfer with this exchange. */
      lastTs: string
    }[]
  }
}

export interface SecurityItem {
  /** "evt_<radar event id>" (detector) or "inc_<incident id>" (curated). */
  id: string
  /** detector = found by our detectors in market data; curated = an incident written up by us with primary sources. */
  origin: "detector" | "curated"
  /** Event time (detector) or publication time (curated). */
  ts: string
  /** UTC day of the incident (YYYY-MM-DD). */
  date: string
  /** Radar event kind ("incident" for curated items). */
  kind: string
  /** Incident type (exploit, oracle_manipulation, …) or detector type (depeg, outflow, adl, …). */
  type: string
  severity: Severity
  /** One-line factual title in our own words. */
  title: string
  /** Our own factual text. */
  summary: string | null
  /** Chains involved. */
  chains: string[]
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** Confirmed loss / flow: a figure of a primary source we read, or our own on-chain sum. null without one, also when a figure is reported but not confirmed (amountStatus "reported") (USD). */
  amountUsd: number | null
  /** confirmed: amountUsd is set. reported: no confirmed amount, a named party states a figure that we link and did not read ourselves (amountReported…). none: no figure. */
  amountStatus: "confirmed" | "reported" | "none"
  /** The reported, not confirmed loss when every source states the same value; null when sources differ (see the Min / Max fields), when the amount is confirmed, or without a figure. Never part of a total (USD). */
  amountReportedUsd: number | null
  /** Lowest reported, not confirmed figure (USD). */
  amountReportedMinUsd: number | null
  /** Highest reported, not confirmed figure (USD). */
  amountReportedMaxUsd: number | null
  /** The reported figure in the sources’ own wording; a range ("$884,000 to around $1.06 million") when sources differ. Never an average. */
  amountReportedText: string | null
  /** Every reported, not confirmed figure with its source. Empty once a confirmed amount stands. */
  amountReported: ({
    /** The value the source states, exactly as stated (USD). */
    usd: number
    /** The figure in the source’s own wording, e.g. "about $5.71 million". */
    text: string
    /** true: the wording marks the figure as approximate ("about", "~", "roughly"). */
    approximate: boolean
    /** Organisation of the linked report (the outlet, the security firm, the project). */
    source: string
    /** The party the linked report names as the origin of the figure, null when it is the report’s own count. */
    statedBy: string | null
    /** Kind of the linked report. */
    sourceType: "project" | "firm" | "outlet" | "authority"
    /** The linked report that states the figure. */
    url: string
    /** UTC day of the report (YYYY-MM-DD): the day of an X post, else the day we linked it. */
    date: string | null
  })[]
  /** Curated: unknown | ongoing | funds_frozen | partially_recovered | recovered | not_recovered | resolved. */
  status: string | null
  /** Evidence page on the website. */
  url: string
  /** Curated: primary-source links (post-mortem, announcement, tx, address, governance) and coverage links. */
  links: {
    /** Kind of the item (enum of this field). */
    kind: string
    /** Link (absolute URL). */
    url: string
    /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
    label: string
  }[]
  /** Detector: the evidence numbers of the event (JSON). Curated: recoveredUsd, amountSource, amountText, recoveredText, historical, quiet (true: listed without an alert, webhook, stream entry or post), verifiedAt, txs. */
  data: unknown
}

export interface RiskListing {
  /** The source’s classification: sanctioned (OFAC), stolen_funds, exploit, drainer, phishing, other. */
  category: "sanctioned" | "stolen_funds" | "exploit" | "drainer" | "phishing" | "other"
  /** ofac_sdn (OFAC SDN list), fbi_ic3 (FBI / IC3 announcement) or incident (the affected protocol’s own post-mortem). */
  source: "ofac_sdn" | "fbi_ic3" | "incident"
  /** How the source is named, e.g. "OFAC SDN list", "FBI (IC3 PSA I-022625-PSA)". */
  sourceLabel: string
  /** Link to the listing at the source. */
  sourceUrl: string
  /** Date of the listing (YYYY-MM-DD): the publication for FBI and post-mortems, the first SDN list that contained the address for OFAC. */
  sourceDate: string | null
  /** The one claim, in the source’s terms: "Listed as <category> by <source>, <date>". */
  listing: string
  /** The source’s own wording (FBI quote, OFAC sanctions programs, role in the post-mortem). Never a name. */
  detail: string | null
  /** OFAC: the currency tickers of the address fields, e.g. "ETH, USDT". */
  assets: string | null
  /** Curated incident the listing belongs to (/security/incidents/<id>). */
  incidentId: number | null
  /** When we first imported the listing. */
  firstSeen: string
}

export interface ListedWallet {
  /** The address as listed (EVM and bech32 lower case, other formats as listed). */
  address: string
  /** Address family: evm (one key on every EVM chain), bitcoin, tron, litecoin, monero … */
  network: string
  /** We follow its on-chain movements (EVM on Ethereum, Arbitrum, Base; Bitcoin). */
  tracked: boolean
  /** The source’s classification. */
  category: "sanctioned" | "stolen_funds" | "exploit" | "drainer" | "phishing" | "other"
  /** ofac_sdn | fbi_ic3 | incident. */
  source: "ofac_sdn" | "fbi_ic3" | "incident"
  /** How the source is named. */
  sourceLabel: string
  /** Link to the listing at the source. */
  sourceUrl: string
  /** Date of the listing (YYYY-MM-DD). */
  sourceDate: string | null
  /** "Listed as <category> by <source>, <date>". */
  listing: string
  /** The source’s own wording. Never a name. */
  detail: string | null
  /** OFAC: currency tickers of the address fields. */
  assets: string | null
  /** Curated incident of the listing. */
  incidentId: number | null
  /** When we first imported the listing. */
  firstSeen: string
  /** Newest tracked movement of the address. */
  lastMoveTs: string | null
  /** Tracked movements of the address. */
  movements: number
  /** Last known balance on the scanned EVM chains at our prices, null when not read or not priced (USD). */
  balanceUsd: number | null
  /** When the balance was read. */
  balanceAt: string | null
}

export interface RiskMovement {
  /** Movement id. */
  id: number
  /** Block time. */
  ts: string
  /** ethereum | arbitrum | base | bitcoin. */
  chain: string
  /** transfer | exchange_in | exchange_out | exchange_exchange | mint | burn | bridge | dex_buy | dex_sell. */
  type: string
  /** Asset symbol; "(unverified)" after a symbol outside our curated token list (the token’s own claim). */
  asset: string
  /** Units of the asset. */
  amount: number
  /** Value at our price; null = price unavailable (always for unverified tokens) (USD). */
  usd: number | null
  /** Basis of usd, as in /movements. */
  priceSource: string | null
  /** Factual one-liner with the short source, e.g. "Listed wallet (OFAC) moved 10 ETH ($30K) to Binance on Ethereum". */
  title: string
  /** The listed address of the movement. */
  listedAddress: string
  /** Which side of the movement is the listed address. */
  listedSide: "from" | "to"
  /** Start of the window (ISO 8601 UTC) or the sending side of a movement. */
  from: {
    /** Wallet or contract address (EVM lowercase 0x…, or Bitcoin). */
    address: string | null
    /** Label with a cited source (exchange proof of reserves, protocol docs), else null. Never a risk label. */
    label: string | null
    /** Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none. */
    url: string | null
  }
  /** End of the window (ISO 8601 UTC) or the receiving side of a movement. */
  to: {
    /** Wallet or contract address (EVM lowercase 0x…, or Bitcoin). */
    address: string | null
    /** Label with a cited source, else null. Never a risk label. */
    label: string | null
    /** Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none. */
    url: string | null
  }
  /** Token outside our curated list: never priced. */
  unverifiedToken: boolean
  /** Block height. */
  block: number
  /** Transaction hash. */
  tx: string
  /** Our page of the transaction, https://blockmetric.io/tx/<chain>/<hash> (since 1.66.0; before an explorer URL). */
  txUrl: string | null
}

export interface Report {
  /** The UTC day the report is about (YYYY-MM-DD). */
  date: string
  /** Headline of the report. */
  title: string
  /** One or two sentences on the day. */
  summary: string
  /** Coins with the largest liquidations of the day (up to three). */
  coins: string[]
  /** The sections of the text, in order. */
  sections: {
    /** Anchor of the section on the page (url#id). */
    id: string
    /** Heading of the section. */
    title: string
  }[]
  /** Words of the text. */
  words: number
  /** The page of the report. */
  url: string
  /** When the report was written. */
  publishedAt: string
  /** When the text last changed: publishedAt, or the time of a revision after the figures of the day were rebuilt. */
  updatedAt: string
  /** When the figures in the text were frozen. */
  dataAsOf: string | null
}

export interface ReportDetail {
  /** The UTC day the report is about (YYYY-MM-DD). */
  date: string
  /** Headline of the report. */
  title: string
  /** One or two sentences on the day. */
  summary: string
  /** Coins with the largest liquidations of the day (up to three). */
  coins: string[]
  /** The opening paragraph, plain text. */
  intro: string
  /** The sections of the text, in order. */
  sections: ({
    /** Anchor of the section on the page (url#id). */
    id: string
    /** Heading of the section. */
    title: string
    /** Text of the section, plain text: paragraphs separated by a blank line, list items as lines starting with "- ", table rows as lines with cells joined by " | ". */
    text: string
  })[]
  /** Words of the text. */
  words: number
  /** The page of the report. */
  url: string
  /** When the report was written. */
  publishedAt: string
  /** When the text last changed: publishedAt, or the time of a revision after the figures of the day were rebuilt. */
  updatedAt: string
  /** When the figures in the text were frozen. */
  dataAsOf: string | null
}

export interface ListedWalletDetail {
  /** The address as listed. */
  address: string
  /** Address family (evm, bitcoin, tron …). */
  network: string
  /** We follow its on-chain movements. */
  tracked: boolean
  /** Every active listing of the address, oldest first. */
  listings: RiskListing[]
  /** Last known balances per scanned EVM chain and the Hyperliquid account of the same key. */
  balances: ({
    /** ethereum | arbitrum | base | hyperliquid. */
    chain: string
    /** When the balances were read. */
    checkedAt: string
    /** Units per asset (native ETH and the curated tokens with a balance; on hyperliquid the account value in USD as accountValue). */
    balances: Record<string, number>
    /** Their value at our prices (USD). */
    usd: number | null
  })[]
  /** Tracked movements, newest first, within the plan history. */
  movements: RiskMovement[]
}

export interface RadarEvent {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  kind: RadarEventKind
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Kind-specific details (JSON) or null. The fields per kind: RadarEventTyped (a data schema for the whale, liquidation, funding, open-interest, depeg, TVL, exchange-outflow and incident kinds; open for the other kinds). */
  data: unknown
  /** Data source id of the event (for example radar). */
  source: string | null
}

export interface Stats {
  /** Number of distinct wallets. */
  wallets: {
    /** Total number. */
    total: number
    /** Wallets read at least once. */
    polled: number
    /** Wallets with at least one open position. */
    withPositions: number
  }
  /** Number of positions. */
  positions: {
    /** Number of items (liquidations, positions …) in the group. */
    count: number
    /** Open notional (USD). */
    totalUsd: number
    /** Long (USD). */
    longUsd: number
    /** Short (USD). */
    shortUsd: number
    /** Number of coins. */
    coins: number
  }
  /** Markets per venue. */
  markets: ({
    venue: Venue
    /** Number of coins. */
    coins: number
    /** Newest data time of this item (ISO 8601 UTC). */
    updatedAt: string | null
  })[]
  /** Events of this view (newest first) or their count. */
  events: {
    /** Stored radar events. */
    radar: number
    /** Stored whale position changes. */
    positionEvents: number
    /** Liquidations in the last 24 hours. */
    liquidations24h: number
    /** Liquidations in the last 24 h (USD). */
    liquidations24hUsd: number
  }
  /** Liquidation map: coins, price buckets and the last update. */
  liqLevels: {
    /** Number of coins. */
    coins: number
    /** Price buckets. */
    buckets: number
    /** Newest data time of this item (ISO 8601 UTC). */
    updatedAt: string | null
  }
  /** The newest update of every data feed of GET /status (one entry per feed since 1.56.0). Deprecated: use GET /status feeds (label, state and age of every feed); still sent until v2. */
  jobs: {
    /** The data feed id (since 1.56.0; before, an internal job name). */
    job: string
    /** Newest successful update of the feed. */
    lastRun: string
    /** The same feed id: the id in GET /status feeds[], whose label is its plain-English name (API 1.14.0). */
    feed?: string
  }[]
  /** Table counts of the heatmap, long/short and cluster statistics. Deprecated: use GET /status coverage (heatmap coins and the newest snapshot); not sent since 1.56.0. */
  focus?: {
    /** Stored heatmap snapshots. */
    heatmapSnapshots: number
    /** Coins with heatmap snapshots. */
    heatmapCoins: number
    /** Newest heatmap snapshot. */
    heatmapUpdatedAt: string | null
    /** Stored long/short rows. */
    longShortRows: number
    /** Newest long/short row. */
    longShortUpdatedAt: string | null
    /** Wallet labels with a cited source. */
    whaleLabels: number
    /** Liquidation clusters observed for the hit-rate statistic. */
    clusterObservations: number
    /** Of those, clusters the price reached. */
    clustersReached: number
    /** Cards posted to the public Telegram channel. */
    telegramCards: number
  }
}

export interface Coin {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark price. */
  mark: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest in Hyperliquid’s own counting, long plus short (USD). */
  openInterestUsd: number | null
  /** 24h volume (USD). */
  volume24hUsd: number | null
  /** Annualised funding, fraction. */
  fundingApr: number | null
  /** Maximum leverage the venue allows on this market. */
  maxLeverage: number | null
  /** Tracked positions on this coin. */
  trackedPositions: number
  /** Whether a liquidation map exists. */
  hasLiqMap: boolean
}

export interface SpotPair {
  /** The pair's coin key in Hyperliquid's data, the {coin} value of GET /candles/{coin}?market=spot that always names exactly this pair, e.g. @142 (canonical pairs by name, e.g. PURR/USDC). */
  key: string
  /** Spot pair by token names, e.g. UBTC/USDC. */
  pair: string
  /** Base token of the pair, e.g. UBTC. */
  baseToken: string
  /** Quote token of the pair (USDC). */
  quoteToken: string
  /** 24h notional volume of the pair in the quote token USDC, from our newest reading of the pair (every 5 minutes); null when we have no reading. */
  volume24hUsd: number | null
  /** true for Hyperliquid's canonical pair of the token (key by name, such as PURR/USDC). */
  canonical: boolean
  /** true: we follow the pair's trades live right now, so its candles are current (provisional, updated every 30 seconds); false: hourly from the fill record, about 1 to 2 hours behind. The most traded pairs are live (at least $100k of 24h volume, up to 30). */
  live: boolean
}

export interface Candles {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Bucket interval: 5m, 15m, 1h, 4h or 1d. */
  tf: "5m" | "15m" | "1h" | "4h" | "1d"
  /** Oldest → newest. */
  candles: ({
    /** Bucket start (UTC). */
    t: string
    /** Open price of the bucket. */
    open: number
    /** High price of the bucket. */
    high: number
    /** Low price of the bucket. */
    low: number
    /** Close price of the bucket. */
    close: number
    /** Traded volume of the bucket. Hyperliquid trade candles (price trades, volumeVenue hyperliquid): the USD notional of the Hyperliquid taker fills from the fill record (takerBuyUsd + takerSellUsd). 1h, 4h and 1d candles with a Hyperliquid mark price: the exact sum of the Hyperliquid taker fills of every hour in the bucket, once every hour of the bucket is aggregated (about 1 to 2 hours after it closes; never a partial sum), 0 when the archived hours had no trade. Otherwise the quote volume of the trade candle where the venue reports it, else null (USD). */
    volumeUsd: number | null
    /** Traded volume in base units (Hyperliquid units): Σ size of the Hyperliquid taker fills on a Hyperliquid trade candle, else from the trade candle; null where unknown (the hourly volume aggregates hold USD notional only). */
    volumeBase: number | null
    /** Venue the volume was traded on. */
    volumeVenue: "binance" | "hyperliquid" | null
    /** Trades (Hyperliquid taker fills) in the bucket, from the same fill record as volumeUsd; null where volumeUsd is not a Hyperliquid fill sum. */
    trades: number | null
    /** USD notional of the Hyperliquid taker buys in the bucket (aggressor bought); with takerSellUsd the input of a cumulative volume delta. Null where the bucket has no Hyperliquid trade data, 0 for archived hours without a trade (USD). */
    takerBuyUsd: number | null
    /** USD notional of the Hyperliquid taker sells in the bucket (aggressor sold). Null where the bucket has no Hyperliquid trade data, 0 for archived hours without a trade (USD). */
    takerSellUsd: number | null
    /** mark = our Hyperliquid mark samples (every 30 seconds or more often), trades = trade candles of the volume venue (Hyperliquid trade candles from the fill record where volumeVenue is hyperliquid), mixed = both within the bucket. Only with price=oracle: oracle = Hyperliquid oracle price from our samples (not a trade price; no volume). Only with market=spot: spot = trade candle of the coin's Hyperliquid spot pair (data.spot) from the fill record, the newest hours from live trades (provisional). */
    price: "mark" | "trades" | "mixed" | "oracle" | "spot"
    /** true: part of the bucket comes from the live Hyperliquid trades we receive because the fill record does not have its hour yet (about 1 to 2 hours); the bucket is replaced from the fill record then. Also true for a closed bucket shown from our mark samples while its traded volume is still pending (the archive has not delivered its hour and the live trades did not cover all of it): volumeUsd is null until the archive hour arrives. Never complete. */
    provisional: boolean
    /** false when samples are missing in the bucket, it is still forming, it is provisional, or part of its OHLC is derived (rows from before high/low/open were stored; hourly rows compacted after 90 days, whose sample count is not kept). price=oracle: true only when every 5-minute sample of the closed bucket is stored. */
    complete: boolean
    /** Sent (true) on a provisional Hyperliquid trade candle whose live part had a gap that we filled from the venue's 5-minute candle: price, volumeBase and trades are the venue's, but the USD notional and the taker split of that part are not known, so volumeUsd, takerBuyUsd and takerSellUsd are null (no data, not zero) until the fill record's hour replaces the bucket, about 1 to 2 hours later. */
    usdPending?: true
    /** Volume of all venues (API 1.70.0): the USD notional traded in the bucket on every perpetual venue whose stored volume covers the whole bucket, summed; the same sum as the all-venue volume bars of our charts. A venue counts when its stored data covers every part of the bucket, else it is left out of that bucket (never a partial sum, nothing estimated); venues switched off or withheld are left out. Null where no venue covers the bucket, for a bucket the window end `to` cuts, and with price=oracle or market=spot (USD). */
    volumeAllUsd?: number | null
    /** true: a part of volumeAllUsd is still live (Hyperliquid trades the fill record does not have yet, or exchange data of the last minute not settled yet); false when volumeAllUsd is final or null. */
    volumeAllProvisional?: boolean
    /** With volume=venues: the parts of volumeAllUsd, one per venue that covers the whole bucket (empty where none does). */
    volumeByVenue?: ({
      /** Venue (open list: accept unknown values). */
      venue: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "bitget" | "aster" | "dydx" | "gmx"
      /** Notional traded on the venue in the bucket (USD). */
      usd: number
      /** true: a part of the volume of this venue is still live. */
      provisional: boolean
    })[]
  })[]
  /** Only with price=oracle (API 1.33.0): the candles are Hyperliquid oracle prices (price oracle), OHLC from our stored points (5-minute buckets: the last sample of the bucket; after 90 days the last value of each hour), every volume field null. */
  oracle?: {
    /** Who sets the oracle price: hyperliquid (main-dex perps) or deployer (HIP-3: the market's deployer). */
    setBy: "hyperliquid" | "deployer"
    /** HIP-3 dex of the market (the part before the colon, e.g. xyz); null on the main dex. */
    dex: string | null
    /** What the series is. Main dex: Hyperliquid oracle price: the index price Hyperliquid computes from external spot prices, used for funding. Not a trade price. Sampled every 30 seconds or more often. HIP-3: Oracle price set by the market's deployer (HIP-3), used for funding. Not a trade price. */
    note: string
  }
  /** Only with market=spot (API 1.33.0; every Hyperliquid USDC spot pair since 1.34.0, GET /candles/spot-pairs): the Hyperliquid spot pair the candles are traded on (price spot, volumeVenue hyperliquid; volumeUsd, takerBuyUsd and takerSellUsd are notional in the quote token USDC). */
  spot?: {
    /** Spot pair by token names, e.g. UBTC/USDC. */
    pair: string
    /** The pair's coin key in Hyperliquid's data, e.g. @142 (canonical pairs by name, e.g. PURR/USDC). */
    key: string
    /** Base token of the pair, e.g. UBTC. */
    baseToken: string
    /** Quote token of the pair (USDC). */
    quoteToken: string
  }
}

export interface Heatmap {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Price step between rows (0 when there is no data). */
  bucketSize: number
  /** Column times, oldest → newest. */
  times: string[]
  /** Lower edge of each price row, ascending. */
  prices: number[]
  /** cells[timeIndex][priceIndex]: USD that would be liquidated in that bucket at that time (long + short). An empty list with ?cells=sides (the sum of longCells and shortCells). */
  cells: number[][]
  /** Same shape, long positions (below the mark). An empty list with ?cells=total. */
  longCells: number[][]
  /** Same shape, short positions (above the mark). An empty list with ?cells=total. */
  shortCells: number[][]
  /** Mark price per column (null when no snapshot exists for that slot). */
  mark: (number | null)[]
  /** Per column: true when a stored snapshot fills the slot. false = gap (nothing recorded): its cells are 0 only for the shape and are not data. */
  hasSnapshot: boolean[]
  /** Largest cell value (USD). */
  maxUsd: number
  /** Newest snapshot. */
  updatedAt: string | null
  /** Column interval (absent with the deprecated stepMinutes). */
  tf?: "1m" | "5m" | "15m" | "1h" | "4h" | "12h" | "1d"
  /** Column width in minutes. Deprecated: use tf (the column interval; without tf, on the deprecated stepMinutes path, this is the width); still sent until v2. */
  stepMinutes?: number
  /** fine = 0.1 % buckets within ±10 % (every minute, the coins in the 1-minute layer of the venue); wide = 0.5 % buckets within ±50 %. One layer per response. */
  layer?: "fine" | "wide"
  /** Bucket width of the layer as a fraction of the mark (0.001 / 0.005). Deprecated: use bucketFraction (same value). */
  bucketPct?: number
  /** Range of the layer around the mark as a fraction (0.1 / 0.5). Deprecated: use rangeFraction (same value). */
  rangePct?: number
  /** Bucket width of the layer as a fraction of the mark (0.001 = 0.1 %). */
  bucketFraction?: number
  /** Range of the layer around the mark as a fraction (0.5 = ±50 %). */
  rangeFraction?: number
  /** API 1.74.0, with ?levels=all: the levels beyond ±50 % of the price. Absent when none are recorded for the window. */
  far?: {
    /** Fraction of the price beyond which the levels count (0.5 = ±50 %). */
    beyondPct: number
    /** Long levels below price × (1 − beyondPct) in the newest snapshot that records them (USD). */
    longUsd: number
    /** Short levels above price × (1 + beyondPct) in that snapshot (USD). */
    shortUsd: number
    /** That snapshot. */
    at: string
    /** true with ?levels=all: the rows reach from the lowest to the highest stored level (equal rows, each stored bucket whole in one row). */
    all: boolean
    /** The newest live column whose levels beyond ±50 % come from the daily snapshot of every position at or before it (columns stored before the levels beyond were recorded with each snapshot); absent when no column does. */
    dayUntil?: string
  }
  /** With ?clusters=N: the largest buckets above and below the mark of the newest column with a snapshot. */
  clusters?: {
    /** Column the clusters are read from (the newest one with a snapshot). */
    time: string
    /** Mark of that column. */
    mark: number | null
    /** Largest buckets at or above the mark, largest first (short liquidations). */
    above: HeatmapCluster[]
    /** Largest buckets below the mark, largest first (long liquidations). */
    below: HeatmapCluster[]
  } | null
  /** Per column: exact time of the snapshot drawn (the first one inside the column; the newest one in a live column); null = gap. */
  snapshotAt?: (string | null)[]
  /** The last column is still running and shows the newest snapshot. */
  live?: boolean
  /** Per column: share (0–1) of the mapped USD whose wallet was re-read within the cadence before the snapshot (fine 1 min, wide 5 min); null = unknown. */
  freshUsdShare?: (number | null)[]
  /** Per column: USD-weighted median age of the mapped positions in seconds; null = unknown. */
  ageP50Sec?: (number | null)[]
  /** Venue layer of the answer (present with ?venue=lighter | lighter_rh | dydx | gmx | all; absent = Hyperliquid). */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx" | "all"
  /** venue=all: per venue, the columns it contributed a snapshot to (a venue without one adds nothing to that column). */
  venueColumns?: ({
    /** Trading venue the row comes from. */
    venue: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
    /** Per column: the venue contributed a snapshot. */
    present: boolean[]
  })[]
  /** With tf on Hyperliquid: per column, where its snapshot comes from. tracked = the live layer of the tracked wallets. tf=1d: all_positions = the daily history of every open Hyperliquid position (one snapshot shortly after 00:00 UTC), used for every day it covers; tracked only for days it does not cover yet (normally today). Intraday tf (1m to 12h): reconstructed (not returned since 1.22.0) = no live snapshot was stored in the column, so it shows the levels of all positions reconstructed from fills between two daily snapshots (snapshotAt = the 15-min reconstruction step at or before the column start; see reconBaseAt, reconSinceBaseSec, reconAssumedShare, reconQuality); daily_fill = no live snapshot and no reconstruction, so it shows the newest daily snapshot of all positions before the column end, at most 24 hours older than its start (snapshotAt = that snapshot). Neither has freshness figures; clusters use the newest tracked column. The sources differ in scale (all positions vs the tracked part); null = gap. */
  columnSource?: ("all_positions" | "daily_fill" | "reconstructed" | "tracked" | null)[]
  /** Per column, where its data comes from: live = a snapshot of the live collection (tracked wallets; also every column of venue=lighter / all and of the deprecated stepMinutes path); reconstructed_fills (not returned since 1.22.0) = reconstructed from fills between two daily snapshots of all positions; daily_snapshot = the daily snapshot of all positions (tf=1d history or an intraday daily fill); null = gap. ?columns=live keeps only the live columns. */
  dataSource?: ("live" | "reconstructed_fills" | "daily_snapshot" | null)[]
  /** Not returned since 1.22.0 (measured values only). Reconstructed columns only (null elsewhere; absent when the window has none): time of the real daily snapshot of all positions the reconstruction was replayed from (the nearer one). Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2. */
  reconBaseAt?: (string | null)[]
  /** Not returned since 1.22.0 (measured values only). Reconstructed columns only: seconds from reconBaseAt to the reconstruction step; negative = before that snapshot (replayed back in time from the next day's snapshot). |value| is at most about 12 hours. Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2. */
  reconSinceBaseSec?: (number | null)[]
  /** Not returned since 1.22.0 (measured values only). Reconstructed columns only: share (0–1) of the mapped USD whose margin type or entry price had to be assumed (a position the fills opened without a known setting). Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2. */
  reconAssumedShare?: (number | null)[]
  /** Not returned since 1.22.0 (measured values only). Reconstructed columns only: how the reconstruction of this coin and day scored when replayed all the way to the other daily snapshot (worst case, 24 hours): pass = long and short USD within 10 %, bucket error at most 0.25, correlation at least 0.9 and closer than carrying the snapshot forward; warn = within 30 % and correlation at least 0.8; fail = worse (deposits, withdrawals and transfers between accounts are not in the fills); unvalidated = not checked yet. Deprecated: use dataSource (every column is measured since 1.22.0, so this field is never sent); removed in v2. */
  reconQuality?: ("pass" | "warn" | "fail" | "unvalidated" | null)[]
}

export interface OiBand {
  /** Lower edge of the band (USD, inclusive). */
  priceLo: number
  /** Upper edge of the band (USD, exclusive). */
  priceHi: number
  /** Open interest added while the price was in this band, as each exchange counts it (Bybit long plus short): the sum of the positive 5-minute changes, in contracts valued at the step price; null = withheld (USD). */
  addedUsd: number | null
  /** Open interest removed while the price was in this band (sum of the negative changes, as a positive number); null = withheld (USD). */
  removedUsd: number | null
  /** addedUsd minus removedUsd; null = withheld (USD). */
  netUsd: number | null
  /** 5-minute steps with a change whose price was in this band. */
  steps: number
  /** Venues with a change in this band. */
  venues: ("binance" | "bybit" | "hyperliquid" | "lighter" | "gate" | "htx" | "kucoin" | "bitget" | "aster")[]
  /** Per venue (only venues that are not withheld). */
  byVenue?: {
    /** The part of binance in this band. */
    binance?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of bybit in this band. */
    bybit?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of hyperliquid in this band. */
    hyperliquid?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of lighter in this band. */
    lighter?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of gate in this band. */
    gate?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of htx in this band. */
    htx?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of kucoin in this band. */
    kucoin?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of bitget in this band. */
    bitget?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
    /** The part of aster in this band. */
    aster?: {
      /** Added (USD). */
      addedUsd: number
      /** Removed (USD). */
      removedUsd: number
      /** Steps with a change. */
      steps: number
    }
  }
  /** true: amounts left out: the sum over the exchanges of this band would be one withheld exchange's own figure. */
  withheld?: boolean
}

export interface HeatmapOpenInterest {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** The venue asked for (all = every enabled exchange of the default layer, summed per band; any other value = that venue alone). */
  venue: "all" | "binance" | "bybit" | "hyperliquid" | "lighter" | "gate" | "htx" | "kucoin" | "bitget" | "aster"
  /** Venues read for this answer (enabled ones). */
  venues: ("binance" | "bybit" | "hyperliquid" | "lighter" | "gate" | "htx" | "kucoin" | "bitget" | "aster")[]
  /** Window start. */
  from: string
  /** Window end. */
  to: string
  /** Window in hours. */
  hours: number
  /** Hyperliquid mark now (the band width is a round step near bandFraction of it). */
  mark: number | null
  /** Width of a price band (USD); 0 without a price. */
  bandSize: number
  /** Band width asked for, fraction of the price (0.005 = 0.5 %). */
  bandFraction: number
  /** Length of one step: two consecutive 5-minute buckets of our collection. */
  stepMinutes: number
  /** Steps with a change of open interest in the window (all exchanges read). */
  steps: number
  /** Of those, steps whose price range crossed a band edge (counted in the band of their middle price). */
  spanningSteps: number
  /** First step with data in the window. */
  firstStep: string | null
  /** Last step with data in the window. */
  lastStep: string | null
  /** Days of 5-minute open interest kept (older history is hourly and not used). */
  fullResolutionDays: number
  /** Sums over the rows of this object. */
  totals: {
    /** Open interest added over the published bands (USD). */
    addedUsd: number
    /** Open interest removed over the published bands (USD). */
    removedUsd: number
    /** addedUsd minus removedUsd (USD). */
    netUsd: number
    /** Bands without amounts (a single withheld exchange would be readable from them). */
    withheldBands: number
  }
  /** Price bands with a change, lowest first. */
  bands: OiBand[]
}

export interface WalletBand {
  /** Lower edge of the band (USD, inclusive). */
  priceLo: number
  /** Upper edge of the band (USD, exclusive). */
  priceHi: number
  /** Signed distance from the mark to priceLo, fraction (−0.03 = 3 % below). */
  distance: number | null
  /** Tracked positions with their liquidation price in the band now (all of them). */
  positions: number
  /** Notional of those long positions (USD). */
  longUsd: number
  /** Notional of those short positions (USD). */
  shortUsd: number
  /** Newest poll among those positions. */
  updatedAt: string | null
  /** The largest of them, largest first (limit). */
  wallets: ZoneWallet[]
  /** clusters only: long liquidations of this level in the current liquidation map (USD). */
  longLevelUsd?: number
  /** clusters only: short liquidations of this level in the current liquidation map (USD). */
  shortLevelUsd?: number
}

export interface ZoneWallet {
  /** Hyperliquid address, lowercase. */
  address: string
  /** Wallet label (leaderboard display name). */
  label: string | null
  side: Side
  /** Notional (USD). */
  positionUsd: number
  /** Size in coins. */
  size: number
  /** Entry price. */
  entryPx: number | null
  /** Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral. */
  leverage: number | null
  /** cross | isolated */
  leverageType: string | null
  /** Liquidation price. */
  liqPx: number | null
  /** Signed distance from the mark to the liquidation price, fraction (−0.12 = 12 % below the mark). */
  liqDistance: number | null
  /** Account value (USD). */
  accountValue: number | null
  /** When the wallet was last read. */
  updatedAt: string
  /** The wallet page on the website. */
  url: string
}

export interface HeatmapWallets {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark now. */
  mark: number | null
  /** Row width of the current liquidation map (USD). */
  bucketSize: number | null
  /** Time of the current liquidation map. */
  mapUpdatedAt: string | null
  /** One band (lo / hi or price), or the clusters largest levels above the mark, then below it. */
  bands: WalletBand[]
}

export interface StressWallet {
  /** Hyperliquid address, lowercase. */
  address: string
  /** Display label of the wallet (a label with a cited source, else its self-chosen leaderboard name), or null. */
  label: string | null
  /** long or short. */
  side: string
  /** Position notional at the mark of the last read (USD). */
  positionUsd: number
  /** Liquidation price Hyperliquid reported at the last read. */
  liqPx: number | null
  /** Leverage set for the market as Hyperliquid reports it (the cap of the margin, see leverageType), not notional ÷ account value. */
  leverage: number | null
  /** cross | isolated */
  leverageType: string | null
  /** When the wallet was last read. */
  updatedAt: string
  /** The wallet page on the website. */
  url: string
}

export interface StressSlice {
  /** Notional of the tracked positions whose liquidation price lies in the range (USD). */
  usd: number
  /** Those positions. */
  positions: number
  /** Their wallets (one position per wallet and coin, so the same count on Hyperliquid). */
  wallets: number
  /** usd / tracked notional of the coin, both sides (fraction). */
  share: number | null
  /** Resting orders of the stored Hyperliquid order book in the same range (USD): bids for a fall, asks for a rise. null without a stored book or outside the plan (depthIncluded). */
  depthUsd: number | null
  /** false = the stored book does not reach the end of the range, depthUsd counts what it shows. */
  depthComplete: boolean | null
  /** The largest of those positions, largest first (one per band without a plan with the list). */
  largest: StressWallet[]
}

export interface StressBand {
  /** Signed move from the mark, fraction (-0.05 = a 5 % fall). */
  move: number
  /** mark × (1 + move). */
  price: number
  /** The side a move this way liquidates: long for a fall, short for a rise. */
  side: string
  /** From the previous move of the same direction (or the mark) to this one. */
  band: StressSlice
  /** From the mark to this move. */
  cumulative: StressSlice
}

export interface StressHitRate {
  /** The fixed move whose band this is (signed fraction). */
  move: number
  /** long or short. */
  side: string
  /** Distance range of the band from the price, in percent ("2–5%"). */
  range: string
  /** Horizon of the measurement (24). */
  horizonHours: number
  /** Scored past clusters of this coin and side in the range. */
  n: number
  /** Of those, reached by the price within the horizon. */
  reached: number
  /** reached / n (fraction). A past measurement, not a forecast. */
  rate: number
  /** n below 30. */
  small: boolean
}

export interface Stress {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark now. */
  mark: number | null
  /** Time of the mark. */
  markAt: string | null
  /** Newest read among the counted positions. */
  asOf: string | null
  /** ok; few = below the shared lower bound of a meaningful map (minimum); none = no tracked position within reach; no_mark = no Hyperliquid mark. */
  state: "ok" | "few" | "none" | "no_mark"
  /** The shared lower bound below which state is few. */
  minimum: {
    /** Least notional with a reachable liquidation price (USD). */
    mappedUsd: number
    /** Least positions with a reachable liquidation price. */
    positions: number
  }
  /** Every current tracked position of the coin, with or without a liquidation price. */
  tracked: {
    /** Current tracked positions of the coin. */
    positions: number
    /** Their wallets. */
    wallets: number
    /** Their notional, both sides (USD). */
    usd: number
    /** Long notional (USD). */
    longUsd: number
    /** Short notional (USD). */
    shortUsd: number
    /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
    openInterestOneSideUsd: number | null
    /** Hyperliquid open interest of the coin (USD, long plus short). */
    openInterestUsd: number | null
    /** usd / openInterestUsd, at most 1 (fraction). */
    coverage: number | null
  }
  /** Positions with a liquidation price on the side the price can reach it from (not already past it). */
  mapped: {
    /** Positions with a liquidation price the price can reach from the mark. */
    positions: number
    /** Their notional (USD). */
    usd: number
  }
  /** Moves of 1, 2, 5, 10 and 20 % each way, ascending by move. */
  bands: StressBand[]
  /** The custom move (move parameter), else null. */
  custom: {
    /** The custom move as read (signed fraction on the 0.5 % grid). */
    move: number
    /** mark × (1 + move). */
    price: number
    /** long or short. */
    side: string
    /** Cumulative notional from the mark to the move (USD). */
    usd: number
    /** Those positions. */
    positions: number
    /** Resting orders in the same range (USD). */
    depthUsd: number | null
    /** false = the stored book does not reach the end of the range. */
    depthComplete: boolean | null
    /** The largest of those positions. */
    largest: StressWallet[]
  } | null
  /** Tracked positions no move within ±20 % reaches. */
  excluded: {
    /** Already past their liquidation price at this mark. */
    crossed: {
      /** Number of positions. */
      positions: number
      /** Notional (USD). */
      usd: number
    }
    /** No liquidation price reported (the margin covers the position). */
    noLiqPx: {
      /** Number of positions. */
      positions: number
      /** Notional (USD). */
      usd: number
    }
    /** Liquidation price more than 20 % from the mark. */
    beyond: {
      /** Number of positions. */
      positions: number
      /** Notional (USD). */
      usd: number
    }
  }
  /** The Hyperliquid order book the depth comes from, null without one or outside the plan. */
  book: {
    /** hyperliquid */
    venue: string
    /** Time of the stored book. */
    at: string | null
    /** Lowest price the stored book covers. */
    lo: number
    /** Highest price the stored book covers. */
    hi: number
  } | null
  /** The plan includes the book depth per band (Pro, Desk and Business; free key and keyless: not included). The same on every coin. */
  depthIncluded: boolean
  /** Past measurement per band up to 10 %, only from 10 scored observations of this coin. */
  hitRates: StressHitRate[]
  /** First stored cluster observation of the coin. */
  hitSince: string | null
  /** What the plan of this caller includes. */
  plan: {
    /** Positions listed per band for this caller. */
    largestPerBand: number
    /** A custom move is part of the plan. */
    customMove: boolean
  }
  /** How the numbers are computed. */
  method: string
}

export interface ConcentrationSide {
  /** Tracked notional of the side (USD). */
  usd: number
  /** Wallets with a position on the side. */
  wallets: number
  /** Share of the side held by its largest wallet (fraction). */
  top1: number | null
  /** Share held by its 5 largest wallets (fraction). */
  top5: number | null
  /** Share held by its 10 largest wallets (fraction). */
  top10: number | null
}

export interface ConcentrationChange {
  /** Change of the long shares (fraction, now minus 24 h ago). */
  long: {
    /** Change of the share of the largest wallet (fraction). */
    top1: number | null
    /** Change of the share of the 5 largest wallets (fraction). */
    top5: number | null
    /** Change of the share of the 10 largest wallets (fraction). */
    top10: number | null
  }
  /** Change of the short shares (fraction, now minus 24 h ago). */
  short: {
    /** Change of the share of the largest wallet (fraction). */
    top1: number | null
    /** Change of the share of the 5 largest wallets (fraction). */
    top5: number | null
    /** Change of the share of the 10 largest wallets (fraction). */
    top10: number | null
  }
  /** Wallets the comparison covers (tracked for at least 24 hours). */
  wallets: number
  /** Recorded position changes read for the window. */
  changes: number
}

export interface Concentration {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark now. */
  mark: number | null
  /** Newest read among the counted positions. */
  asOf: string | null
  /** ok; few = fewer than 5 wallets on a side or less than $250K tracked; none = no tracked position. */
  state: "ok" | "few" | "none"
  /** The long side. */
  long: ConcentrationSide
  /** The short side. */
  short: ConcentrationSide
  /** Tracked notional of both sides (USD). */
  trackedUsd: number
  /** The largest single position of either side. */
  largest: {
    /** Hyperliquid address, lowercase. */
    address: string
    /** Display label of the wallet (a label with a cited source, else its self-chosen leaderboard name), or null. */
    label: string | null
    /** long or short. */
    side: string
    /** Notional (USD). */
    positionUsd: number
    /** positionUsd / trackedUsd (fraction). */
    share: number | null
    /** The wallet page on the website. */
    url: string
  } | null
  /** The shares now minus 24 hours ago over the wallets tracked for at least 24 hours; null when the changes of the window cannot be read in full, and for state few. */
  change24h: ConcentrationChange | null
  /** How the numbers are computed. */
  method: string
}

export interface VaultRow {
  /** Rank in this list. */
  rank: number
  /** Vault address. */
  address: string
  /** Vault name as set by its leader. */
  name: string | null
  /** Address of the vault leader. */
  leader: string | null
  /** Total value locked (USD). */
  tvl: number | null
  /** Annual percentage rate as reported (fraction, 0.12 = 12 %). */
  apr: number | null
  /** PnL of the last day (USD), as reported by the venue: mark-to-market, including unrealized PnL of open positions. Read with the vault list about once a day (meta.updatedAt is the read time). */
  pnlDay: number | null
  /** PnL of the last week (USD), as pnlDay. */
  pnlWeek: number | null
  /** PnL of the month window of the venue (USD), as pnlDay: realized and unrealized together. */
  pnlMonth: number | null
  /** PnL since creation (USD), as pnlDay. */
  pnlAll: number | null
  /** Days since creation. */
  ageDays: number | null
  /** Creation time of the vault. */
  createdAt: string | null
  /** Followers listed (read for the largest open vaults). */
  followers: number | null
  /** The listed followers reached the list maximum: at least this many. */
  followersCapped: boolean
  /** Leader commission (fraction). */
  leaderCommission: number | null
  /** The vault is closed. */
  isClosed: boolean
  /** The vault takes deposits (null = not read). */
  allowDeposits: boolean | null
  /** normal, parent or child (child vaults are left out). */
  relationship: string | null
}

export interface Vaults {
  /** top (Free: the 25 largest by TVL) or full. */
  board: string
  /** Sort column. */
  sort: string
  /** Vaults matching the filters. */
  total: number
  /** First day of our daily vault history (YYYY-MM-DD). */
  historySince: string | null
  /** Vaults with followers and commission read. */
  detailsCovered: number
  /** One row per vault, in the chosen order. */
  vaults: VaultRow[]
}

export interface BuybackWindow {
  /** HYPE bought. */
  hype: number
  /** USD spent. */
  usd: number
  /** Average price (USD per HYPE). */
  avgPx: number | null
  /** Fills. */
  fills: number
  /** Our collection covers the whole window. */
  complete: boolean
}

export interface HyperliquidProtocol {
  /** Start of our collection of the Assistance Fund fills. */
  since: string | null
  /** Recorded gaps of the collection. */
  gaps: {
    /** Gap start. */
    from: string
    /** Gap end. */
    to: string
  }[]
  /** Last 24 hours, 7 days, 30 days and since the start of our collection. */
  windows: {
    /** Last 24 hours. */
    h24: BuybackWindow
    /** Last 7 days. */
    d7: BuybackWindow
    /** Last 30 days. */
    d30: BuybackWindow
    /** Since the start of our collection. */
    all: BuybackWindow
  }
  /** Buybacks per UTC day, newest first. */
  daily: ({
    /** UTC day. */
    day: string
    /** HYPE bought that day. */
    hype: number
    /** USD spent that day. */
    usd: number
    /** Average price (USD per HYPE). */
    avgPx: number | null
    /** Fills that day. */
    fills: number
    /** Our collection covers the whole day. */
    complete: boolean
    /** Today, still running. */
    today: boolean
  })[]
  /** Newest buyback fills. */
  recent: ({
    /** Fill time. */
    ts: string
    /** Price (USD per HYPE). */
    px: number
    /** HYPE bought. */
    sz: number
    /** USD spent. */
    usd: number
    /** Transaction hash. */
    hash: string | null
  })[]
  /** Holdings of the Assistance Fund. */
  holdings: {
    /** HYPE held. */
    hype: number | null
    /** USD paid for the HYPE held. */
    entryNtl: number | null
    /** Average entry price (USD per HYPE). */
    avgEntry: number | null
    /** USDC held. */
    usdc: number | null
    /** When read. */
    at: string
  } | null
  /** HYPE supply. */
  supply: {
    /** Total HYPE supply. */
    total: number | null
    /** Circulating HYPE supply. */
    circulating: number | null
    /** When read. */
    at: string
  } | null
  /** HYPE mark on Hyperliquid. */
  hypeMark: number | null
  /** HLP, the protocol vault. */
  hlp: {
    /** When read. */
    ts: string
    /** Vault name. */
    name: string
    /** Vault address. */
    address: string
    /** APR as reported (fraction). */
    apr: number | null
    /** Account value (USD). */
    tvl: number | null
    /** PnL since creation (USD). */
    pnlAll: number | null
    /** PnL of the last month (USD). */
    pnlMonth: number | null
    /** PnL of the last week (USD). */
    pnlWeek: number | null
    /** PnL of the last day (USD). */
    pnlDay: number | null
    /** [ms, USD] points (all time, at most 400). */
    accountValue: number[][]
    /** [ms, USD] points (all time, at most 400). */
    pnl: number[][]
  } | null
  /** Newest stored value. */
  updatedAt: string | null
}

export interface CorrStat {
  /** Correlation of daily returns, -1 to 1. */
  corr: number | null
  /** Beta to BTC. */
  beta: number | null
  /** Daily returns both coins have in the window. */
  days: number
}

export interface Correlation {
  /** The reference coin (BTC). */
  base: string
  /** Windows of your plan: 30 (every plan), 90 (every plan), 365 (Pro and up). */
  windowsDays: number[]
  /** One row per coin; a window outside your plan is left out. */
  coins: {
    /** Coin. */
    coin: string
    /** Correlation and beta to BTC over the last 30 days. */
    d30?: CorrStat
    /** Over the last 90 days (every plan). */
    d90?: CorrStat
    /** Over the last 365 days (Pro and up). */
    d365?: CorrStat
  }[]
}

export interface ClusterObservation {
  /** Observation id (the id column of the dataset files cluster_observations and cluster_hits). */
  id: number
  /** When the cluster was recorded. */
  observedAt: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** long or short: the side whose positions the cluster would liquidate. */
  side: string
  /** Lower edge of the price bucket. */
  bucketPx: number
  /** Upper edge of the price bucket. */
  bucketTop: number
  /** Position notional that would be liquidated in the bucket (USD). */
  usd: number
  /** Tracked positions in the bucket. */
  positions: number
  /** Hyperliquid mark at the observation. */
  mark: number
  /** Distance from the mark to the near edge of the bucket, in percent. */
  distancePct: number
  /** Rank among the clusters of its side at the observation (1 = largest). */
  rank: number
  /** Horizon the outcome is given for. */
  horizonHours: number
  /** reached | not_reached | open (observed less than the horizon ago). */
  outcome: string
  /** First touch by the sampled Hyperliquid mark within the horizon. */
  reachedAt: string | null
  /** Minutes from the observation to the touch. */
  minutesToReach: number | null
}

export interface Scoreboard {
  /** How clusters are recorded and scored. */
  method: string
  /** The fixed rules behind the numbers. */
  rules: {
    /** Smallest recorded cluster (USD). */
    minUsd: number
    /** Clusters recorded per coin and side at most (the largest buckets). */
    topN: number
    /** Clusters within this many percent of the mark are recorded. */
    rangePct: number
    /** The same bucket is recorded at most once per this many hours. */
    repeatHours: number
    /** Horizons in hours. */
    horizons: number[]
    /** Below this many scored clusters no rate is given. */
    minSample: number
    /** Below this many scored clusters a rate is flagged small. */
    smallSample: number
    /** Distance bands of the comparison (percent from the mark to the near edge). */
    distanceBands: string[]
  }
  /** Per coin, most scored clusters first (ALL first without coin). */
  coins: ({
    /** Coin, or ALL for every coin. */
    coin: string
    /** First observation. */
    since: string | null
    /** One entry per horizon (4, 24, 72 hours). */
    horizons: ({
      /** Horizon in hours. */
      horizonHours: number
      /** Scored clusters (observed at least the horizon ago). */
      clusters: number
      /** Of those, touched by the price within the horizon. */
      reached: number
      /** reached / clusters (fraction). */
      hitRate: number | null
      /** Median minutes to the touch over the reached ones. */
      medianMinutesToReach: number | null
      /** Median distance from the mark in percent. */
      medianDistancePct: number | null
    })[]
  })[]
  /** With coin: the big clusters of its liquidation map now and how often similar past ones were reached; null without coin. */
  current: {
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    /** Hyperliquid mark now. */
    mark: number | null
    /** Time of the current liquidation map. */
    mapUpdatedAt: string | null
    /** The big clusters of the liquidation map now (same rule as the recorded ones). */
    clusters: ({
      side: Side
      /** Lower edge of the bucket (USD). */
      bucketPx: number
      /** Upper edge of the bucket (USD). */
      bucketTop: number
      /** Liquidations in the bucket (USD). */
      usd: number
      /** Tracked positions in the bucket. */
      positions: number
      /** Percent from the mark to the near edge of the bucket. */
      distancePct: number
      /** 1 = the largest of its coin now. */
      rank: number
      /** Distance band of the comparison. */
      distanceBand: string
      /** coin = past clusters of this coin; all_coins = this coin had fewer than minSample scored at 24 hours, so every coin (same side and band). */
      scope: "coin" | "all_coins"
      /** How often past clusters like it were reached, per horizon. */
      horizons: ({
        /** Horizon in hours. */
        horizonHours: number
        /** Scored past clusters like it. */
        n: number
        /** Of those, reached within the horizon. */
        reached: number
        /** reached / n (fraction); null below minSample. */
        rate: number | null
        /** 95 % Wilson interval [low, high] (fractions). */
        ci: number[] | null
        /** n is at least minSample but below smallSample. */
        small: boolean
      })[]
    })[]
  } | null
}

export interface HeatmapCluster {
  /** Lower edge of the price bucket. */
  price: number
  /** Long + short that would be liquidated in the bucket (USD). */
  usd: number
  /** Long positions (USD). */
  longUsd: number
  /** Short positions (USD). */
  shortUsd: number
  /** Signed distance from the mark, fraction (−0.03 = 3 % below). */
  distance: number | null
}

export interface LiquidationSummary {
  /** Window in hours. */
  hours: number
  /** Total (USD). */
  totalUsd: number
  /** Long positions liquidated (USD). */
  longUsd: number
  /** Short positions liquidated (USD). */
  shortUsd: number
  /** Number of items (liquidations, positions …) in the group. */
  count: number
  /** One row per venue. An exchange that is withheld (meta.restricted) has no row; its liquidations are then inside the totals over venues only. */
  byVenue: {
    /** Trading venue the row comes from. */
    venue: string
    /** Long (USD). */
    longUsd: number
    /** Short (USD). */
    shortUsd: number
    /** Number of items (liquidations, positions …) in the group. */
    count: number
    /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
    differentAsset?: string
  }[]
  /** The 50 coins with the most USD. */
  byCoin: {
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    /** Long (USD). */
    longUsd: number
    /** Short (USD). */
    shortUsd: number
    /** Number of items (liquidations, positions …) in the group. */
    count: number
  }[]
  /** Largest single liquidation in the window (of a venue the API serves), null when there is none. */
  largest: Liquidation | null
  /** Hourly series, oldest → newest. null = the hour is not covered (before coveredSince, a CEX stream was silent for more than 30 min inside it, or nothing was recorded in it); 0 = covered, nothing liquidated. */
  series: ({
    /** Start of the UTC hour. */
    t: string
    /** Long; null = hour not covered (USD). */
    longUsd: number | null
    /** Short; null = hour not covered (USD). */
    shortUsd: number | null
    /** Only on an hour that is not covered by every venue (longUsd and shortUsd are null) but by some: the sums of exactly those venues. Absent when no venue covered the hour and on a fully covered hour. */
    partial?: {
      /** The venues that covered the hour. */
      venues: string[]
      /** Long, these venues only (USD). */
      longUsd: number
      /** Short, these venues only (USD). */
      shortUsd: number
    }
  })[]
  /** From when every venue stream was collected (totals before that are incomplete). */
  coveredSince: string | null
  /** Newest stored liquidation in the window. */
  updatedAt: string | null
  /** Liquidations before this time are kept as hourly sums only (single events 120 days, then hourly sums): they count in totals, per venue / coin and the series. Of those hours every Hyperliquid liquidation (no time limit) and the exchange liquidations of $10,000 or more (3 years) are kept as single events: largest is the largest single event after this time or, when bigger, the largest kept single event before it. null = no compacted hours in the window. */
  hourlySumsBefore?: string | null
  /** Minutes of the window in which no data was collected, so those liquidations are missing from every total. Absent when 0. */
  offlineMinutes?: number
}

export interface LiquidationsByPrice {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Window in hours as applied (clamped to 90 days and to the plan history; meta.warnings says so). */
  hours: number
  /** Window start: the whole hour `hours` back, never before the plan history (meta.access.historyFrom). */
  from: string
  /** Window end, exclusive: the start of the current minute. */
  to: string
  /** Newest mark price of the coin on a venue the API serves (Hyperliquid first, else the largest open interest); null when none has one. */
  priceNow: number | null
  /** Price step of the rows in USD: each row covers priceLow up to priceHigh. null when no print of the coin is stored in the window. */
  step: number | null
  /** The venue filter of the request: all or one venue. */
  venue: string
  /** Every venue the API serves with prints in the window, also when venue picks one; most USD first. */
  venues: {
    /** Trading venue the row comes from. */
    venue: string
    /** Liquidated (USD). */
    usd: number
    /** Number of items (liquidations, positions …) in the group. */
    count: number
    /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
    differentAsset?: string
  }[]
  /** Every print of the window (of the venue filter), the ones outside the rows included. */
  totals: {
    /** Liquidated longs (USD). */
    longUsd: number
    /** Liquidated shorts (USD). */
    shortUsd: number
    /** Prints without a side (USD). */
    unknownUsd: number
    /** Prints in the window. */
    count: number
    /** Prints at the thin ends of the price range (0.5 % of the USD at each end): counted in the totals, not drawn as rows (USD). */
    outsideUsd: number
    /** Prints at the thin ends of the price range. */
    outsideCount: number
  }
  /** The narrowest run of rows that holds at least half of the USD of the window (the prints outside the rows included); null without prints. */
  halfBand: {
    /** Lower edge of the band. */
    low: number
    /** Upper edge of the band (exclusive). */
    high: number
    /** Share of the USD of the window inside the band, fraction (at least 0.5). */
    share: number
    /** Liquidated longs in the band (USD). */
    longUsd: number
    /** Liquidated shorts in the band (USD). */
    shortUsd: number
  } | null
  /** One row per price step, lowest price first; a step without prints is a row of zeros. */
  rows: {
    /** Lower edge of the price step (inclusive). */
    priceLow: number
    /** Upper edge of the price step (exclusive). */
    priceHigh: number
    /** Liquidated longs (USD). */
    longUsd: number
    /** Liquidated shorts (USD). */
    shortUsd: number
    /** Prints without a side (USD). */
    unknownUsd: number
    /** Prints of liquidated longs. */
    longCount: number
    /** Prints of liquidated shorts. */
    shortCount: number
  }[]
}

export interface LongShortRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid from the tracked positions; null when no tracked position exists. */
  hl: {
    /** Tracked long notional (USD). */
    longUsd: number
    /** Tracked short notional (USD). */
    shortUsd: number
    /** Tracked wallets with a long position. */
    longAccounts: number
    /** Tracked wallets with a short position. */
    shortAccounts: number
    /** longUsd / shortUsd. */
    ratio: number | null
  } | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string | null
  /** History only (a request with from, to or interval): start of the bucket. */
  t?: string
  /** Exchange id to what it lists. Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
  differentAssets?: Record<string, string>
  /** Binance long/short account ratios (only while Binance is switched on and we may pass it on through the API). */
  binance?: {
    /** Long / short accounts. */
    accountRatio: number | null
    /** Top traders, accounts. */
    topAccountRatio: number | null
    /** Top traders, positions. */
    topPositionRatio: number | null
  } | null
  /** Bybit long/short account ratio (only while Bybit is switched on and we may pass it on through the API). */
  bybit?: {
    /** Long / short accounts. */
    accountRatio: number | null
  } | null
  /** Gate long/short ratios (5-minute statistics of the exchange). API 1.59.0. */
  gate?: {
    /** Long / short accounts. */
    accountRatio: number | null
    /** Top traders, accounts. */
    topAccountRatio: number | null
    /** Top traders, positions. */
    topPositionRatio: number | null
  } | null
  /** HTX long/short ratios of the top traders; HTX publishes no ratio of all accounts. API 1.59.0. */
  htx?: {
    /** Top traders, accounts (buy / sell). */
    topAccountRatio: number | null
    /** Top traders, positions (buy / sell). */
    topPositionRatio: number | null
  } | null
  /** API 1.93.0, board only (no time window): per measure with a value now, keyed like the series of GET /long-short/{coin}/history (hyperliquid = USD ratio of the tracked positions, hyperliquid_accounts, binance, binance_top_account, binance_top_position, bybit, ...), the ratio 4 h, 24 h, 7 d and 30 d ago (API 1.95.0: 30 d on every plan, 90 d and 1 y from Pro on, by the plan's history) and the change since. */
  changes?: Record<string, LongShortChange>
}

export interface LongShortChange {
  /** Ratio about 4 hours ago: the stored value closest to that moment, accepted within half the step of the stored values there, at least an hour and at most 12 hours (an hour where values are stored hourly or finer, the day's value where only daily values are stored; API 1.96.0); null where the history does not reach. */
  ago4h: number | null
  /** Ratio now / ago4h - 1. */
  change4h: number | null
  /** Ratio about 24 hours ago (same rule). */
  ago24h: number | null
  /** Ratio now / ago24h - 1. */
  change24h: number | null
  /** Ratio about 7 days ago (same rule). */
  ago7d: number | null
  /** Ratio now / ago7d - 1. */
  change7d: number | null
  /** Ratio about 30 days ago (same rule). API 1.95.0, every plan. */
  ago30d: number | null
  /** Ratio now / ago30d - 1. API 1.95.0. */
  change30d: number | null
  /** Ratio about 90 days ago (same rule). API 1.95.0, only with at least 90 days of history (a free key and up since API 1.98.0; Pro and up before); absent otherwise. */
  ago90d?: number | null
  /** Ratio now / ago90d - 1. API 1.95.0, same keys. */
  change90d?: number | null
  /** Ratio about 1 year ago (same rule). API 1.95.0, only on plans with a year of history (Pro and up); absent otherwise. */
  ago1y?: number | null
  /** Ratio now / ago1y - 1. API 1.95.0, same plans. */
  change1y?: number | null
}

export interface WhaleRow {
  /** Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2). */
  address: string
  /** Label, else the self-chosen leaderboard name. */
  label: string | null
  /** Evidence link of a label, "curated-label" (a label without a link) or "hyperliquid-leaderboard" (self-chosen name, unverified). */
  labelSource: string | null
  /** Account value (USD). */
  accountValue: number | null
  /** 30-day PnL (USD). */
  pnlMonth: number | null
  /** All-time PnL (USD). */
  pnlAllTime: number | null
  /** Open notional (USD). */
  positionsUsd: number
  /** Number of open positions. */
  positionCount: number
  /** Largest position. */
  top: {
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    side: Side
    /** Notional (USD). */
    usd: number
    /** Leverage as the venue reports it with the position. Hyperliquid and Lighter: the leverage set for the market (the cap of the margin, see leverageType); a cross position is backed by the whole account, so its liquidation price follows the account value, not this number. dYdX: open notional ÷ equity of the subaccount. GMX: position size ÷ collateral. */
    leverage: number | null
    /** Liquidation price of the position: as the venue reports it (Hyperliquid, Lighter), or computed by us from the position's margin and the venue's rules where the venue reports none (dYdX, GMX). */
    liqPx: number | null
    /** Signed fraction. */
    liqDistance: number | null
  } | null
  /** Fill-confirmed liquidations in the stored history (null for Lighter accounts: liquidations are not attributed per account). */
  liquidations: number | null
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string | null
  /** Venue of the position (present for the rows of the other venues; absent = Hyperliquid). */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Lighter: the account’s Ethereum address. */
  l1Address?: string | null
  /** Venues other than Hyperliquid (API 1.62.0): the wallet the account belongs to (dYdX owner, GMX address, Lighter index). */
  wallet?: string
  /** Venues other than Hyperliquid: the wallet page on Blockmetric. */
  walletUrl?: string
}

/** Which wallets the stop map covers (the largest tracked wallets in the rotation, main dex only). */
export interface StopCoverage {
  /** Wallets whose open orders were read within the freshness limit (default 3 h). */
  walletsFresh: number
  /** Of those, wallets with at least one order (on this coin, when a coin is given). */
  walletsWithOrders: number
  /** Oldest open-orders read among the covered wallets. */
  oldestFetch: string | null
  /** Newest open-orders read among the covered wallets. */
  newestFetch: string | null
}

export interface StopBucket {
  /** Lower edge of the price bucket. */
  px: number
  /** Upper edge. */
  top: number
  /** Sell stop orders (trigger when the price falls to them) (USD). */
  stopSellUsd: number
  /** Buy stop orders (trigger when the price rises to them) (USD). */
  stopBuyUsd: number
  /** Sell take-profit orders (USD). */
  tpSellUsd: number
  /** Buy take-profit orders (USD). */
  tpBuyUsd: number
  /** Number of orders. */
  orders: number
  /** Number of distinct wallets. */
  wallets: number
}

export interface StopMap {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark. */
  mark: number | null
  /** Bucket width (same rule as the liquidation map). */
  bucketSize: number
  /** Buckets within ±30 % of the mark, ascending. */
  buckets: StopBucket[]
  /** Sums over the rows of this object. */
  totals: {
    /** Sell stops (USD). */
    stopSellUsd: number
    /** Buy stops (USD). */
    stopBuyUsd: number
    /** Sell TPs (USD). */
    tpSellUsd: number
    /** Buy TPs (USD). */
    tpBuyUsd: number
    /** Resting buy limits (USD). */
    limitBuyUsd: number
    /** Resting sell limits (USD). */
    limitSellUsd: number
    /** Number of orders. */
    orders: number
    /** Number of distinct wallets. */
    wallets: number
  }
  coverage: StopCoverage
  /** Newest order read. */
  updatedAt: string | null
}

/** API 1.100.0: one stored snapshot of the stop / take-profit map of a coin (GET /whales/stops/history). */
export interface StopMapSnapshot {
  /** Id of the snapshot; the order key together with ts. */
  id: number
  /** The 15-minute slot of the snapshot. */
  ts: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark at the snapshot. */
  mark: number | null
  /** Wallets with orders on the coin in the map. */
  wallets: number
  /** Orders in the map. */
  orders: number
  /** Bucket width (same rule as the liquidation map). */
  bucketSize: number | null
  /** Buckets within ±30 % of the mark, ascending, as GET /whales/stops showed them then. */
  buckets: StopBucket[]
  /** Sums over the rows of this object. */
  totals: {
    /** Sell stops (USD). */
    stopSellUsd: number
    /** Buy stops (USD). */
    stopBuyUsd: number
    /** Sell TPs (USD). */
    tpSellUsd: number
    /** Buy TPs (USD). */
    tpBuyUsd: number
    /** Resting buy limits (USD). */
    limitBuyUsd: number
    /** Resting sell limits (USD). */
    limitSellUsd: number
    /** Number of orders. */
    orders: number
    /** Number of distinct wallets. */
    wallets: number
  }
  coverage: StopCoverage
  /** Newest order read the map was built from. */
  ordersUpdatedAt: string | null
}

/** API 1.100.0: the life of one whale order as our reads saw it (GET /whales/orders/history). */
export interface WhaleOrderLife {
  /** Id of the order life; the order key together with firstSeen. */
  id: number
  /** Hyperliquid address, lowercase. */
  address: string
  /** Hyperliquid order id. */
  oid: number
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** stop = stop-loss or stop-entry, take_profit, limit = resting limit order of $50,000 or more. */
  kind: "stop" | "take_profit" | "limit"
  /** Side of the order. */
  side: "buy" | "sell"
  /** Order price (trigger price of a stop or take-profit). */
  price: number
  /** Size in coins; a whole-position order follows the position at each read. */
  size: number
  /** Notional at the order price (USD). */
  usd: number
  /** Reduce-only order. */
  reduceOnly: boolean
  /** Take-profit or stop of the whole position. */
  positionTpsl: boolean
  /** The size is the polled position size. */
  wholePosition: boolean
  /** Attached to an order (a child take-profit or stop). */
  attached: boolean
  /** Order type as Hyperliquid sent it. */
  orderType: string | null
  /** Trigger condition as Hyperliquid sent it. */
  triggerCondition: string | null
  /** When the order was placed, as Hyperliquid sent it. */
  placedAt: string | null
  /** The first read that showed the order. */
  firstSeen: string
  /** The last read that showed the order. */
  lastSeen: string
  /** The first read that no longer showed it; null while open or when not observed. */
  goneAt: string | null
  /** null = open at the last read; removed = gone between two reads (filled, cancelled or triggered is not known); modified = same order with a new price or size (a new row follows); unobserved = the wallet left the rotation. */
  endReason: "removed" | "modified" | "unobserved" | null
}

/** API 1.100.0: GET /whales/orders/history. */
export interface WhaleOrdersHistory {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Newest first by firstSeen. */
  orders: WhaleOrderLife[]
  /** Hyperliquid address, lowercase. */
  address?: string
  /** With address: the wallet’s open orders of this coin at its last read; null when never read. */
  open?: {
    /** The last read of the wallet’s open orders. */
    fetchedAt: string
    /** Open orders of this coin at that read, largest first. */
    orders: ({
      /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
      coin: string
      /** Kind of the item (enum of this field). */
      kind: string
      /** Position side (long / short); for trades and orders the side named in the description. */
      side: string
      /** Price in the quote currency of the venue (USD / USDT / USDC). */
      price: number
      /** Order size in coins (for a whole-position take-profit or stop: the position size at that read). */
      size: number
      /** Notional (USD). */
      usd: number
      /** Reduce-only order. */
      reduceOnly: boolean
      /** Take-profit or stop of the whole position. */
      positionTpsl: boolean
      /** Take-profit or stop attached to a parent order. */
      attached: boolean
      /** Order type as Hyperliquid sent it, e.g. Stop Market. */
      orderType: string | null
      /** When the order was placed. */
      placedAt: string | null
      /** When the portfolio history was read. */
      fetchedAt: string
      /** Signed distance mark → order price, fraction of the mark. */
      distance: number | null
    })[]
  } | null
}

/** API 1.100.0: GET /traders/{address}/history. */
export interface TraderHistory {
  /** Hyperliquid address, lowercase. */
  address: string
  /** One row per UTC day the wallet was among the 1,000 largest by PnL of any window, oldest first. */
  days: ({
    /** UTC day (YYYY-MM-DD). */
    day: string
    /** Account value with sub-accounts and spot balances (USD). */
    accountValue: number | null
    /** PnL per window as listed that day (USD). */
    pnl: {
      /** Last 24 hours. */
      day: number | null
      /** Last 7 days. */
      week: number | null
      /** Last 30 days. */
      month: number | null
      /** All time. */
      allTime: number | null
    }
    /** Traded volume per window as listed that day (USD). */
    volume: {
      /** Last 24 hours. */
      day: number | null
      /** Last 7 days. */
      week: number | null
      /** Last 30 days. */
      month: number | null
      /** All time. */
      allTime: number | null
    }
    /** Rank by PnL in each window among every listed wallet of that day (1 = highest). */
    rank: {
      /** Last 24 hours. */
      day: number | null
      /** Last 7 days. */
      week: number | null
      /** Last 30 days. */
      month: number | null
      /** All time. */
      allTime: number | null
    }
    /** Our last read of that day. */
    updatedAt: string
  })[]
}

/** API 1.100.0: Hyperliquid market context second by second around a large event (GET /hyperliquid/context-windows). */
export interface ContextWindow {
  /** Id of the window; the order key together with from. */
  id: number
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Window start. */
  from: string
  /** Window end. */
  to: string
  /** The events that opened the window. */
  triggers: ({
    /** Id of the radar event (GET /radar/events). */
    eventId: number
    /** Its kind. */
    kind: string | null
  })[]
  /** Rows in the window. */
  samples: number
  /** Our connection covered the whole window without an outage. */
  complete: boolean
  /** Column names of rows: tMs (Unix ms), then mark, oracle, mid, premium, funding, oi, impactBid, impactAsk. */
  fields: string[]
  /** One row per second: the values as Hyperliquid sent them in that second (null = not sent). */
  rows: ((number | null)[])[]
}

/** API 1.100.0: GET /spot-pairs/{pair}/history. */
export interface SpotPairHistory {
  /** The stored key of the pair (@142, PURR/USDC, #12). */
  key: string
  /** Pair by token names where it is a USDC pair we list. */
  pair: string | null
  /** Base token of the pair, e.g. PURR; null when the pair is not one we list. */
  baseToken: string | null
  /** Quote token of the pair, e.g. USDC; null when the pair is not one we list. */
  quoteToken: string | null
  /** Oldest first. */
  readings: ({
    /** Time of the reading. */
    ts: string
    /** 5 = 5-minute reading, 60 = last reading of the hour. */
    bucketMin: number
    /** Hyperliquid mark price. */
    mark: number | null
    /** Mid price between the best bid and ask. */
    mid: number | null
    /** Price 24 hours before, as Hyperliquid sent it. */
    prevDayPx: number | null
    /** 24h notional volume in the quote token. */
    dayNotionalVolume: number | null
    /** Circulating supply of the base token, as Hyperliquid sent it. */
    circulatingSupply: number | null
    /** Total supply of the base token, as Hyperliquid sent it. */
    totalSupply: number | null
  })[]
}

/** Heatmap layer item: side long = sell orders (long exits, drawn like long liquidations), short = buy orders. */
export interface StopOverlayItem {
  /** Bucket middle. */
  price: number
  /** Plain-language label. */
  label: string
  side: Side
  /** Orders in the bucket (USD). */
  usd: number
}

export interface StopTableRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark price. */
  mark: number | null
  /** Sell stops (USD). */
  stopSellUsd: number
  /** Buy stops (USD). */
  stopBuyUsd: number
  /** Sell TPs (USD). */
  tpSellUsd: number
  /** Buy TPs (USD). */
  tpBuyUsd: number
  /** Number of orders. */
  orders: number
  /** Number of distinct wallets. */
  wallets: number
  /** Largest sell-stop bucket below the mark. */
  nearestBelow: {
    /** Price (lower edge of a price bucket where the object is a bucket). */
    px: number
    /** Sell stops (USD). */
    usd: number
    /** Fraction of the mark. */
    distance: number
  } | null
  /** Largest buy-stop bucket above the mark. */
  nearestAbove: {
    /** Price (lower edge of a price bucket where the object is a bucket). */
    px: number
    /** Buy stops (USD). */
    usd: number
    /** Fraction of the mark. */
    distance: number
  } | null
}

export interface WhaleStops {
  /** The coin of `map` / `overlay`; null = per-coin table. */
  coin: string | null
  /** Stop / take-profit buckets of the coin (with ?coin=), else null. */
  map: StopMap | null
  /** Items to draw on top of the liquidation heatmap. */
  overlay: StopOverlayItem[]
  /** Per-coin table (without coin), largest first. */
  table: StopTableRow[]
  /** Rows were left out by the plan (free key: the top 10 rows of the per-coin table). */
  limited: boolean
  coverage: StopCoverage
  /** How the figures are computed, in plain words. */
  method: string
}

export interface TraderRow {
  /** Rank in the current sort. */
  rank: number
  /** Hyperliquid address, lowercase. */
  address: string
  /** Label, else the self-chosen leaderboard name (unverified). */
  label: string | null
  /** Evidence link of a label, "curated-label" (a label without a link) or "hyperliquid-leaderboard". */
  labelSource: string | null
  /** Account value (USD). */
  accountValue: number | null
  /** Hyperliquid leaderboard PnL per window (USD): the account with its sub-accounts and spot balances, deposits / withdrawals not counted. */
  pnl: {
    /** Last 24 hours. */
    day: number | null
    /** Last 7 days. */
    week: number | null
    /** Last 30 days. */
    month: number | null
    /** All time. */
    allTime: number | null
  }
  /** Hyperliquid leaderboard ROI per window (fraction). */
  roi: {
    /** Last 24 hours. */
    day: number | null
    /** Last 7 days. */
    week: number | null
    /** Last 30 days. */
    month: number | null
    /** All time. */
    allTime: number | null
  }
  /** Traded volume per window (USD). */
  vlm: {
    /** Last 24 hours. */
    day: number | null
    /** Last 7 days. */
    week: number | null
    /** Last 30 days. */
    month: number | null
    /** All time. */
    allTime: number | null
  }
  /** From the opens and closes our position polls saw (empty for free keys). */
  observed: {
    /** Position closes we observed. */
    closes: number
    /** Of those, closes with a profit. */
    wins: number
    /** wins / closes, from 10 closes on. */
    winRate: number | null
    /** Average holding time in minutes (open → close pairs), from 3 pairs on. */
    avgHoldMin: number | null
    /** Open→close pairs seen. */
    holds: number
    /** First observed event. */
    since: string | null
  }
  /** Risk figures from the Hyperliquid portfolio history (top traders), else null. */
  risk: {
    /** Largest peak-to-trough fall of the account value in USD. */
    maxDrawdownUsd: number | null
    /** Fraction of the account value at the peak (0.17 = 17 %). Deprecated: use maxDrawdown (same value). */
    maxDrawdownPct: number | null
    /** Largest fall as a fraction of the account value at the peak (0.17 = 17 %). */
    maxDrawdown: number | null
    /** Annualised mean / standard deviation of the 30-day portfolio returns, no risk-free rate. */
    sharpe: number | null
    /** When the portfolio history was read. */
    fetchedAt: string | null
  } | null
  /** Open tracked positions of the wallet, else null. */
  book: {
    /** Open tracked notional (USD). */
    positionsUsd: number
    /** Number of positions. */
    positions: number
    /** Long notional / total. */
    longShare: number | null
    /** Notional-weighted. */
    avgLeverage: number | null
  } | null
  /** Style tags from observed behaviour (scalper, swing, position, high_turnover, high_leverage, mostly_long, mostly_short). */
  styles: ("scalper" | "swing" | "position" | "high turnover" | "high leverage" | "mostly long" | "mostly short")[]
  /** Size cohort by account value: shrimp < $10K, fish, dolphin, shark, whale ≥ $10M. */
  sizeCohort: "shrimp" | "fish" | "dolphin" | "shark" | "whale" | null
  /** PnL cohort by all-time PnL: top ≥ +$1M, profitable, flat, losing, rekt ≤ −$1M. */
  pnlCohort: "top" | "profitable" | "flat" | "losing" | "rekt" | null
  /** Leaderboard row time. */
  updatedAt: string
}

export interface Traders {
  /** The rows of this view. */
  rows: TraderRow[]
  /** Rows matching the filters. */
  total: number
  /** Newest leaderboard run. */
  updatedAt: string | null
  /** Newest portfolio read (drawdown, Sharpe). */
  riskUpdatedAt: string | null
  /** false = free key: the top 100 of the chosen sort, every column, no search, style filter or paging. */
  full: boolean
  /** Who the chosen sort lists. */
  rules: string
  /** How the figures are computed, in plain words. */
  method: string
}

export interface CohortRow {
  /** Cohort dimension: size (account value) or pnl (all-time PnL). */
  dim: "size" | "pnl"
  /** Cohort key within its dimension. */
  cohort: string
  /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
  label: string
  /** Long notional (USD). */
  longUsd: number
  /** Short notional (USD). */
  shortUsd: number
  /** Wallets on the long side. */
  longWallets: number
  /** Wallets on the short side. */
  shortWallets: number
  /** longUsd / (longUsd + shortUsd). */
  longShare: number | null
  /** Change of longShare against the snapshot that long ago (fraction points); windows beyond the plan history are missing. */
  change: {
    /** Change over 15 minutes. */
    "15m"?: number | null
    /** Change over 1 hour. */
    "1h"?: number | null
    /** Change over 4 hours. */
    "4h"?: number | null
    /** Change over 24 hours. */
    "24h"?: number | null
    /** Change over 3 days. */
    "3d"?: number | null
    /** Change over 7 days. */
    "7d"?: number | null
  }
}

export interface CohortChange {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Hyperliquid address, lowercase. */
  address: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Kind of the item (enum of this field). */
  kind: "open" | "close" | "increase" | "decrease" | "flip" | "liquidated"
  /** Position side (long / short); for trades and orders the side named in the description. */
  side: Side | null
  /** Signed USD change. */
  usdDelta: number
  /** Price in the quote currency of the venue (USD / USDT / USDC). */
  price: number | null
  /** Size cohort by account value: shrimp < $10K, fish, dolphin, shark, whale ≥ $10M. */
  sizeCohort: "shrimp" | "fish" | "dolphin" | "shark" | "whale" | null
  /** PnL cohort by all-time PnL: top ≥ +$1M, profitable, flat, losing, rekt ≤ −$1M. */
  pnlCohort: "top" | "profitable" | "flat" | "losing" | "rekt" | null
}

export interface Cohorts {
  /** Coin or ALL. */
  coin: string
  /** Newest 5-min snapshot. */
  snapshotAt: string | null
  /** The rows of this view. */
  rows: CohortRow[]
  /** Oldest snapshot. */
  since: string | null
  /** Recent position changes ≥ $50k with cohorts. */
  changes: CohortChange[]
  /** Net notional added per cohort and side in the last hour. */
  netFlow1h: ({
    /** Cohort dimension: size (account value) or pnl (all-time PnL). */
    dim: "size" | "pnl"
    /** Cohort key within its dimension. */
    cohort: string
    /** Long notional in USD. */
    longUsd: number
    /** Short notional in USD. */
    shortUsd: number
    /** Events of this view (newest first) or their count. */
    events: number
  })[]
  /** Longest trend window of the plan. */
  maxMinutes: number
}

export interface SmartMoneyEvent {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** 1 info, 2 notable, 3 major, 4 critical. */
  severity: number
  /** One-line factual title in our own words. */
  title: string
  /** Position side (long / short); for trades and orders the side named in the description. */
  side: Side | null
  /** Wallets that converged. */
  count: number | null
  /** Notional in USD. */
  usd: number | null
  /** Number of distinct wallets. */
  wallets: ({
    /** Hyperliquid address, lowercase. */
    address: string
    /** Notional in USD. */
    usd: number
    /** Time of the event (ISO 8601 UTC). */
    ts: string
    /** Smart-money lists the wallet was on at the time of the event (events from 2026-11-03 on). */
    lists?: ("allTime" | "month" | "roi")[]
  })[]
}

export interface SmartMoney {
  /** Events of this view (newest first) or their count. */
  events: SmartMoneyEvent[]
  /** Open tracked positions of the smart wallets. */
  positioning: ({
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    /** Long notional in USD. */
    longUsd: number
    /** Short notional in USD. */
    shortUsd: number
    /** Wallets on the long side. */
    longWallets: number
    /** Wallets on the short side. */
    shortWallets: number
    /** Newest poll of these positions. */
    updatedAt?: string | null
  })[]
  /** Smart wallets after the filters. */
  wallets: number
  /** Leaderboard wallets checked from the top of the lists (smart wallets plus excluded ones). */
  candidates: number
  /** Excluded wallets per reason. */
  excluded: {
    /** Hyperliquid vaults (including HLP). */
    vault?: number
    /** Deprecated: use manyPositions (same value). */
    many_positions?: number
    /** Deprecated: use restingOrders (same value). */
    resting_orders?: number
    /** Deprecated: use highFills (same value). */
    high_fills?: number
    /** Wallets whose 30-day volume is a large multiple of the account value (market making / HFT). */
    turnover?: number
    /** Delta-neutral books (long and short notional nearly equal). */
    hedged?: number
    /** Wallets with many open positions (market makers, multi-asset algos). */
    manyPositions?: number
    /** Wallets with many resting limit orders (a quoted book). */
    restingOrders?: number
    /** Wallets with very many fills per hour (market making). */
    highFills?: number
    /** All-time PnL above 20 × the all-time volume (token holdings, airdrops). */
    notTrading?: number
  }
  /** Minutes the events are delayed for the caller’s plan (0 = real time). */
  delayMinutes: number
  /** Detector settings in force. */
  settings: {
    /** Wallets needed for a convergence event. */
    k: number
    /** Window of a convergence in minutes. */
    windowMin: number
    /** Minimum position change per wallet in USD. */
    minUsd: number
    /** All-time PnL list size. */
    top: number
    /** 30-day PnL list size (0 = off). */
    monthTop?: number
    /** Lowest account value of the 30-day list (USD). */
    monthMinAccountUsd?: number
    /** Lowest 30-day ROI as a fraction (0.05 = 5 %). */
    monthMinRoi?: number
    /** All-time ROI list size (0 = off). */
    roiTop?: number
    /** Lowest account value of the ROI list (USD). */
    roiMinAccountUsd?: number
    /** Lowest all-time PnL of the ROI list (USD). */
    roiMinPnlUsd?: number
    /** Most smart wallets in all. */
    maxWallets?: number
  }
  /** How the figures are computed, in plain words. */
  method: string
  /** Wallets per list after the filters (a wallet on two lists counts on both). */
  lists?: {
    /** The list ranked by all-time PnL. */
    allTime: SmartMoneyList
    /** The list ranked by 30-day PnL. */
    month: SmartMoneyList
    /** The list ranked by all-time ROI. */
    roi: SmartMoneyList
  }
  /** Newest Hyperliquid leaderboard run the set is built from. */
  leaderboardAt?: string | null
}

export interface SmartMoneyList {
  /** Number of distinct wallets. */
  wallets: number
  /** Ranking value of the last wallet on the list: all-time or 30-day PnL in USD, all-time ROI as a fraction. */
  floor: number | null
}

export interface ApiStatus {
  /** State of the item (enum of this field). */
  status: "operational" | "degraded" | "down"
  /** Semantic version of the v1 contract. */
  apiVersion: string
  /** Server time. */
  time: string
  /** Data feeds as on /status (API 1.13.0); status follows them. */
  feeds: ({
    /** Stable feed id, e.g. hl-markets, binance-liq. */
    id: string
    /** Plain-English name as on /status, e.g. "Binance liquidations". */
    label: string
    /** ok = operational, warn = delayed, bad = down, off = set up but no data delivered yet (does not count against status). */
    state: "ok" | "warn" | "bad" | "off"
    /** Newest successful update of the feed. */
    lastUpdate: string | null
    /** Seconds since the last update. */
    ageSec: number | null
  })[]
  /** Per data source: health and last run. */
  sources: ({
    /** Data source id or name of this item. */
    source: string
    /** ok, warn (delayed) or bad (down). */
    health: "ok" | "warn" | "bad"
    /** Last successful run (ISO 8601 UTC). */
    lastRun: string | null
    /** Seconds since the last update. */
    ageSec: number | null
  })[]
  /** One entry per data feed that delivered (since 1.56.0). Deprecated: use feeds (since 1.13.0); still sent until v2. */
  jobs: ({
    /** The data feed id (since 1.56.0; the same id as in feeds). */
    job: string
    /** Plain-English name of the feed. */
    label: string
    /** Source of the newest update of the feed: a venue by name or an input by its kind. */
    source: string
    /** Newest successful update of the feed. */
    lastRun: string
    /** Seconds since the last update. */
    ageSec: number
    /** How often the feed is expected to update, in seconds. */
    expectedIntervalSec: number
    /** The state of the feed: ok = operational, warn = delayed, bad = down. */
    health: "ok" | "warn" | "bad"
  })[]
  /** What the service covers right now (API 1.56.0): the public figures of the deprecated GET /stats, in the same shapes, read from a stored summary that is rebuilt every few minutes (the whole-table counts less often), never counted on the request. */
  coverage: {
    /** Number of distinct wallets. */
    wallets: {
      /** Tracked wallets. */
      total: number
      /** Wallets read at least once. */
      polled: number
      /** Wallets with at least one open position. */
      withPositions: number
    }
    /** Open positions of the tracked wallets. */
    positions: {
      /** Number of items (liquidations, positions …) in the group. */
      count: number
      /** Open notional (USD). */
      totalUsd: number
      /** Long (USD). */
      longUsd: number
      /** Short (USD). */
      shortUsd: number
      /** Number of coins. */
      coins: number
    }
    /** Markets per venue. */
    markets: ({
      venue: Venue
      /** Number of coins. */
      coins: number
      /** Newest data time of this item (ISO 8601 UTC). */
      updatedAt: string | null
    })[]
    /** Events of this view (newest first) or their count. */
    events: {
      /** Stored radar events. */
      radar: number
      /** Stored whale position changes. */
      positionEvents: number
      /** Liquidations in the last 24 hours. */
      liquidations24h: number
      /** Liquidations in the last 24 h (USD). */
      liquidations24hUsd: number
    }
    /** Liquidation map: coins, price buckets and the last update. */
    liqLevels: {
      /** Number of coins. */
      coins: number
      /** Price buckets. */
      buckets: number
      /** Newest data time of this item (ISO 8601 UTC). */
      updatedAt: string | null
    }
    /** The liquidation heatmap over time. */
    heatmap: {
      /** Coins with stored heatmap snapshots. */
      coins: number
      /** Newest heatmap snapshot. */
      updatedAt: string | null
    }
  }
  /** Measured availability: share of the measured time in which the probes of this endpoint answered (api), the core data jobs ran (data), or both (sla). From 23 December 2026 counted by the minute: a minute is down when two of the three probes confirm the failure or when all three go silent next to a failure, and any other minute without a measurement is left out. Before that, by 5-minute slots, a slot without a measurement unavailable. currentMonth follows the SLA of the terms: 5-minute slots up to December 2026, minutes of the UTC month from January 2027, a minute without a measurement unavailable. */
  uptime: {
    /** Start of monitoring; figures cover only the time since. */
    since: string | null
    /** Monthly availability target of the SLA of Business (and of Pro, Desk and API Dev subscriptions ordered before 4 December 2026, 21:00 UTC); fraction, 0.995 = 99.5 %. */
    slaTarget: number
    api: AvailabilityFigures
    data: AvailabilityFigures
    sla: AvailabilityFigures
    /** Availability of the current UTC month. */
    currentMonth: {
      /** UTC month, YYYY-MM. */
      month: string
      /** SLA availability so far (fraction). */
      availability: number | null
      /** Below the SLA target so far. */
      breached: boolean
    }
  }
  /** Open incidents and those of the last 7 days (as posted on /status). */
  incidents: ({
    /** Stable id of the item; on paginated feeds the order key together with ts. */
    id: number
    /** One-line factual title in our own words. */
    title: string
    /** maintenance, minor or major. */
    impact: "maintenance" | "minor" | "major"
    /** Affected parts of the service. */
    components: string[]
    /** Start of the incident (ISO 8601 UTC). */
    startedAt: string
    /** End of the incident (ISO 8601 UTC); null while open. */
    resolvedAt: string | null
  })[]
}

export interface AvailabilityFigures {
  /** Fraction of the measured time that was available, last 24 h. */
  last24h: number | null
  /** Last 7 days. */
  last7d: number | null
  /** Last 30 days. */
  last30d: number | null
  /** Last 90 days. */
  last90d: number | null
}

/** Venue whose trades are recorded print by print (candles of the order book heatmap, the tape). */
export type FlowVenue = "hyperliquid" | "binance" | "bybit"

/** Venue of the order book: streamed books (Hyperliquid, Binance, Bybit) and depth snapshots of the other venues that are switched on. */
export type BookVenueName = "hyperliquid" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget" | "dydx" | "lighter"

/** Venue of the taker flow: our own bars from every trade where we record the venue's trades, else the venue's own hourly taker buy and sell volume. */
export type TakerFlowVenue = "hyperliquid" | "binance" | "bybit" | "lighter" | "gate" | "aster" | "bitget"

export interface BookLevel {
  /** Lower edge of the price bucket. */
  px: number
  /** Resting liquidity in the bucket (USD). */
  usd: number
}

export interface BookVenue {
  venue: BookVenueName
  /** fine / coarse = Hyperliquid l2Book with 3 / 2 significant figures (the coarse layer leaves out the fine range); book = local CEX order book. */
  layer: "fine" | "coarse" | "book"
  /** Bucket size (price). */
  step: number
  /** Mid price (latest trade of the venue, else the book). */
  mid: number
  /** Snapshot time. */
  ts: string
  /** Lowest price covered. */
  lo: number
  /** Highest price covered. */
  hi: number
  /** Bid buckets, from the price downwards. */
  bids: BookLevel[]
  /** Ask buckets, from the price upwards. */
  asks: BookLevel[]
  /** All bids of the snapshot (USD). */
  bidUsd: number
  /** All asks of the snapshot (USD). */
  askUsd: number
  /** Bids within 1 % of the mid (USD). */
  bid1pct: number
  /** Asks within 1 % of the mid (USD). */
  ask1pct: number
  /** Present (true) when the book does not reach 1 % on a side of the mid (lo / hi): bid1pct / ask1pct are then the depth up to the edge of the book, a lower bound, not the full 1 % depth. */
  depth1pctPartial?: true
  /** Present on a snapshot book (API 1.72.0): the venue sends no stream for this market, its book is read once per this many seconds (REST snapshot venues, the Binance / Bybit breadth tier for markets without a streamed book, Lighter). Absent = a streamed book. */
  snapshotEverySec?: number
}

export interface Wall {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  venue: BookVenueName
  /** Storage layer the data was read from (enum of this field). */
  layer: "fine" | "coarse" | "book"
  /** Position side (long / short); for trades and orders the side named in the description. */
  side: "bid" | "ask"
  /** Lower edge of the bucket. */
  px: number
  /** Upper edge of the bucket. */
  top: number
  /** Size at the last sighting (USD). */
  usd: number
  /** Largest size seen (USD). */
  maxUsd: number
  /** Size when first seen (USD). */
  firstUsd: number
  /** First time this item was observed (ISO 8601 UTC). */
  firstSeen: string
  /** Last time this item was observed (ISO 8601 UTC). */
  lastSeen: string
  /** When it ended (ISO 8601 UTC); null while active. */
  endedAt: string | null
  /** pulled = removed before the price traded into it (not proof of spoofing); filled = the price traded into it while it shrank (consumed or cancelled at the touch); gone = left the observed range. */
  status: "active" | "pulled" | "filled" | "gone"
  /** Distance from the price when first seen (fraction, 0.01 = 1 %). Deprecated: use distance (same value). */
  distancePct: number
  /** Closest distance to the price (fraction). Deprecated: use minDistance (same value). */
  minDistancePct: number
  /** Distance from the price when first seen, fraction (0.01 = 1 %). */
  distance: number
  /** Closest distance to the price, fraction. */
  minDistance: number
  /** First time the price traded into the bucket. */
  touchedAt: string | null
  /** Seconds from first sighting to the end (or the last sighting). */
  lifetimeSec: number
  /** [secondsSinceFirstSeen, usd] at size changes of 20 % or more. */
  history: number[][]
}

export interface BookHeatmap {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Venues covered by this view. */
  venues: BookVenueName[]
  /** Column start times, oldest to newest. */
  times: string[]
  /** Column width in milliseconds. */
  colMs: number
  /** Lower edge of each price row, ascending. */
  prices: number[]
  /** Price step between rows. */
  rowStep: number
  /** bid[timeIndex][priceIndex]: resting bids in USD, computed by us: the sum of the stored order book buckets that fall in the cell, not rounded. Each stored bucket holds its USD value at 3 significant digits (whole dollars below $1,000), the precision the book is stored with. */
  bid: number[][]
  /** Same shape, resting asks. */
  ask: number[][]
  /** Mid price per column (null without a snapshot). */
  mid: (number | null)[]
  /** OHLC of taker trades per column. */
  candles: {
    /** Open price per column (null = no trade). */
    o: (number | null)[]
    /** High price per column. */
    h: (number | null)[]
    /** Low price per column. */
    l: (number | null)[]
    /** Close price per column. */
    c: (number | null)[]
    /** Trading venue the row comes from. */
    venue: FlowVenue | null
  }
  /** Largest cell (USD). */
  maxUsd: number
  /** Coarse layers whose buckets can be wider than a row (each drawn whole in the row of its centre). */
  coarse: {
    venue: BookVenueName
    /** Price step of the buckets. */
    step: number
  }[]
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string | null
  /** Present when the window draws Hyperliquid history from before our own collection: the time of its newest such snapshot. Hyperliquid columns up to it hold the top 20 price levels per side, a narrower band around the price than the later columns (meta.warnings says so too). */
  topLevelsUntil?: string
}

export interface Orderbook {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Mid price between the best bid and ask. */
  mid: number | null
  /** Newest snapshot. */
  updatedAt: string | null
  /** Venues covered by this view. */
  venues: BookVenue[]
  /** Resting liquidity within bands around the mid (1 / 2 / 5 %). */
  depth: ({
    /** Band around the mid (fraction, 0.01 = 1 %). Deprecated: use band (same value). */
    pct: number
    /** Band around the mid, fraction (0.01 = 1 %). */
    band: number
    /** Bids in the band (USD). */
    bidUsd: number
    /** Asks in the band (USD). */
    askUsd: number
    /** (bids - asks) / (bids + asks). */
    imbalance: number | null
  })[]
  /** Active walls and walls that ended in the last hour, active first, largest first. */
  walls: Wall[]
  /** Order book heatmap over time (with ?hours=), else null. */
  heatmap: BookHeatmap | null
  /** Best bid and offer with size per venue now: every venue that gives them for each of its markets, a quote only while fresh. */
  bbo?: BboQuote[]
  bboHistory?: BboHistory
}

export interface BboQuote {
  /** Venue id (binance, bybit, gate, kucoin, htx, aster, bitget, hyperliquid; a venue only while it gives a quote for each of its markets). */
  venue: string
  /** stream = a streamed feed (the venue order book we hold, or the venue own best bid and offer channel on Hyperliquid); snapshot = the venue all-markets ticker every slotSec seconds, or on Hyperliquid the order book of a market asked once a minute. */
  source: "stream" | "snapshot"
  /** Seconds between two snapshots; null for a streamed book. */
  slotSec: number | null
  /** Best bid, in the coin unit. */
  bidPx: number
  /** Size at the best bid, coins. */
  bidSz: number
  /** Size at the best bid (USD). */
  bidUsd: number
  /** Best ask, in the coin unit. */
  askPx: number
  /** Size at the best ask, coins. */
  askSz: number
  /** Size at the best ask (USD). */
  askUsd: number
  /** (bid + ask) ÷ 2. */
  mid: number
  /** (ask − bid) ÷ mid in basis points. */
  spreadBps: number
  /** The venue own time of the quote; null where it sends none. */
  exchangeTime: string | null
  /** When we received it. */
  receivedAt: string
  /** Milliseconds since receivedAt. */
  ageMs: number
}

/** Stored best bid and offer samples of the window (bboMinutes), per venue. */
export interface BboHistory {
  /** Seconds between two stored samples. */
  stepSec: number
  /** Window start. */
  from: string
  /** Window end (now). */
  to: string
  /** Venues with stored samples in the window. */
  venues: ({
    /** Venue id. */
    venue: string
    /** Oldest first. */
    points: ({
      /** Sample time. */
      t: string
      /** Best bid. */
      bidPx: number
      /** Size at the best bid, coins. */
      bidSz: number
      /** Best ask. */
      askPx: number
      /** Size at the best ask, coins. */
      askSz: number
      /** Size at the best bid (USD). */
      bidUsd: number | null
      /** Size at the best ask (USD). */
      askUsd: number | null
      /** (ask − bid) ÷ mid in basis points. */
      spreadBps: number
      /** stream = a streamed feed, snapshot = the venue all-markets ticker, or on Hyperliquid the order book of a market asked once a minute. */
      source: "stream" | "snapshot"
      /** API 1.102.0: when the quote was last confirmed current (streamed) or received (snapshot), to the millisecond; null on samples stored without it. */
      receivedAt: string | null
    })[]
  })[]
  /** Periods of the window without a sample of this coin, oldest first (at most the newest 500). The last two minutes are not judged yet; samples before the first one of a market are not listed. */
  gaps: ({
    /** Venue id. */
    venue: string
    /** not_recorded: no quotes of the venue were recorded; no_quote: the venue was recorded, this market had no valid quote. */
    reason: "not_recorded" | "no_quote"
    /** First missing sample. */
    from: string
    /** End of the period (exclusive); null while it goes on. */
    to: string | null
  })[]
}

/** One bar of taker flow. Bars in which no data was collected are left out, so consecutive points can be more than one step apart; a gap is no data, not zero flow. cvd carries on across a gap. */
export interface FlowPoint {
  /** Bar start. */
  t: string
  /** Taker buys (USD). */
  buyUsd: number
  /** Taker sells (USD). */
  sellUsd: number
  /** Buys minus sells (USD). */
  delta: number
  /** Cumulative delta since the window start (USD). */
  cvd: number
}

export interface VolumeProfile {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Start of the window (ISO 8601 UTC) or the sending side of a movement. */
  from: string
  /** End of the window (ISO 8601 UTC) or the receiving side of a movement. */
  to: string
  /** Price step of the levels. */
  step: number
  /** Price levels, ascending. */
  levels: {
    /** Lower edge. */
    px: number
    /** Taker buys (USD). */
    buyUsd: number
    /** Taker sells (USD). */
    sellUsd: number
  }[]
  /** Volume (USD). */
  totalUsd: number
  /** Point of control (level with the most volume). */
  poc: number | null
  /** Smallest range around the POC with 70 % of the volume. */
  valueArea: {
    /** Lower edge. */
    lo: number
    /** Upper edge. */
    hi: number
  } | null
  /** Venues covered by this view. */
  venues: BookVenueName[]
}

export interface Flow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Bar / column width in minutes. */
  stepMinutes: number
  /** Start of the window (ISO 8601 UTC) or the sending side of a movement. */
  from: string
  /** End of the window (ISO 8601 UTC) or the receiving side of a movement. */
  to: string
  /** Perpetual venues summed. Can have gaps: bars without collected data are left out (never sent as 0). */
  total: FlowPoint[]
  /** Split per venue. */
  byVenue: ({
    venue: TakerFlowVenue
    /** perp = perpetual futures, spot = spot market. */
    market: "perp" | "spot"
    /** Bars of the series, oldest first. */
    points: FlowPoint[]
    /** Taker buys (USD). */
    buyUsd: number
    /** Taker sells (USD). */
    sellUsd: number
  })[]
  /** Perpetual venues summed, per print size. */
  bySize: ({
    /** Print size: lt10k, 10k_100k, 100k_1m, gt1m. */
    bucket: "lt10k" | "10k_100k" | "100k_1m" | "gt1m"
    /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
    label: string
    /** Bars of the series, oldest first. Can have gaps like total. */
    points: {
      /** Start of the bucket or bar (ISO 8601 UTC). */
      t: string
      /** Buys minus sells (USD). */
      delta: number
      /** Cumulative delta (USD). */
      cvd: number
    }[]
    /** Taker buys (USD). */
    buyUsd: number
    /** Taker sells (USD). */
    sellUsd: number
  })[]
  /** Tracked Hyperliquid whales (either side of the trade). */
  whales: {
    /** Bars of the series, oldest first. */
    points: FlowPoint[]
    /** Bought by tracked whales (USD). */
    buyUsd: number
    /** Sold by tracked whales (USD). */
    sellUsd: number
  } | null
  /** Sums over the rows of this object. */
  totals: {
    /** Taker buys (USD). */
    buyUsd: number
    /** Taker sells (USD). */
    sellUsd: number
    /** Buys minus sells (USD). */
    delta: number
    /** Prints. */
    trades: number
  }
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string | null
  /** Volume profile of the window: traded USD per price level. */
  profile: VolumeProfile
  /** How each perpetual line of byVenue is built (API 1.68.0): minute = our own bars from every trade, hour = the venue's own hourly taker buy and sell volume only (a venue whose trades we do not record, or a coin outside the recorded set), mixed = both (hourly volume for the hours our own bars miss or hold only in part). Venues without a line are missing. */
  resolution?: {
    /** How the hyperliquid line is built (minute, hour or mixed). */
    hyperliquid?: "minute" | "hour" | "mixed"
    /** How the binance line is built (minute, hour or mixed). */
    binance?: "minute" | "hour" | "mixed"
    /** How the bybit line is built (minute, hour or mixed). */
    bybit?: "minute" | "hour" | "mixed"
    /** How the lighter line is built (minute, hour or mixed). */
    lighter?: "minute" | "hour" | "mixed"
    /** How the gate line is built (minute, hour or mixed). */
    gate?: "minute" | "hour" | "mixed"
    /** How the aster line is built (minute, hour or mixed). */
    aster?: "minute" | "hour" | "mixed"
    /** How the bitget line is built (minute, hour or mixed). */
    bitget?: "minute" | "hour" | "mixed"
  }
}

export interface ScreenerRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Hyperliquid mark; for a coin without a Hyperliquid market, or one whose Hyperliquid reading is older than 30 minutes, the mark of the enabled exchange with the largest open interest; null without a current reading. */
  mark: number | null
  /** Price change in 1 h, fraction. */
  change1h: number | null
  /** Price change in 24 h, fraction. */
  change24h: number | null
  /** API 1.102.0: the same sum with every contract counted once on every exchange (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest of the enabled venues added up in each exchange’s own counting (some count long plus short, see openInterestUsd of GET /markets), dYdX and GMX among them (API 1.94.0; GMX half of its long plus short); a venue whose newest market reading is older than 30 minutes is left out (meta.warnings names it, API 1.76.0) (USD). */
  oiUsd: number | null
  /** Open interest change in 1 h (venues with a value at both times), fraction. */
  oiChange1h: number | null
  /** Open interest change in 24 h, fraction. */
  oiChange24h: number | null
  /** Hyperliquid 24 h volume (coins without a current Hyperliquid market: summed over the exchanges with a current reading that report one) (USD). */
  volume24hUsd: number | null
  /** Hyperliquid funding now, annualised fraction (null for a coin without a current Hyperliquid reading). */
  fundingApr: number | null
  /** Predicted next Hyperliquid funding, annualised fraction. */
  fundingPredApr: number | null
  /** Tracked Hyperliquid long USD / short USD. */
  lsHl: number | null
  /** Binance top traders long/short (positions); null when Binance is switched off. */
  lsBinanceTop: number | null
  /** Liquidations in 24 h (CEX as reported; Hyperliquid every account, the newest hours tracked wallets) (USD). */
  liq24hUsd: number | null
  /** Long liquidations in 24 h (USD). */
  liq24hLongUsd: number | null
  /** Short liquidations in 24 h (USD). */
  liq24hShortUsd: number | null
  /** Signed distance mark → nearest big liquidation cluster, fraction (−0.03 = 3 % below). */
  clusterDistance: number | null
  /** USD in that cluster (USD). */
  clusterUsd: number | null
  /** Dominant side of the cluster. */
  clusterSide: "long" | "short" | null
  /** RSI(14) of 1h candles, 0–100. */
  rsi1h: number | null
  /** RSI(14) of 4h candles, 0–100. */
  rsi4h: number | null
  /** 24 h realised volatility of 1h closes, annualised fraction. */
  vol24h: number | null
  /** Maximum leverage the venue allows on this market. */
  maxLeverage: number | null
  /** With byVenue=true: funding now per venue (venue id to annualised fraction), every venue with a current rate; withheld exchanges are missing. */
  fundingAprByVenue?: Record<string, number>
  /** With byVenue=true: funding of the venues in fundingAprByVenue weighted by open interest (sum of open interest × rate over the summed open interest), annualised fraction; null without open interest or where a withheld exchange lists the coin. */
  fundingAprOiWeighted?: number | null
  /** With byVenue=true: every stored long/short ratio per venue (key as in GET /long-short/{coin}/history: binance, binance_top_account, binance_top_position, bybit, gate, gate_top_account, gate_top_position, htx_top_account, htx_top_position, hyperliquid, hyperliquid_accounts), newest value of the last hour; never added up across venues. */
  longShortByVenue?: Record<string, number>
}

export interface PredictedCell {
  /** Predicted rate per hour, fraction. */
  fundingHourly: number
  /** Annualised (hourly × 24 × 365), fraction. */
  fundingApr: number
  /** Funding interval of the venue in hours. */
  intervalHours: number
  /** Next funding time of the venue. */
  nextFundingTime: string | null
  /** Only where the exchange lists another asset under this coin's name (example: PURR, a memecoin on Hyperliquid and a stock elsewhere): what it lists. Its figures are shown, but are in no total, spread or comparison; meta.warnings says so. */
  differentAsset?: string
}

export interface PredictedFundingRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Per venue (hyperliquid, lighter, binance, bybit, gate; switched-off venues are missing). */
  byVenue: {
    /** Predicted funding of the coin on hyperliquid. */
    hyperliquid?: PredictedCell
    /** Predicted funding of the coin on lighter. */
    lighter?: PredictedCell
    /** Predicted funding of the coin on binance. */
    binance?: PredictedCell
    /** Predicted funding of the coin on bybit. */
    bybit?: PredictedCell
    /** Predicted funding of the coin on gate. */
    gate?: PredictedCell
  }
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string
}

export interface PredictedHistoryCell {
  /** Predicted rate per hour, fraction. */
  fundingHourly: number
  /** Annualised (hourly × 24 × 365), fraction. */
  fundingApr: number
  /** Funding interval of the venue in hours at this reading. */
  intervalHours: number
  /** Next settlement of the venue at or after the slot start. */
  nextFundingTime: string | null
  /** When the stored reading of the slot was taken (UTC); null on slots stored before 15 December 2026. Sent since API 1.84.0. */
  observedAt?: string | null
  /** Where nextFundingTime comes from: published = the venue stated this time; rolled = a stated time that had already passed, moved forward by whole funding intervals; rule = no time stated, the venue settles every full hour by protocol rule. null without a time, and on slots stored before 15 December 2026 unless the time was rolled or follows the rule. Sent since API 1.84.0. */
  nextFundingTimeSource?: "published" | "rolled" | "rule" | null
}

export interface FundingIntervalChange {
  /** Venue whose funding interval changed. */
  venue: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate"
  /** Coin. */
  coin: string
  /** Funding interval in hours before the change. */
  oldIntervalHours: number
  /** Funding interval in hours after the change. */
  newIntervalHours: number
  /** The last reading with the old interval (UTC). */
  lastSeenOld: string
  /** The first reading with the new interval (UTC). The change happened between lastSeenOld and firstSeenNew. */
  firstSeenNew: string
}

export interface PredictedFundingSlot {
  /** Start of the 15-minute slot (UTC); the values are the first reading of the prediction in that slot. */
  t: string
  /** Per venue with a reading in this slot (hyperliquid, lighter, binance, bybit, gate; withheld and switched-off venues are missing). fundingHourly is a fraction per hour, fundingApr the same rate annualised (× 24 × 365), nextFundingTime the next settlement at or after the slot start, observedAt the time of the stored reading, nextFundingTimeSource the origin of nextFundingTime. */
  byVenue: {
    /** Predicted funding of the coin on hyperliquid in this slot. */
    hyperliquid?: PredictedHistoryCell
    /** Predicted funding of the coin on lighter in this slot. */
    lighter?: PredictedHistoryCell
    /** Predicted funding of the coin on binance in this slot. */
    binance?: PredictedHistoryCell
    /** Predicted funding of the coin on bybit in this slot. */
    bybit?: PredictedHistoryCell
    /** Predicted funding of the coin on gate in this slot. */
    gate?: PredictedHistoryCell
  }
}

export interface SentimentInput {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: "momentum" | "volatility" | "funding" | "oi" | "longShort" | "liquidations" | "whales"
  /** Name of the input, e.g. "Price momentum". */
  name: string
  /** Fixed weight of the input (of 100). */
  weight: number
  /** ok = counted; collecting = fewer than method.minSamples earlier daily values; missing = no data for the period; off = a source of it is switched off. */
  status: "ok" | "collecting" | "missing" | "off"
  /** Earlier daily values in the 365-day lookback. */
  samples: number
  /** 0–100: percentile against its own lookback (volatility inverted); null unless ok. */
  score: number | null
  /** Points this input adds to the total (weight renormalised over the counted inputs); null unless ok. */
  points: number | null
}

export type SentimentLabel = "Extreme fear" | "Fear" | "Neutral" | "Greed" | "Extreme greed"

export interface SentimentDay {
  /** UTC date of the 00:00 value (YYYY-MM-DD). */
  day: string
  /** 00:00 UTC of that day. */
  at: string
  /** 0–100. */
  score: number
  /** Label of the band the rounded score falls into (method.bands). */
  label: SentimentLabel
  /** Sum of the weights of the inputs that counted (of 100). */
  weightUsed: number
}

export interface Sentiment {
  /** Always "Blockmetric Sentiment". */
  name: string
  /** Current value with its breakdown; null while less than method.minWeight of the weight has enough history. */
  current: {
    /** Time of the value. */
    at: string
    /** 0–100. */
    score: number
    /** Label of the band the rounded score falls into. */
    label: SentimentLabel
    /** true: no fresh intraday value, this is the latest daily value at 00:00 UTC. */
    daily: boolean
    /** Sum of the weights of the inputs that counted (of 100; at least method.minWeight). */
    weightUsed: number
    /** Affected parts of the service. */
    components: SentimentInput[]
  } | null
  /** Daily values at 00:00 UTC, oldest first; days without a score are left out. */
  history: SentimentDay[]
  /** First day with a score. */
  firstDay: string | null
  /** The fixed rules of the index (/historical-data#sentiment). */
  method: {
    /** Days of daily values every input is ranked against. */
    lookbackDays: number
    /** Earlier daily values an input needs before it counts. */
    minSamples: number
    /** Minimum weight (of 100) of the counted inputs for a value. */
    minWeight: number
    /** Label bands on the rounded score. */
    bands: {
      /** Lowest rounded score of the band. */
      from: number
      /** Highest rounded score of the band. */
      to: number
      /** Name of the band. */
      label: SentimentLabel
    }[]
  }
}

export interface SpreadLeg {
  venue: Venue
  /** Annualised funding, fraction; null for an exchange whose raw rates are withheld (meta.restricted). */
  fundingApr: number | null
  /** Funding interval in hours (null when unknown). */
  intervalHours: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest on this venue in its own counting; null when unknown or withheld (USD). */
  openInterestUsd: number | null
}

export interface FundingSpreadRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** current = the venues’ rates now, predicted = predicted next rates. */
  basis: "current" | "predicted"
  /** The venue with the highest annualised funding of the coin. */
  high: SpreadLeg
  /** The venue with the lowest annualised funding of the coin. */
  low: SpreadLeg
  /** high − low, annualised fraction. */
  spreadApr: number
  /** Spread per day (spreadApr / 365), fraction. */
  spreadDaily: number
  /** Smaller openInterestUsd of the two legs; null when a leg is withheld (USD). */
  minOpenInterestUsd: number | null
  /** Venues with a rate for this coin. */
  venues: number
  /** Newest data time of this item (ISO 8601 UTC). */
  updatedAt: string
}

export interface Movement {
  /** "m<id>" on-chain movement, "p<id>" Hyperliquid position change, "t<id>" Hyperliquid trade print. */
  id: string
  /** Block time (on-chain) or event time. */
  ts: string
  /** Type of the item (enum of this field). */
  type: "transfer" | "exchange_in" | "exchange_out" | "exchange_exchange" | "mint" | "burn" | "bridge" | "dex_buy" | "dex_sell" | "perp_position" | "big_trade"
  /** ethereum | arbitrum | base | bitcoin | hyperliquid. */
  chain: string
  /** Asset symbol (USDT, USDC, ETH, WETH, BTC, WBTC, …) or Hyperliquid coin. */
  asset: string
  /** Units of the asset. */
  amount: number | null
  /** Value at our price: stablecoins at the fresh on-chain price feed answer, WBTC at Hyperliquid BTC mark × the on-chain WBTC / BTC feed, other assets at the Hyperliquid mark; null = price unavailable (USD). */
  usd: number | null
  /** Basis of usd: "price_feed:USDC/USD" (on-chain price feed answer; details.value names the answer and its round time), "hl:ETH" (Hyperliquid mark), "hl:BTC*price_feed:WBTC/BTC", "unavailable" (no fresh price, usd null), "hyperliquid" (position / trade value). */
  priceSource: string | null
  /** Factual one-liner, e.g. "50M USDT ($50M) moved to Binance from 0x12ab…cd34 on Ethereum" (a wallet without a sourced label is named by its address). */
  title: string
  /** Context from our own records, e.g. "largest USDC mint this week". */
  context: string | null
  /** Start of the window (ISO 8601 UTC) or the sending side of a movement. */
  from: {
    /** Wallet or contract address (EVM lowercase 0x…, or Bitcoin). */
    address: string | null
    /** Label with a cited source, else null (no sourced label). */
    label: string | null
    /** Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none. */
    url: string | null
  } | null
  /** End of the window (ISO 8601 UTC) or the receiving side of a movement. */
  to: {
    /** Wallet or contract address (EVM lowercase 0x…, or Bitcoin). */
    address: string | null
    /** Display label: a label with a cited source, else the self-chosen leaderboard name (unverified). */
    label: string | null
    /** Our wallet page of the address, https://blockmetric.io/wallet/<address> (since 1.66.0; before an explorer page); null where we have none. */
    url: string | null
  } | null
  /** Our page of the transaction, https://blockmetric.io/tx/<chain>/<hash> (since 1.66.0; before an explorer URL); null off-chain. */
  txUrl: string | null
  /** Readable details (chain, amount, value basis, block, venue, label source …). */
  details: Record<string, string>
}

export interface ExchangeFlows {
  /** Window in hours. */
  windowHours: number
  /** Start of the window (full hour). */
  since: string
  /** The rows of this view. */
  rows: {
    /** Exchange name (as labelled from its own proof-of-reserves addresses). */
    exchange: string
    /** Asset symbol (stablecoins, ETH, BTC …). */
    asset: string
    /** Chains involved. */
    chains: string[]
    /** Inflow (USD). */
    inUsd: number
    /** Outflow (USD). */
    outUsd: number
    /** In − out (USD). */
    netUsd: number
    /** Units of the asset that flowed in (priced and unpriced). */
    inAmount: number
    /** Units of the asset that flowed out. */
    outAmount: number
    /** Transfers in. */
    inCount: number
    /** Transfers out. */
    outCount: number
    /** Transfers in without a fresh price (not in any USD figure). */
    unpricedInCount: number
    /** Transfers out without a fresh price. */
    unpricedOutCount: number
    /** Units of the unpriced inflows. */
    unpricedInAmount: number
    /** Units of the unpriced outflows. */
    unpricedOutAmount: number
  }[]
  /** Totals per exchange over all assets (priced transfers only). */
  byExchange: {
    /** Exchange name (as labelled from its own proof-of-reserves addresses). */
    exchange: string
    /** Inflow (USD). */
    inUsd: number
    /** Outflow (USD). */
    outUsd: number
    /** In − out (USD). */
    netUsd: number
  }[]
  /** First hour with data. */
  coverageFrom: string | null
  /** Latest hour with data. */
  updatedAt: string | null
}

export interface LivePrice {
  /** The market under its Hyperliquid name (BTC, kPEPE); builder-deployed markets as dex:COIN. */
  coin: string
  /** Venue of the trade. */
  venue: "hyperliquid"
  /** Price of the latest trade, as the venue reports it. */
  price: number
  /** Time of that trade. */
  ts: string
  /** Seconds since the trade when answered. */
  ageSec: number
  /** true when the trade is older than 2 minutes or the live feed has not been refreshed for 20 seconds. */
  stale: boolean
}

export interface TapePrint {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  venue: FlowVenue
  /** perp = perpetual futures, spot = spot market. */
  market: "perp" | "spot"
  /** Side of the taker. */
  side: "buy" | "sell"
  /** Volume-weighted price of the print. */
  px: number
  /** Print size (USD). */
  usd: number
  /** Trades merged into the print. */
  fills: number
  /** Hyperliquid address, lowercase. */
  taker: string | null
  /** The taker is a tracked Hyperliquid whale. */
  whale: boolean
}

export interface TickTrade {
  /** Arrival number (rising across the store): the row id and the forward-polling position (after). */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** When our live feed received the trade; null for a trade taken from the fill record alone. */
  receivedAt: string | null
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** perp = perpetual futures, spot = spot market. */
  market: "perp" | "hip3" | "spot"
  /** HIP-3 dex of the market (the part before the colon). */
  dex: string | null
  /** Side of the taker. */
  side: "buy" | "sell"
  /** Trade price, exactly as reported. */
  px: number
  /** Trade size in coins, exactly as reported. */
  sz: number
  /** Computed by us: px × sz; Hyperliquid to 15 significant digits (the float noise of the product removed, every digit of the two reported values kept), Lighter decimal-exact (USD). */
  usd: number
  /** Trade id (Hyperliquid: unique per coin; Lighter: unique over all markets). */
  tid: number
  /** Transaction hash (Hyperliquid: of the taker order). */
  hash: string | null
  /** Hyperliquid address, lowercase. */
  buyer: string | null
  /** Hyperliquid address, lowercase. */
  seller: string | null
  /** Block number (Hyperliquid block, Lighter block height); null until the fill record hour (Hyperliquid) or the closed day (Lighter, unless the live feed sent it) is in. */
  block: number | null
  /** Either side was a liquidation fill; null until the fill record hour is in. Lighter: the trade type is liquidation. */
  liquidation: boolean | null
  /** Venue of the trade (the venue parameter; since 1.88.0). */
  venue: "hyperliquid" | "lighter"
  /** Lighter trade type: trade | liquidation | deleverage | market-settlement; null for Hyperliquid (since 1.88.0). */
  type: string | null
  /** Lighter only, since 1.98.0: the stored decimal text of px, sz or usd where it holds more digits than a JSON number carries (about 16 significant digits); present only then, with only those fields. The trades_lighter day files hold the same text. */
  text?: {
    /** Stored decimal text of px. */
    px?: string
    /** Stored decimal text of sz. */
    sz?: string
    /** Stored decimal text of usd. */
    usd?: string
  }
}

export interface OrderbookDepth {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Start of the window read. */
  from: string
  /** End of the window read (exclusive). */
  to: string
  /** Point spacing in minutes (1 = every stored minute). */
  stepMinutes: number
  /** The bands around the mid, fractions: [0.005, 0.01, 0.02]. */
  bands: number[]
  /** Venues with at least one point in the window. */
  venues: BookVenueName[]
  /** One point per venue and slot with a stored book, venue by venue, oldest first. */
  points: ({
    venue: BookVenueName
    /** Slot start: the minute (stepMinutes 1) or the start of the step. */
    t: string
    /** Exact time of the stored book the point is from. */
    at: string
    /** (best bid + best ask) / 2 of that book. */
    mid: number
    /** Bids within 0.5 % below the mid (USD). */
    bid05: number
    /** Asks within 0.5 % above the mid (USD). */
    ask05: number
    /** Bids within 1 % below the mid (USD). */
    bid1: number
    /** Asks within 1 % above the mid (USD). */
    ask1: number
    /** Bids within 2 % below the mid (USD). */
    bid2: number
    /** Asks within 2 % above the mid (USD). */
    ask2: number
    /** Present when the book ends before a band edge: the fields that hold the depth up to the edge of the book, a lower bound. */
    partial?: ("bid05" | "ask05" | "bid1" | "ask1" | "bid2" | "ask2")[]
  })[]
  /** Periods in which a streamed book was not readable or not exact, oldest first (at most the newest 500). */
  gaps: ({
    venue: BookVenueName
    /** no_book: no readable book; sequence_gap: updates of the exchange were lost, the depth may count levels already removed; crossed: best bid at or above best ask. */
    reason: "no_book" | "sequence_gap" | "crossed"
    /** Start of the period. */
    from: string
    /** End of the period; null while it is open. */
    to: string | null
  })[]
}

export interface TickCandles {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** perp = perpetual futures, spot = spot market. */
  market: "perp" | "hip3" | "spot"
  /** HIP-3 dex of the market (the part before the colon). */
  dex: string | null
  /** Candle width. */
  tf: "1s" | "5s" | "15s" | "30s" | "1m"
  /** Start of the window read (rounded down to the candle width). */
  from: string
  /** End of the window read (exclusive). */
  to: string
  /** One candle per interval with at least one trade, oldest first. */
  candles: {
    /** Interval start (UTC). */
    t: string
    /** Price of the first trade of the interval, exactly as reported. */
    open: number
    /** Highest trade price, exactly as reported. */
    high: number
    /** Lowest trade price, exactly as reported. */
    low: number
    /** Price of the last trade of the interval, exactly as reported. */
    close: number
    /** Coins traded (Σ sz, summed exactly). */
    volume: number
    /** Σ px × sz in the quote currency (USDC on almost every market), summed exactly. */
    quoteVolume: number
    /** Volume-weighted average price: volumeUsd / volume. */
    vwap: number
    /** Trades in the interval. */
    trades: number
    /** Coins bought by takers (sell side = volume − buyVolume). */
    buyVolume: number
    /** Σ px × sz of the trades with a buying taker. */
    buyQuoteVolume: number
    /** Exchange time of the first trade. */
    firstTradeAt: string
    /** Exchange time of the last trade. */
    lastTradeAt: string
  }[]
}

/** Body of webhook deliveries and `data:` of stream events. */
export interface EventEnvelope {
  /** "evt_<radar event id>": identical on retries; deduplicate on it. */
  id: string
  /** Event kind or "test". */
  type: "whale_open" | "whale_close" | "whale_liquidated" | "big_liquidation" | "liq_cascade" | "funding_extreme" | "funding_flip" | "oi_spike" | "hack" | "depeg" | "tvl_drop" | "cex_outflow" | "whale_near_liq" | "record" | "smart_money" | "hl_market_change" | "hl_manipulation" | "hl_adl" | "oracle_deviation" | "vault_drawdown" | "liq_extreme" | "protocol_outflow" | "incident" | "unusual_outflow" | "big_transfer" | "stablecoin_mint" | "stablecoin_burn" | "dex_whale_trade" | "risk_wallet_move" | "risk_wallet_listed" | "market_change" | "test"
  /** Unix seconds of the event. */
  created: number
  /** One item of GET /radar/events. */
  data: {
    /** Stable id of the item; on paginated feeds the order key together with ts. */
    id: number
    /** Time of the event (ISO 8601 UTC). */
    ts: string
    /** Kind of the item (enum of this field). */
    kind: "whale_open" | "whale_close" | "whale_liquidated" | "big_liquidation" | "liq_cascade" | "funding_extreme" | "funding_flip" | "oi_spike" | "hack" | "depeg" | "tvl_drop" | "cex_outflow" | "whale_near_liq" | "record" | "smart_money" | "hl_market_change" | "hl_manipulation" | "hl_adl" | "oracle_deviation" | "vault_drawdown" | "liq_extreme" | "protocol_outflow" | "incident" | "unusual_outflow" | "big_transfer" | "stablecoin_mint" | "stablecoin_burn" | "dex_whale_trade" | "risk_wallet_move" | "risk_wallet_listed" | "market_change" | "test"
    severity: Severity
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string | null
    /** One-line factual title in our own words. */
    title: string
    /** Details in our own words, or null. */
    body: string | null
    /** Kind-specific details or null. */
    data: unknown
    /** Data source id or name of this item. */
    source: string | null
    /** true when an oversized event was shortened. Fetch it via GET /radar/events. */
    truncated?: boolean
  }
  /** The same moment as `created`, ISO 8601 UTC to the millisecond as stored (API 1.14.0; to the millisecond since 1.98.0, before cut to the second; absent only on retries of older deliveries). */
  createdAt?: string
}

export interface Me {
  /** true = keyless access (X-Blockmetric-Access: public). */
  keyless: boolean
  /** The calling key; null with keyless access. */
  key: {
    /** Prefix and last 4 characters (bm_live_…ABCD), never the key. */
    masked: string
    /** Your label of the key. */
    name: string | null
    /** Created. */
    createdAt: string
    /** Expiry; null = none. */
    expiresAt: string | null
    /** Last request with the key (updated at most once a minute). */
    lastUsedAt: string | null
    /** api = this data API, node = the node gateway. */
    scopes: ("api" | "node")[]
    /** CIDR ranges the key is limited to; empty = any address. */
    ipAllowlist: string[]
    /** Browser origins that may use the key; empty = server use only. */
    allowedOrigins: string[]
  } | null
  plan: Plan
  /** Limits of the plan. */
  limits: {
    /** Requests per minute (account, all keys). */
    perMinute: number
    /** Requests per UTC day. */
    perDay: number
    /** Webhook endpoints the plan includes. */
    webhookEndpoints: number
    /** Concurrent live streams the plan includes. */
    streams: number
  }
  /** Requests of the account in the current minute and UTC day (this request is not counted). */
  usage: {
    /** The current one-minute window; null when unknown. */
    minute: UsageWindow | null
    /** The current UTC day; null when unknown. */
    day: UsageWindow | null
  }
  /** Requests beyond the daily limit (billed per 1,000 calls up to the monthly cap). */
  overage: {
    /** The plan can bill requests beyond the daily limit (Business). */
    available: boolean
    /** Overage is switched on for the account. */
    enabled: boolean
    /** Monthly cap of the overage cost in USD. */
    capUsd: number | null
    /** Price per 1,000 calls beyond the daily limit in USD. */
    pricePer1kUsd: number | null
    /** Calls billed as overage this UTC month. */
    monthCalls: number
    /** Overage cost this UTC month (USD). */
    monthCostUsd: number
  }
  /** Data scope of the plan. */
  access: {
    /** Days of history the plan reads. */
    historyDays: number
    /** Feed delay in minutes (0 = real time). */
    delayMinutes: number
    /** Heatmap intervals of the plan. */
    heatmapTimeframes: ("1m" | "5m" | "15m" | "1h" | "4h" | "12h" | "1d")[]
    /** Coins with liquidation levels now (top by open interest); null = every coin. */
    liqMapCoins: number | null
    /** Whether the licence allows commercial use (see meta.license). */
    commercial: boolean
  }
  /** Exchanges whose raw rows the API withholds. */
  restrictedVenues: ("binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget")[]
}

export interface UsageWindow {
  /** Requests allowed in the window. */
  limit: number
  /** Requests used. */
  used: number
  /** Requests left. */
  remaining: number
  /** When the window resets. */
  resetsAt: string
}

/** data of whale_open (open, increase, flip), whale_close (close, decrease) and whale_liquidated: one position change of a tracked Hyperliquid wallet between two reads. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataWhale {
  /** hyperliquid. */
  venue?: string
  /** Wallet address, lowercase. */
  address?: string
  /** Display label (a label with a cited source, else the cleaned self-chosen leaderboard name), or null. */
  label?: string | null
  /** Account value at the read (USD). */
  accountValue?: number | null
  /** The position change behind the event. */
  action?: "open" | "increase" | "flip" | "close" | "decrease" | "liquidated"
  /** long or short, null when not reported. */
  side?: "long" | "short" | null
  /** Side before the change, null when there was no position. */
  prevSide?: "long" | "short" | null
  /** Amount the event is judged by (USD): the new notional for a flip, else the absolute change; liquidated: the notional of the liquidation fills. */
  usd?: number
  /** Signed change of the notional (USD). */
  usdDelta?: number | null
  /** Signed change of the size in coins. */
  sizeDelta?: number | null
  /** Size after the change in coins. */
  size?: number | null
  /** Size before the change in coins. */
  prevSize?: number | null
  /** Notional after the change (USD). */
  positionUsd?: number | null
  /** Notional before the change (USD). */
  prevPositionUsd?: number | null
  /** Mark at the read, or the size-weighted price of the liquidation fills. */
  price?: number | null
  /** Entry price of the position. */
  entryPx?: number | null
  /** Liquidation price Hyperliquid reported. */
  liqPx?: number | null
  /** Leverage set for the market as Hyperliquid reports it (the cap of the margin, see leverageType), not notional ÷ account value. */
  leverage?: number | null
  /** cross | isolated. */
  leverageType?: string | null
  /** close / decrease: the realized PnL of the closing fills after their own fees (closing fees only, opening fees not included), before funding, once confirmed, null until then; liquidated: the closed PnL of the liquidation fills; events before 21.12.2026 may carry the unrealised PnL at the read before (USD). */
  pnlUsd?: number | null
  /** What pnlUsd is: realized_fills_after_fees = sum of closedPnl minus the fees of the closing fills only (before funding); closed_pnl_fills = closedPnl of the liquidation fills; unrealized_last_poll = older events only. */
  pnlBasis?: "realized_fills_after_fees" | "closed_pnl_fills" | "unrealized_last_poll" | null
  /** close / decrease once the closing fills confirm it (absent before): the exact realized figures. */
  realized?: {
    /** Sum of closedPnl minus the fees of the closing fills, before funding (USD). */
    realizedPnl: number
    /** Fees of the closing fills only (opening fees of the position not included; negative = rebate) (USD). */
    feesUsd: number
    /** Size-weighted price of the closing fills. */
    exitPx: number
    /** Closed size in coins (sum of the closing fills). */
    closedSz: number
    /** Holding time in ms from the open to the last closing fill, only when exact; null when the open is known as a window between two reads (see heldMinMs / heldMaxMs). */
    heldMs: number | null
    /** How realizedPnl is computed (closing fills, closing fees, before funding). */
    basis: "realized_fills_after_fees"
    /** Sum of closedPnl of the closing fills (USD). */
    closedPnl?: number
    /** Number of closing fills. */
    fills?: number
    /** Time of the last closing fill. */
    lastFillTime?: string
    /** Entry price Hyperliquid reported at the read before the close. */
    entryPx?: number | null
    /** Shortest possible holding time in ms (the open happened between two reads). */
    heldMinMs?: number | null
    /** Longest possible holding time in ms. */
    heldMaxMs?: number | null
    /** Holding time as text (e.g. 37h), only where both bounds give the same text. */
    held?: string | null
    /** Funding is not in the fills: realizedPnl is before funding. */
    funding?: "not_included"
  }
  /** Read before the change. */
  prevPolledAt?: string | null
  /** Read that saw the change. */
  polledAt?: string
  /** true: confirmed by Hyperliquid liquidation fills of the wallet. */
  confirmed?: boolean
  /** whale_liquidated: the confirming liquidation fills (fills, sz, usd, px, time, hash, method, markPx, closedPnl). */
  liquidation?: Record<string, unknown>
  /** true: a partial liquidation, the position shrank. */
  partial?: boolean
  /** trades_stream: the change was seen in the wallet fills and confirmed by the read. */
  basis?: string
  /** Lowest mark sampled between the two reads. */
  markMin?: number | null
  /** Highest mark sampled between the two reads. */
  markMax?: number | null
  /** id of the matching item of GET /whales/feed. */
  positionEventId?: number | null
}

/** data of big_liquidation: one liquidation order a venue reported. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataBigLiquidation {
  /** Venue that reported the liquidation. */
  venue?: Venue
  /** Side of the liquidated position. */
  side?: "long" | "short" | null
  /** Notional of the order (USD). */
  usd?: number | null
  /** Price of the order. */
  price?: number | null
  /** Size in coins. */
  qty?: number | null
  /** The venue order id we stored. */
  sourceId?: string
}

/** data of liq_cascade: liquidations of one coin across venues within a short window. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataLiqCascade {
  /** Sum of the liquidations in the window (USD). */
  usd?: number
  /** Long liquidations (USD). */
  longUsd?: number
  /** Short liquidations (USD). */
  shortUsd?: number
  /** Liquidations in the window. */
  count?: number
  /** Window length in minutes. */
  windowMinutes?: number
  /** USD per venue (a withheld exchange is left out, its amount stays in the sums only where it cannot be read back). */
  byVenue?: Record<string, number>
  /** First liquidation of the window. */
  firstTs?: string
  /** Last liquidation of the window. */
  lastTs?: string
  /** Venues in the window, when the amounts are withheld. */
  venues?: string[]
  /** Venues whose full record for the window was not in yet. The event is updated in place, with the same id, once it is. */
  incompleteVenues?: string[]
}

/** data of funding_extreme and funding_flip: the funding of one coin on one venue. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataFunding {
  /** Venue of the funding rate. */
  venue?: Venue
  /** Annualised funding, fraction. */
  fundingApr?: number | null
  /** funding_flip: the annualised funding before the flip, fraction. */
  prevFundingApr?: number | null
  /** Funding per hour, fraction. */
  fundingHourly?: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd?: number | null
  /** Open interest of the market in the exchange’s own counting (USD). */
  openInterestUsd?: number | null
  /** Mark price. */
  mark?: number | null
}

/** data of oi_spike: open interest of one coin on one venue rose fast, measured in coins. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataOiSpike {
  /** Venue of the open interest. */
  venue?: Venue
  /** Change in coins from the lowest value of the window, fraction (0.2 = +20 %). */
  change?: number
  /** Direction only, while the exchange figures are withheld. */
  direction?: "up" | "down"
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd?: number | null
  /** Open interest now in the exchange’s own counting (USD). */
  openInterestUsd?: number | null
  /** Open interest at the start of the window in the exchange’s own counting (USD). */
  prevOpenInterestUsd?: number | null
  /** Open interest now in coins: the open interest in USD divided by the mark at that read. */
  openInterestCoins?: number
  /** Open interest at the start of the window in coins (USD divided by the mark). */
  prevOpenInterestCoins?: number
  /** Minutes from the lowest value to now. */
  windowMinutes?: number
  /** Time of the lowest value. */
  sinceTs?: string
}

/** data of depeg: a stablecoin away from $1 on consecutive price checks, its deepening and its recovery. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataDepeg {
  /** Stablecoin. */
  name?: string
  /** Stablecoin symbol. */
  symbol?: string
  /** Price in USD. */
  price?: number
  /** price − 1, fraction. */
  deviation?: number
  /** The same as deviation. */
  change?: number
  /** Time of the price. */
  priceTs?: string
  /** depeg = first report, deepened = a higher severity, recovered = back near $1. */
  phase?: "depeg" | "deepened" | "recovered"
  /** deepened / recovered: when the depeg was first reported. */
  depegSince?: string | null
}

/** data of tvl_drop: a fast fall of the TVL of a protocol (possible: TVL also moves with data changes). Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataTvlDrop {
  /** Protocol. */
  name?: string
  /** Protocol id. */
  slug?: string
  /** Protocol category. */
  category?: string | null
  /** TVL now (USD). */
  tvlUsd?: number
  /** Highest TVL of the window (USD). */
  prevTvlUsd?: number
  /** Change from the highest value, fraction. */
  change?: number
  /** Minutes from the highest value to now. */
  windowMinutes?: number
  /** true: chains are missing from the new breakdown, likely a data change. */
  possibleMethodologyChange?: boolean
  /** Chains missing from the new breakdown. */
  missingChains?: string[]
  /** Time of the highest value. */
  sinceTs?: string
}

/** data of cex_outflow: net outflow of the tracked wallets of one exchange, valued at current prices. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataCexOutflow {
  /** Exchange. */
  name?: string
  /** Net outflow (USD). */
  usd?: number
  /** Outflow / earlier balance, negative fraction. */
  change?: number
  /** Earlier balance of the tracked wallets (USD). */
  prevUsd?: number
  /** Signed flow per asset in USD. */
  byAsset?: Record<string, number>
  /** Tracked wallets of the exchange. */
  wallets?: number
  /** Window in minutes. */
  windowMinutes?: number
  /** Start of the window. */
  sinceTs?: string
  /** Chain of the balances. */
  chain?: string
}

/** data of incident: a curated security incident (our own write-up with primary sources), or with update true one meaningful update of it. Every field is optional (older events, withheld exchange figures); further fields may be added. */
export interface RadarEventDataIncident {
  /** Curated incident id (GET /security/incidents, id inc_<incidentId>). */
  incidentId?: number
  /** Affected protocol or project. */
  protocol?: string
  /** Affected protocol or project. Deprecated: use protocol (same value). */
  name?: string
  /** UTC day of the incident (YYYY-MM-DD). */
  date?: string
  /** Incident type (exploit, oracle_manipulation, …). */
  type?: string
  /** Chains involved. */
  chains?: string[]
  /** Confirmed loss (a primary source we read, or our own on-chain sum); null without one, also when a figure is reported but not confirmed (USD). */
  amountUsd?: number | null
  /** Confirmed loss (USD). Deprecated: use amountUsd (same value). */
  usd?: number | null
  /** confirmed: amountUsd is set. reported: a named party states a figure that we link and did not read ourselves. none: no figure. */
  amountStatus?: "confirmed" | "reported" | "none"
  /** Present with amountStatus "reported": the reported, not confirmed loss when every source states the same value, else null (USD). */
  amountReportedUsd?: number | null
  /** Present with amountStatus "reported": lowest reported figure (USD). */
  amountReportedMinUsd?: number | null
  /** Present with amountStatus "reported": highest reported figure (USD). */
  amountReportedMaxUsd?: number | null
  /** Present with amountStatus "reported": the figure in the sources’ own wording, a range when they differ. */
  amountReportedText?: string | null
  /** Present with amountStatus "reported": every reported figure with its source. */
  amountReported?: ({
    /** The value the source states, exactly as stated (USD). */
    usd: number
    /** The figure in the source’s own wording, e.g. "about $5.71 million". */
    text: string
    /** true: the wording marks the figure as approximate ("about", "~", "roughly"). */
    approximate: boolean
    /** Organisation of the linked report (the outlet, the security firm, the project). */
    source: string
    /** The party the linked report names as the origin of the figure, null when it is the report’s own count. */
    statedBy: string | null
    /** Kind of the linked report. */
    sourceType: "project" | "firm" | "outlet" | "authority"
    /** The linked report that states the figure. */
    url: string
    /** UTC day of the report (YYYY-MM-DD): the day of an X post, else the day we linked it. */
    date: string | null
  })[]
  /** The loss as the primary source words it, when it gives no single USD figure. */
  amountText?: string | null
  /** Recovered or frozen amount (USD). */
  recoveredUsd?: number | null
  /** unknown | ongoing | funds_frozen | partially_recovered | recovered | not_recovered | resolved. */
  status?: string
  /** Primary source of the amount. */
  sourceUrl?: string | null
  /** true: the event is a record, not news, and is never alerted, posted, webhooked or streamed: a seeded incident from before our live curation, or a quietly listed entry (quiet true). */
  historical?: boolean
  /** true: a quietly listed database entry (below the size bar of alerts, or filed from research after the fact). Present with historical true; the record keeps its own publication time. */
  quiet?: boolean
  /** true: this event is an update of the incident (the incident itself is the event with the same incidentId and no update). */
  update?: boolean
  /** Update: id of the update in the incident history. */
  updateId?: number
  /** Update: id of the radar event of the incident. */
  updateOf?: number | null
  /** Update: why it is meaningful: amount, recovered, status, postmortem, attribution, or a linked agency release. */
  reasons?: string[]
  /** Update: every field that changed. */
  changes?: ({
    /** The changed field. */
    field: string
    /** Value before. */
    from: string | number | null
    /** Value after. */
    to: string | number | null
  })[]
}

/** A radar event of kind whale_open with its typed data. */
export interface RadarEventWhaleOpen {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always whale_open. */
  kind: "whale_open"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of whale_open (null when an oversized webhook body was shortened). */
  data: RadarEventDataWhale | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind whale_close with its typed data. */
export interface RadarEventWhaleClose {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always whale_close. */
  kind: "whale_close"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of whale_close (null when an oversized webhook body was shortened). */
  data: RadarEventDataWhale | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind whale_liquidated with its typed data. */
export interface RadarEventWhaleLiquidated {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always whale_liquidated. */
  kind: "whale_liquidated"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of whale_liquidated (null when an oversized webhook body was shortened). */
  data: RadarEventDataWhale | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind big_liquidation with its typed data. */
export interface RadarEventBigLiquidation {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always big_liquidation. */
  kind: "big_liquidation"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of big_liquidation (null when an oversized webhook body was shortened). */
  data: RadarEventDataBigLiquidation | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind liq_cascade with its typed data. */
export interface RadarEventLiqCascade {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always liq_cascade. */
  kind: "liq_cascade"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of liq_cascade (null when an oversized webhook body was shortened). */
  data: RadarEventDataLiqCascade | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind funding_extreme with its typed data. */
export interface RadarEventFundingExtreme {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always funding_extreme. */
  kind: "funding_extreme"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of funding_extreme (null when an oversized webhook body was shortened). */
  data: RadarEventDataFunding | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind funding_flip with its typed data. */
export interface RadarEventFundingFlip {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always funding_flip. */
  kind: "funding_flip"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of funding_flip (null when an oversized webhook body was shortened). */
  data: RadarEventDataFunding | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind oi_spike with its typed data. */
export interface RadarEventOiSpike {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always oi_spike. */
  kind: "oi_spike"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of oi_spike (null when an oversized webhook body was shortened). */
  data: RadarEventDataOiSpike | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind depeg with its typed data. */
export interface RadarEventDepeg {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always depeg. */
  kind: "depeg"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of depeg (null when an oversized webhook body was shortened). */
  data: RadarEventDataDepeg | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind tvl_drop with its typed data. */
export interface RadarEventTvlDrop {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always tvl_drop. */
  kind: "tvl_drop"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of tvl_drop (null when an oversized webhook body was shortened). */
  data: RadarEventDataTvlDrop | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind cex_outflow with its typed data. */
export interface RadarEventCexOutflow {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always cex_outflow. */
  kind: "cex_outflow"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of cex_outflow (null when an oversized webhook body was shortened). */
  data: RadarEventDataCexOutflow | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of kind incident with its typed data. */
export interface RadarEventIncident {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** Always incident. */
  kind: "incident"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Details of incident (null when an oversized webhook body was shortened). */
  data: RadarEventDataIncident | null
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event of a kind without a data schema here; data stays open. */
export interface RadarEventOther {
  /** Stable id of the item; on paginated feeds the order key together with ts. */
  id: number
  /** Time of the event (ISO 8601 UTC). */
  ts: string
  /** A kind without its own data schema. */
  kind: "hack" | "whale_near_liq" | "record" | "smart_money" | "hl_market_change" | "hl_manipulation" | "hl_adl" | "oracle_deviation" | "vault_drawdown" | "liq_extreme" | "protocol_outflow" | "unusual_outflow" | "big_transfer" | "stablecoin_mint" | "stablecoin_burn" | "dex_whale_trade" | "risk_wallet_move" | "risk_wallet_listed" | "market_change"
  severity: Severity
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string | null
  /** One-line factual title in our own words. */
  title: string
  /** Details in our own words, or null. */
  body: string | null
  /** Kind-specific details (JSON) or null: no fixed schema for these kinds yet. */
  data: unknown
  /** Data source id of the event (for example radar). */
  source: string | null
}

/** A radar event (the same object as RadarEvent) typed by its kind: a data schema for whale_open, whale_close, whale_liquidated, big_liquidation, liq_cascade, funding_extreme, funding_flip, oi_spike, depeg, tvl_drop, cex_outflow, incident; every other kind is RadarEventOther with data open. Use it to read data per kind; the endpoints keep returning RadarEvent, so nothing changes for existing clients, and a kind added later arrives as RadarEventOther until it gets a schema. */
export type RadarEventTyped = RadarEventWhaleOpen | RadarEventWhaleClose | RadarEventWhaleLiquidated | RadarEventBigLiquidation | RadarEventLiqCascade | RadarEventFundingExtreme | RadarEventFundingFlip | RadarEventOiSpike | RadarEventDepeg | RadarEventTvlDrop | RadarEventCexOutflow | RadarEventIncident | RadarEventOther

export interface SpotPerp {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Window in hours as applied. */
  hours: number
  /** Bar size of the points in minutes. */
  stepMinutes: number
  /** Window start (first bar). */
  from: string
  /** Window end. */
  to: string
  /** Spot taker flow of the exchanges whose spot trades are recorded (empty venues: none for this coin). */
  spot: {
    /** Venues summed on this side. */
    venues: string[]
    /** Taker buys over the common bars (USD). */
    buyUsd: number
    /** Taker sells over the common bars (USD). */
    sellUsd: number
    /** buyUsd - sellUsd (USD). */
    delta: number
  }
  /** Perpetual taker flow of every venue served. */
  perp: {
    /** Venues summed on this side. */
    venues: string[]
    /** Taker buys over the common bars (USD). */
    buyUsd: number
    /** Taker sells over the common bars (USD). */
    sellUsd: number
    /** buyUsd - sellUsd (USD). */
    delta: number
  }
  /** Perpetual taker flow of the spot venues alone (same exchange, like for like). */
  perpSameVenue: {
    /** Venues summed on this side. */
    venues: string[]
    /** Taker buys over the common bars (USD). */
    buyUsd: number
    /** Taker sells over the common bars (USD). */
    sellUsd: number
    /** buyUsd - sellUsd (USD). */
    delta: number
  }
  /** Spot taker volume ÷ (spot + perp of the same exchange), fraction; null without volume. */
  spotShare: number | null
  /** aligned: both net bought or both net sold; diverging: opposite ways; flat: no net delta on one side; null without a common bar. */
  reading: "aligned" | "diverging" | "flat" | null
  /** Market with the larger net delta in USD (absolute); null when equal or without a common bar. */
  larger: "spot" | "perp" | null
  /** Common bars behind the points (a bar missing on either market is left out of both). */
  bars: number
  /** One plain sentence of the window; null without a common bar. */
  summary: string | null
  /** Cumulative deltas from the earliest common bar, oldest first. */
  points: {
    /** Bar start. */
    t: string
    /** Cumulative spot taker delta (USD). */
    spotCvd: number
    /** Cumulative perp taker delta, every venue (USD). */
    perpCvd: number
    /** Cumulative perp taker delta of the spot venues (USD). */
    perpSameVenueCvd: number
  }[]
}

export interface Basis {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Window in hours as applied. */
  hours: number
  /** Bucket of the series. */
  tf: "5m" | "1h"
  /** Window start. */
  from: string
  /** Window end. */
  to: string
  /** Per venue now (readings not older than 30 minutes), largest open interest first. */
  now: {
    /** Trading venue the row comes from. */
    venue: string
    /** Mark price of the perpetual. */
    mark: number
    /** The venue's reference price: Hyperliquid's oracle price, an exchange's index price. */
    index: number
    /** (mark - index) ÷ index, fraction. */
    basis: number
    /** Time of the market reading. */
    updatedAt: string
  }[]
  /** Basis over the window per venue and kind. */
  series: ({
    /** Trading venue the row comes from. */
    venue: string
    /** index: the venue's mark against its reference price (Hyperliquid's oracle price, an exchange's index price where stored; API 1.68.0); spot: last perp trade against last spot trade of the same exchange per bucket. */
    kind: "index" | "spot"
    /** Over the points of the series; null without points. */
    stats: {
      /** Mean basis (fraction). */
      mean: number
      /** Lowest basis. */
      min: number
      /** Highest basis. */
      max: number
      /** Newest basis. */
      last: number
    } | null
    /** Oldest first; a bucket without both prices is missing. */
    points: {
      /** Bucket start. */
      t: string
      /** Perpetual price (mark or last trade). */
      perp: number
      /** Reference price (oracle or last spot trade). */
      ref: number
      /** (perp - ref) ÷ ref, fraction. */
      basis: number
    }[]
  })[]
  /** Always null: no dated futures are collected, so there is no curve by expiry. */
  termStructure: null
  /** Why termStructure is null. */
  termStructureNote: string
}

export interface WhalesVsCrowd {
  /** Coin, or ALL. */
  coin: string
  /** Window in hours as applied. */
  hours: number
  /** 5: every 5-minute snapshot (windows up to 48 hours); 60: hourly. */
  stepMinutes: 5 | 60
  /** Oldest cohort snapshot stored for the coin; null when none. */
  since: string | null
  /** Newest counted reading of the last 30 minutes; null when none counted. */
  now: WhaleCrowdReading | null
  /** One plain sentence of the newest reading. */
  summary: string | null
  /** Share of the window readings in which the two groups lean opposite ways. */
  oppositeShare: number | null
  /** Share of the window readings with a gap of 20 points or more either way. */
  wideGapShare: number | null
  /** Lowest gap of the window. */
  gapMin: number | null
  /** Highest gap of the window. */
  gapMax: number | null
  /** Counted readings, oldest first (a thin snapshot is left out). */
  points: WhaleCrowdReading[]
  /** Window end as asked with to (API 1.98.0); absent when the window ends now. With to, now is the newest counted reading of the 30 minutes before it. */
  to?: string
}

export interface WhaleCrowdReading {
  /** Time of the cohort snapshot. */
  t: string
  /** Long share of the tracked accounts worth $10M or more, in USD (fraction). */
  whaleShare: number
  /** Their long notional (USD). */
  whaleLongUsd: number
  /** Their short notional (USD). */
  whaleShortUsd: number
  /** Accounts of $10M or more with a position in the coin. */
  whaleAccounts: number
  /** Long share of the other tracked accounts with a known account value (below $10M), in accounts (fraction). */
  crowdShare: number
  /** Crowd accounts long. */
  crowdLongAccounts: number
  /** Crowd accounts short. */
  crowdShortAccounts: number
  /** whaleShare - crowdShare (fraction points: 0.2 = whales 20 points more long than the crowd). */
  gap: number
  /** long from 55 % long, short from 55 % short, null in between. */
  whaleLean: "long" | "short" | null
  /** long from 55 % long, short from 55 % short, null in between. */
  crowdLean: "long" | "short" | null
  /** Both lean, opposite ways. */
  opposite: boolean
}

export interface FreshWallets {
  /** Window of the deposits in hours as applied. */
  hours: number
  /** Hours within which the opening must follow the deposit. */
  withinHours: number
  /** Window start. */
  from: string
  /** Window end. */
  to: string
  /** Deposits looked at in the window (every route in routes). */
  deposits: number
  /** Of them, deposits from an address new to our records. */
  freshDeposits: number
  /** Smallest deposit into the bridge we store: deposits below it are not seen ($50,000 by default since API 1.76.0, $5M before) (USD). */
  depositFloorUsd: number
  /** API 1.76.0: since when depositFloorUsd holds (the first stored deposit below the earlier $5M floor); a window starting before it saw deposits from $5M only there. null until such a deposit is stored. */
  depositFloorSince: string | null
  /** The bridge route (Hyperliquid Bridge2 on Arbitrum); every route read is in routes. */
  route: {
    /** Chain of the bridge. */
    chain: string
    /** Bridge contract address. */
    contract: string
    /** Bridge name. */
    name: string
  }
  /** API 1.76.0: the deposit routes read. cctp = USDC sent with CCTP from another chain and credited on Hyperliquid (the credited account is the depositor), listed once it is switched on. */
  routes: ({
    /** Route id. */
    id: "bridge2" | "cctp"
    /** Chain whose contract is read. */
    chain: string
    /** Contract read: the bridge, or the CCTP forwarder on HyperEVM. */
    contract: string
    /** Route name. */
    name: string
    /** Since when the route is read; null = for the whole window. */
    since: string | null
  })[]
  /** API 1.76.0: since when CCTP deposits are read; null = the CCTP route is not read. */
  cctpSince: string | null
  /** Newest deposit at the top. */
  events: ({
    /** Time of the deposit. */
    depositAt: string
    /** Hyperliquid address, lowercase. */
    address: string
    /** Deposit (USD). */
    depositUsd: number
    /** Deposited asset. */
    asset: string
    /** Chain of tx: arbitrum (bridge) or hyperevm (CCTP: the transaction that minted and credited the deposit). */
    chain: string
    /** Transaction of the deposit. */
    tx: string
    /** API 1.76.0: route of the deposit. */
    route: "bridge2" | "cctp"
    /** API 1.76.0: chain the deposit came from (CCTP: where the USDC was burned, e.g. ethereum, arbitrum, solana, base; domain:<n> for a domain we do not name; null = not found). */
    sourceChain: string | null
    /** The earliest opening on Hyperliquid at or after the deposit. */
    firstPosition: {
      /** Time of the opening. */
      at: string
      /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
      coin: string
      /** Position side (long / short); for trades and orders the side named in the description. */
      side: "long" | "short" | null
      /** Notional added (USD). */
      usd: number
      /** Price of the opening. */
      price: number | null
      /** Kind of the position event. */
      kind: "open" | "increase" | "flip"
    }
    /** Minutes from the deposit to the opening. */
    minutes: number
    /** Open notional of the address now (tracked positions) (USD). */
    openUsdNow: number
    /** Wallet page. */
    walletUrl: string
  })[]
}

export interface PositionsDaily {
  /** Trading venue the row comes from. */
  venue: "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Coin, or ALL. */
  coin: string
  /** Days asked (UTC days back from today). */
  days: number
  /** Oldest stored day of the venue (YYYY-MM-DD); null before any snapshot. */
  firstDay: string | null
  /** Newest stored day of the venue. */
  lastDay: string | null
  /** One point per stored day, oldest first. */
  points: ({
    /** UTC day (YYYY-MM-DD). */
    day: string
    /** Time of the snapshot. */
    ts: string
    /** Positions of the coin (or every coin) read within the 24 hours before the snapshot. */
    positions: number
    /** Accounts holding them. */
    accounts: number
    /** Long notional (USD). */
    longUsd: number
    /** Short notional (USD). */
    shortUsd: number
    /** Accounts long. */
    longAccounts: number
    /** Accounts short. */
    shortAccounts: number
    /** longUsd ÷ (longUsd + shortUsd); null without positions. */
    longShare: number | null
    /** Positions of that day stored one by one (from $10,000 notional). */
    storedPositions: number
  })[]
  /** The day of positions (the newest day of the window). */
  positionsDay: string | null
  /** Largest stored positions of positionsDay, largest first. */
  positions: ({
    /** Hyperliquid address (lowercase); with venue "lighter" or "lighter_rh" the account index, "dydx" owner/subaccount number, "gmx" arb:0x… or avax:0x… (a second position of one coin in one wallet: /2). */
    account: string
    /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
    coin: string
    /** Position side (long / short); for trades and orders the side named in the description. */
    side: "long" | "short"
    /** Size in coins. */
    size: number
    /** Notional (USD). */
    positionUsd: number
    /** Entry price (null where the venue gives none). */
    entryPx: number | null
    /** Liquidation price. */
    liqPx: number | null
    /** reported by the venue or computed by us from its margin rules. */
    liqSource: "reported" | "computed" | null
    /** Leverage as the venue gives it: Lighter the leverage set for the market, dYdX open notional ÷ equity of the subaccount, GMX position size ÷ collateral. */
    leverage: number | null
    /** Last read of the position before the snapshot. */
    readAt: string
  })[]
}

export interface PriceSpreadLeg {
  /** Venue id (hyperliquid, lighter, binance, bybit …). */
  venue: string
  /** Perp price on this venue, in its quote currency. */
  price: number
  /** mark price; last = last trade where the venue has no mark price; oracle = the venue settlement price (dYdX, GMX). */
  priceKind: "mark" | "last" | "oracle"
  /** Quote currency of the venue perps. */
  quote: "USDT" | "USDC" | "USD"
  /** Seconds since the price was stored. */
  ageSec: number
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest of the market (USD). openInterestUsd is the figure in the exchange’s own counting. On Hyperliquid (since 21 March 2024), Bybit and Bitget (since 28 July 2026) that is long plus short, so every contract counts twice; the other exchanges count it once, except where openInterestOneSideUsd has no value. On GMX openInterestUsd is already one side; only in GET /dex-markets/{venue} and GET /funding/heatmap it is long plus short on GMX. openInterestOneSideUsd counts every contract once on every exchange: use it to compare exchanges and for sums (no value on KuCoin, whose counting does not match the contracts traded, on Gate, whose counting differs from contract to contract and on Bitget before 28 July 2026). */
  openInterestUsd: number | null
  /** 24h volume of the market (USD). */
  volume24hUsd: number | null
  /** Funding per hour, fraction; null where the venue has none stored. */
  fundingHourly: number | null
  /** Resting bids within 1% below the mid of the newest book snapshot; null = no book stored (USD). */
  bidDepthUsd: number | null
  /** Resting asks within 1% above the mid of the newest book snapshot; null = no book stored (USD). */
  askDepthUsd: number | null
  /** Best bid and offer with size on this venue (the same quote as data.bbo of /orderbook); null where the venue has none or it is not fresh. */
  bbo?: {
    /** Best bid. */
    bidPx: number
    /** Size at the best bid, coins. */
    bidSz: number
    /** Size at the best bid (USD). */
    bidUsd: number
    /** Best ask. */
    askPx: number
    /** Size at the best ask, coins. */
    askSz: number
    /** Size at the best ask (USD). */
    askUsd: number
    /** (ask − bid) ÷ mid in basis points. */
    spreadBps: number
    /** Data source id or name of this item. */
    source: "stream" | "snapshot"
    /** Age of the quote in ms. */
    ageMs: number
  } | null
}

export interface PriceSpreadRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Venue with the highest price. */
  high: PriceSpreadLeg
  /** Venue with the lowest price. */
  low: PriceSpreadLeg
  /** (high − low) ÷ low, fraction. */
  gapPct: number
  /** The gap in basis points: gapPct × 10,000, computed by us at full precision. */
  gapBps: number
  /** Smaller of the bids within 1% on the high venue and the asks within 1% on the low venue; null when one side has no book (USD). */
  sizeUsd: number | null
  /** Funding per hour of the high venue minus the low venue, fraction. */
  fundingDiffHourly: number | null
  /** The same difference annualised, fraction. */
  fundingDiffApr: number | null
  /** Both venues quote in the same currency (false: part of the gap is the USDT / USD difference). */
  sameQuote: boolean
  /** check = gap of settings.checkPct or more, never ranked. */
  status: "ok" | "check"
  /** Newest price time of the compared legs. */
  updatedAt: string
  /** Every compared venue of the coin, highest price first. */
  legs: PriceSpreadLeg[]
}

export interface PriceSpreads {
  /** Ranked rows after the filters, up to limit. */
  rows: PriceSpreadRow[]
  /** Rows matching the filters before the plan limit and limit. */
  total: number
  /** Per venue: how many markets were compared and how fresh its prices are. */
  venues: ({
    /** Trading venue the row comes from. */
    venue: string
    /** Markets with a stored price. */
    markets: number
    /** Markets compared (fresh and above the size floor). */
    fresh: number
    /** Markets with a price older than settings.maxAgeSec. */
    stale: number
    /** Markets below the size floor. */
    thin: number
    /** Markets with a book snapshot. */
    books: number
    /** Quote currency of the venue perps. */
    quote: "USDT" | "USDC" | "USD"
    /** Which price of the venue is compared. */
    priceKind: "mark" | "last" | "oracle"
    /** Newest stored price of the venue. */
    newest: string | null
  })[]
  /** Detector settings in force. */
  settings: {
    /** Older prices are never compared. */
    maxAgeSec: number
    /** Size floor by open interest (USD). */
    minOiUsd: number
    /** Size floor by 24h volume where no open interest is stored (USD). */
    minVolumeUsd: number
    /** Gaps at or above this fraction are flagged check. */
    checkPct: number
  }
  /** The stablecoin board. */
  stablecoins: ({
    /** Stablecoin, e.g. USDT, USDC, USDe. */
    coin: string
    /** Largest |price − 1| over the fresh readings, fraction. */
    maxDev: number | null
    /** Every reading of the stablecoin, one per source and pair. */
    cells: ({
      /** onchain = USD reference feed (updates on a 0.1 to 0.5% move or daily); hyperliquid = spot mid against USDC; binance / bybit = middle of best bid and ask. */
      source: "onchain" | "hyperliquid" | "binance" | "bybit"
      /** Chain or venue name. */
      where: string
      /** What the price is in: USD, USDC or USDT. */
      quote: string
      /** Price in the quote currency of the venue (USD / USDT / USDC). */
      price: number
      /** Best bid (exchange spot only). */
      bid: number | null
      /** Best ask (exchange spot only). */
      ask: number | null
      /** Time of the reading. */
      at: string
      /** Older than the source freshness rule (not in maxDev). */
      stale: boolean
    })[]
  })[]
  /** Gaps of settings.checkPct or more (check=include only). */
  check?: PriceSpreadRow[]
}

export interface PriceSpreadSide {
  /** Venue id. */
  venue: string
  /** Quote currency of the venue perps. */
  quote: "USDT" | "USDC" | "USD"
  /** Which price of the venue is stored: mark; last = last trade where the venue has no mark price; oracle = the venue settlement price (dYdX, GMX). */
  priceKind: "mark" | "last" | "oracle"
  /** The venue is one of the coin compared venues right now (GET /spreads legs). */
  comparedNow: boolean
}

export interface PriceSpreadHistory {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Venue a (priceA). */
  a: PriceSpreadSide
  /** Venue b (priceB), the reference of the gap. */
  b: PriceSpreadSide
  /** Window in hours as applied. */
  hours: number
  /** Window start (inclusive). */
  from: string
  /** Window end (exclusive). */
  to: string
  /** Both venues quote in the same currency (false: part of the gap is the USDT / USD difference). */
  sameQuote: boolean
  /** gapPct over the window; null without a bucket. */
  stats: {
    /** Buckets in the window. */
    buckets: number
    /** gapPct of the newest bucket. */
    last: number
    /** Median gapPct (the upper one for an even count). */
    median: number
    /** Lowest gapPct. */
    min: number
    /** Highest gapPct. */
    max: number
  } | null
  /** Every bucket in which both venues have a stored price, oldest first. */
  points: ({
    /** Bucket start. */
    t: string
    /** (priceA − priceB) ÷ priceB, signed fraction. */
    gapPct: number
    /** Stored price of venue a (its priceKind), exactly as stored. */
    priceA: number
    /** Stored price of venue b (its priceKind), exactly as stored. */
    priceB: number
    /** Minutes the bucket spans (5 for the recent weeks, 60 before). */
    bucketMin: number | null
  })[]
}

export interface InsuranceAsset {
  /** Asset the fund holds, e.g. USDT. */
  asset: string
  /** Balance in the asset (no conversion). */
  balance: number
  /** The exchange's own USD value; null where it reports none (USD). */
  valueUsd: number | null
}

export interface InsuranceFund {
  /** Trading venue the row comes from. */
  venue: "binance" | "bybit" | "gate" | "dydx"
  /** Venue time of the newest balance. */
  at: string
  /** Per asset the sum over the pools of the newest answer, stablecoins first. */
  assets: InsuranceAsset[]
  /** Sum of the exchange's own USD values when it reports one for every asset; else null (USD). */
  totalUsd: number | null
  /** Pools of the newest answer. */
  pools: {
    /** Pool id as the exchange names it. */
    pool: string
    /** The exchange's symbols of the pool (empty for a venue-wide fund). */
    symbols: string[]
    /** Coin names of those symbols. */
    coins: string[]
    /** Balances of the pool per asset. */
    assets: InsuranceAsset[]
    /** Venue time of the pool's newest balance. */
    at: string
  }[]
  /** The venue's total of one asset over the window (asset=, default its largest stablecoin). */
  history: {
    /** Asset of the series. */
    asset: string | null
    /** Oldest first; stored when the balance changed and at least daily; the first point is the balance at the window start. */
    points: ({
      /** Time of the balance. */
      t: string
      /** Balance in the asset. */
      balance: number
      /** The exchange's own USD value; null where it reports none (USD). */
      valueUsd: number | null
    })[]
  }
}

export interface AdlEvent {
  /** Row id of our store (the keyset position of the pages). */
  id: number
  /** Venue that flagged the fill as auto-deleveraging. */
  venue: "lighter" | "dydx"
  /** The venue's fill or trade id. */
  sourceId: string
  /** The venue's fill time. */
  ts: string
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** The venue's market id or ticker. */
  market: string | null
  /** Side of the position the ADL closed, where the venue says it (dYdX); null on Lighter. */
  side: "long" | "short" | null
  /** Fill price, exactly as the venue sent it. */
  price: number | null
  /** Fill size in units of the coin. */
  size: number | null
  /** size × price (USD). */
  usd: number | null
  /** Lighter: the maker side of the trade was the ask; null elsewhere. */
  makerIsAsk: boolean | null
  /** Lighter: account index of the bid side; null elsewhere. */
  bidAccount: string | null
  /** Lighter: account index of the ask side; null elsewhere. */
  askAccount: string | null
  /** Lighter: the taker's position size before the trade; null elsewhere. */
  takerSizeBefore: number | null
}

export interface AdlRiskState {
  /** Trading venue the row comes from. */
  venue: "binance" | "bybit"
  /** The venue's symbol of the market. */
  symbol: string
  /** Our coin name; null for a symbol without a mapping. */
  coin: string | null
  /** The venue's time of this state; it holds until the next change. */
  since: string
  /** Binance: the venue's ADL risk rating as sent (LOW, MEDIUM, HIGH); null on Bybit. */
  rating: string | null
  /** Bybit: insurance pool balance in quote; null on Binance. */
  poolBalance: number | null
  /** Bybit: the market's PnL drawdown ratio over the last 8 hours. */
  pnlRatio: number | null
  /** Bybit: the drawdown ratio at which the venue triggers ADL. */
  triggerRatio: number | null
  /** Bybit: the pool balance above which the drawdown trigger applies. */
  balanceThreshold: number | null
  /** Bybit: the drawdown ratio at which a running ADL stops. */
  stopRatio: number | null
  /** Bybit: the coin of the insurance pool, e.g. USDT. */
  quote: string | null
}

export interface AdlRisk {
  /** The newest state of every market, riskiest first (Binance by rating, Bybit by pnlRatio − triggerRatio). */
  markets: AdlRiskState[]
  /** With venue and symbol: the stored changes of that market in [from, to), oldest first; else null. */
  history: AdlRiskState[] | null
}

export interface DexMarketRow {
  /** Coin name as on Hyperliquid (BTC, kPEPE, HIP-3 names like xyz:TSLA). */
  coin: string
  /** Start of the 5-minute bucket. */
  t: string
  /** Oracle price (the venue's liquidation reference), not a trade price. */
  mark: number | null
  /** API 1.102.0: open interest with every contract counted once, the same on every exchange: the field for comparisons and sums; null where it is not known how the exchange counts (USD). */
  openInterestOneSideUsd: number | null
  /** Open interest as the venue counts it (dYdX one side, GMX long plus short) (USD). */
  openInterestUsd: number | null
  /** Funding of the long side per hour, fraction (positive = longs pay). */
  fundingHourly: number | null
  /** Funding of the long side per hour, fraction. */
  fundingLongHourly: number | null
  /** Funding of the short side per hour, fraction (dYdX: the same rate as the long side). */
  fundingShortHourly: number | null
  /** GMX borrowing rate of the long side per hour, fraction; null on dYdX. */
  borrowLongHourly: number | null
  /** GMX borrowing rate of the short side per hour, fraction; null on dYdX. */
  borrowShortHourly: number | null
  /** dYdX: the last settled hourly rate; null on GMX. */
  fundingSettledHourly: number | null
  /** Long notional (USD). */
  longUsd: number | null
  /** Short notional (USD). */
  shortUsd: number | null
  /** Accounts long. */
  longAccounts: number | null
  /** Accounts short. */
  shortAccounts: number | null
  /** longUsd ÷ (longUsd + shortUsd); null without both sides. */
  longShare: number | null
  /** Traded notional of the last 24 hours as the venue reports it (USD). */
  volume24hUsd: number | null
  /** API 1.72.0: on hourly rows while the venues' own hourly history is loaded, the hour's traded volume from the venue's hourly candles (dYdX usdVolume; GMX Arbitrum pools: the position size their fills changed); null for an hour without one (USD). */
  volumeHourUsd?: number | null
}

export interface DexMarkets {
  /** Trading venue the row comes from. */
  venue: "dydx" | "gmx"
  /** The market asked for; null for the newest bucket of every market. */
  coin: string | null
  /** Window in hours as applied; null without coin. */
  hours: number | null
  /** 5: 5-minute buckets; 60: the last bucket of each hour (windows over 7 days). */
  stepMinutes: 5 | 60
  /** Without coin: one row per market (newest bucket, not older than 15 minutes); with coin: oldest first. */
  rows: DexMarketRow[]
}

export interface MarketsResponse {
  data: Market[]
  meta: Meta
}

export interface MarketHistoryResponse {
  data: MarketHistory
  meta: Meta
}

export interface MarketStressResponse {
  data: Stress
  meta: Meta
}

export interface MarketConcentrationResponse {
  data: Concentration
  meta: Meta
}

export interface FundingResponse {
  data: FundingRow[]
  meta: Meta
}

export interface FundingHeatmapResponse {
  data: FundingHeatmap
  meta: Meta
}

export interface OpenInterestResponse {
  data: OpenInterestByVenue
  meta: Meta
}

export interface LiquidationsResponse {
  data: Liquidation[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface LiqMapResponse {
  data: LiqMap
  meta: Meta
}

export interface TopPositionsResponse {
  data: Position[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface WhaleFeedResponse {
  data: PositionEvent[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface WalletResponse {
  /** WalletDetail for Hyperliquid (default), VenueWalletDetail with venue lighter, lighter_rh, dydx or gmx. */
  data: WalletDetail | VenueWalletDetail
  meta: Meta
}

export interface WalletHistoryResponse {
  data: WalletHistory
  meta: Meta
}

export interface WalletActivityResponse {
  data: WalletActivity
  meta: Meta
}

export interface RadarEventsResponse {
  data: RadarEvent[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface StatsResponse {
  data: Stats
  meta: Meta
}

export interface CoinsResponse {
  data: Coin[]
  meta: Meta
}

export interface HeatmapResponse {
  data: Heatmap
  meta: Meta
}

export interface HeatmapOpenInterestResponse {
  data: HeatmapOpenInterest
  meta: Meta
}

export interface HeatmapWalletsResponse {
  data: HeatmapWallets
  meta: Meta
}

export interface ScoreboardResponse {
  data: Scoreboard
  meta: Meta
}

export interface ClusterObservationsResponse {
  data: ClusterObservation[]
  meta: Meta
}

export interface LiquidationSummaryResponse {
  data: LiquidationSummary
  meta: Meta
}

export interface LiquidationsByPriceResponse {
  data: LiquidationsByPrice
  meta: Meta
}

export interface LongShortResponse {
  data: LongShortRow[]
  meta: Meta
}

export interface LongShortHistoryResponse {
  data: LongShortRow[]
  meta: Meta
}

export interface WhalesResponse {
  data: WhaleRow[]
  meta: Meta
}

export interface CandlesResponse {
  data: Candles
  meta: Meta
}

export interface SpotPairsResponse {
  data: SpotPair[]
  meta: Meta
}

export interface WhaleStopsResponse {
  data: WhaleStops
  meta: Meta
}

export interface TradersResponse {
  data: Traders
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface WhaleStopsHistoryResponse {
  data: StopMapSnapshot[]
  meta: Meta
}

export interface WhaleOrdersHistoryResponse {
  data: WhaleOrdersHistory
  meta: Meta
}

export interface TraderHistoryResponse {
  data: TraderHistory
  meta: Meta
}

export interface ContextWindowsResponse {
  data: ContextWindow[]
  meta: Meta
}

export interface SpotPairHistoryResponse {
  data: SpotPairHistory
  meta: Meta
}

export interface CohortsResponse {
  data: Cohorts
  meta: Meta
}

export interface SmartMoneyResponse {
  data: SmartMoney
  meta: Meta
}

export interface OrderbookResponse {
  data: Orderbook
  meta: Meta
}

export interface FlowResponse {
  data: Flow
  meta: Meta
}

export interface TapeResponse {
  data: TapePrint[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface TradesResponse {
  data: TickTrade[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface TradeCandlesResponse {
  data: TickCandles
  meta: Meta
}

export interface OrderbookDepthResponse {
  data: OrderbookDepth
  meta: Meta
}

export interface ScreenerResponse {
  data: ScreenerRow[]
  meta: Meta
}

export interface LiquidationPressureResponse {
  data: LiquidationPressureRow[]
  meta: Meta
}

export interface PredictedFundingResponse {
  data: PredictedFundingRow[]
  meta: Meta
}

export interface PredictedFundingHistoryResponse {
  data: PredictedFundingSlot[]
  meta: Meta
}

export interface FundingIntervalChangesResponse {
  data: FundingIntervalChange[]
  meta: Meta
}

export interface FundingSpreadsResponse {
  data: FundingSpreadRow[]
  meta: Meta
}

export interface SentimentResponse {
  data: Sentiment
  meta: Meta
}

export interface SecurityIncidentsResponse {
  data: SecurityItem[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface SecurityWalletsResponse {
  data: ListedWallet[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface SecurityWalletResponse {
  data: ListedWalletDetail
  meta: Meta
}

export interface ReportsResponse {
  data: Report[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface ReportResponse {
  data: ReportDetail
  meta: Meta
}

export interface MovementsResponse {
  data: Movement[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface ExchangeFlowsResponse {
  data: ExchangeFlows
  meta: Meta
}

export interface MeResponse {
  data: Me
  meta: Meta
}

export interface VaultsResponse {
  data: Vaults
  meta: Meta
}

export interface HyperliquidProtocolResponse {
  data: HyperliquidProtocol
  meta: Meta
}

export interface CorrelationResponse {
  data: Correlation
  meta: Meta
}

export interface PricesResponse {
  data: LivePrice[]
  meta: Meta
}

export interface SpotPerpResponse {
  data: SpotPerp
  meta: Meta
}

export interface BasisResponse {
  data: Basis
  meta: Meta
}

export interface WhalesVsCrowdResponse {
  data: WhalesVsCrowd
  meta: Meta
}

export interface FreshWalletsResponse {
  data: FreshWallets
  meta: Meta
}

export interface PositionsDailyResponse {
  data: PositionsDaily
  meta: Meta
}

export interface InsuranceFundResponse {
  data: InsuranceFund | null
  meta: Meta
}

export interface DexMarketsResponse {
  data: DexMarkets
  meta: Meta
}

export interface SpreadsResponse {
  data: PriceSpreads
  meta: Meta
}

export interface SpreadHistoryResponse {
  data: PriceSpreadHistory
  meta: Meta
}

export interface AdlResponse {
  data: AdlEvent[]
  /** meta.nextCursor is always present on this endpoint (null on the last page). */
  meta: Meta
}

export interface AdlRiskResponse {
  data: AdlRisk
  meta: Meta
}

export interface StatusResponse {
  data: ApiStatus
  meta: {
    updatedAt: string | null
    source: string
  }
}

/** Query parameters of getMarkets (GET /markets). */
export interface MarketsParams {
  /** hyperliquid | lighter | binance | bybit | gate | htx | kucoin | aster | bitget; default hyperliquid. Lighter (a DEX like Hyperliquid) is never withheld. Binance / Bybit: 403 source_restricted only while that exchange is withheld (meta.restricted). On HTX mark is the last traded price (HTX publishes no mark price for every market in one request), and premium compares it with the index. Open interest and volume of Binance, Bybit, Gate, HTX, KuCoin, Bitget and Aster cover their USDT perpetuals; contracts quoted or margined in another currency are not included. */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget"
  /** Only this coin, or up to 50 coins separated by commas (BTC,ETH,SOL). Optional; default every market we track on the venue. */
  coin?: string
  /** Number of rows (largest open interest first), 1 to 5000. Optional; default every row. */
  limit?: number
  /** Hyperliquid only (API 1.44.0): core = the main-dex markets; hip3 = every builder-deployed (HIP-3) market (names like xyz:TSLA); or HIP-3 markets of one asset type: stock | equity (company equity whose listing status is not asserted) | etf | index | commodity | currency | rates | crypto-index | other. The type is the market’s category on the exchange where we can name it, else our list of well-known tickers; a market we cannot classify is other, never a guessed type (the same classes as the Stock perps page). Optional; default every market. */
  type?: "core" | "hip3" | "stock" | "equity" | "etf" | "index" | "commodity" | "currency" | "rates" | "crypto-index" | "other"
  /** Hyperliquid only (API 1.44.0): HIP-3 markets of one deployer, as written before the colon of the market name (xyz for xyz:TSLA; case-insensitive). Combines with type (not with type=core). A deployer without markets answers an empty list. Optional. */
  deployer?: string
  /** Comma-separated fields of every item to return, e.g. coin,mark,fundingApr,openInterestUsd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getMarketHistory (GET /markets/{coin}/history). */
export interface MarketHistoryParams {
  /** hyperliquid (default) | lighter | binance | bybit | gate | htx | kucoin | aster | bitget. A switched-off venue answers 400. Binance / Bybit: 403 source_restricted only while that exchange is withheld (meta.restricted). */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget"
  /** 5m, 1h (default) or 1d (API 1.92.0), UTC aligned. 5m reaches back up to 90 days (5-minute buckets are kept that long, then hourly) and follows the 5m heatmap columns, open on every plan and keyless; the window is the plan history, for 1d meta.access.dailyHistoryFrom where the plan has it. */
  tf?: "5m" | "1h" | "1d"
  /**
   * Deprecated (API 1.56.0): the earlier name of `tf`, accepted with the same meaning until v2; use tf. Send one of the two.
   * @deprecated use `tf` (the same parameter; this name works until v2).
   */
  interval?: "5m" | "1h" | "1d"
  /** Start (ISO 8601, optional; default: `limit` buckets before `to`). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** End, exclusive (ISO 8601, optional; default now). */
  to?: string | number | Date
  /** Number of buckets, default 500, clamped to 1–5000; tf=1d default 90, clamped to 1–366. */
  limit?: number
  /** Older buckets: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400. */
  cursor?: string
  /** Comma-separated fields of every data.points item to return, e.g. t,fundingHourly,openInterestUsd,longShortRatio (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getFunding (GET /funding). */
export interface FundingParams {
  /** Only this coin (optional). */
  coin?: string
  /** Number of items, default 500, clamped to 1–500. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. coin,aprSpread,maxAbsApr (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getFundingHeatmap (GET /funding/heatmap). */
export interface FundingHeatmapParams {
  /** hyperliquid (default) | lighter | binance | bybit | gate | htx | kucoin | aster | bitget | dydx | gmx. A switched-off venue answers 400. An exchange answers 403 source_restricted only while it is withheld (meta.restricted). */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "bitget" | "aster" | "dydx" | "gmx"
  /** Window in UTC days up to today, default 30, clamped to 1 to 3650 and to the plan history (meta.warnings says so). Up to 365 one column per day, above it one per week. */
  days?: number
  /** Only the row of this coin (optional): any market of the venue, read from the page that holds it; a name the venue does not list answers no row (meta.warnings code coverage). No pages then. */
  coin?: string
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of getOpenInterest (GET /open-interest/{coin}). */
export interface OpenInterestParams {
  /** 1h (default) or 1d, UTC aligned. Daily buckets (tf=1d, API 1.92.0) reach back to meta.access.dailyHistoryFrom where the plan includes daily history beyond its plan history (everything stored, back to the first stored day of the series); without that field the window is the plan history (meta.access.historyFrom). */
  tf?: "1h" | "1d"
  /** Start (ISO 8601 or a plain date, optional; default: `limit` buckets before `to`). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** End, exclusive (ISO 8601 or a plain date, optional; default now). */
  to?: string | number | Date
  /** Buckets per page: tf=1h default 168 (a week), 1 to 1000; tf=1d default 90, 1 to 366. A larger value is clamped (meta.warnings). */
  limit?: number
  /** Older buckets: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400. */
  cursor?: string
}

/** Query parameters of listCoins (GET /coins). */
export interface CoinsParams {
  /** Only this coin, or up to 50 coins separated by commas (BTC,ETH,SOL). Optional; default every coin. */
  coin?: string
  /** Number of rows (largest open interest first), 1 to 5000. Optional; default every row. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. coin,mark,openInterestUsd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getLongShort (GET /long-short). */
export interface LongShortParams {
  /** Only this coin (optional; required with a time window). */
  coin?: string
  /**
   * Deprecated (API 1.56.0): use GET /long-short/{coin}/history. History of one coin: start (ISO 8601 or a plain date; needs coin). With from, to or interval the answer is the stored history of that coin, oldest first, one row per bucket with its start in t, instead of the board of now. Clamped to the plan history (meta.warnings says so).
   * @deprecated still accepted until v2; see the description.
   */
  from?: string | number | Date
  /**
   * Deprecated (API 1.56.0): use GET /long-short/{coin}/history. History of one coin: end, exclusive (ISO 8601, optional; default now).
   * @deprecated still accepted until v2; see the description.
   */
  to?: string | number | Date
  /**
   * Deprecated (API 1.56.0): use GET /long-short/{coin}/history with tf. History of one coin: bucket size 5m, 1h (default) or 1d, UTC aligned; each bucket holds its newest stored values.
   * @deprecated still accepted until v2; see the description.
   */
  interval?: "5m" | "1h" | "1d"
  /**
   * Deprecated (API 1.56.0): use GET /long-short/{coin}/history with tf. The same parameter as interval. Send one of the two.
   * @deprecated use `interval` (the same parameter; this name works until v2).
   */
  tf?: "5m" | "1h" | "1d"
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /**
   * Deprecated (API 1.56.0): use GET /long-short/{coin}/history. History of one coin: older buckets, the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400.
   * @deprecated still accepted until v2; see the description.
   */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. coin,hl (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getLongShortHistory (GET /long-short/{coin}/history). */
export interface LongShortHistoryParams {
  /** 5m, 1h (default) or 1d, UTC aligned. 5m follows the 5m heatmap columns, open on every plan and keyless; the window is the plan history. */
  tf?: "5m" | "1h" | "1d"
  /**
   * Deprecated (API 1.56.0): the earlier name of `tf`, accepted with the same meaning until v2; use tf. Send one of the two.
   * @deprecated use `tf` (the same parameter; this name works until v2).
   */
  interval?: "5m" | "1h" | "1d"
  /** Start (ISO 8601 or a plain date, optional; default: `limit` buckets before `to`). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** End, exclusive (ISO 8601 or a plain date, optional; default now). */
  to?: string | number | Date
  /** Number of items, default 500, clamped to 1–500. */
  limit?: number
  /** Older buckets: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. t,hl,binance (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listLiquidations (GET /liquidations). */
export interface LiquidationsParams {
  /** Coin name as on Hyperliquid (BTC, ETH, kPEPE, HIP-3 names like xyz:TSLA); case-insensitive. */
  coin?: string
  /** hyperliquid | lighter | binance | bybit | gate | htx | aster (optional). */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "aster"
  /** long | short = side of the liquidated position (optional). */
  side?: "long" | "short"
  /** hip3 = only Hyperliquid's HIP-3 markets (builder-deployed perps such as xyz:TSLA or io:GOLD: stocks, indices, commodities and more; optional; the same word as on /markets). */
  type?: "hip3"
  /**
   * Deprecated (API 1.56.0): the earlier name of `type`, accepted with the same meaning until v2; use type. Send one of the two.
   * @deprecated use `type` (the same parameter; this name works until v2).
   */
  market?: "hip3"
  /** Minimum notional in USD, default 0. */
  minUsd?: number
  /** Look-back window in minutes counted back from now, instead of from (send one of the two); default 60, clamped to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). */
  sinceMinutes?: number
  /** Window start (ISO 8601, inclusive), instead of sinceMinutes; without both the window is the last 60 minutes. Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** Window end (ISO 8601, exclusive; default now): liquidations before it. */
  to?: string | number | Date
  /** Forward polling: only liquidations with an id above this one, oldest first (pass meta.nextAfter of the previous poll; without from / sinceMinutes the window is the plan history). Cannot be combined with cursor. Events that were more than 120 days old when they were imported can be missing with after: read them with cursor. */
  after?: number
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** exclude (default) | include (API 1.72.0). Prints that fail our plausibility check (a price outside the venue’s own price range of that moment, or a size larger than the volume traded) are stored as the venue sent them but left out by default. include lists them too, and every row then carries suspect: null for a plausible row, else the reason code (price_band, range, qty_volume). Totals (GET /liquidations/summary, /liquidations/by-price), the live stream and webhooks never count or send them. */
  suspect?: "exclude" | "include"
  /** Comma-separated fields of every item to return, e.g. ts,coin,side,price,usd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getLiquidationSummary (GET /liquidations/summary). */
export interface LiquidationSummaryParams {
  /** Coin name as on Hyperliquid (BTC, ETH, kPEPE, HIP-3 names like xyz:TSLA); case-insensitive. */
  coin?: string
  /** Look-back window in hours, default 24, clamped to 1–26280 (1095 days; single events 120 days, older hours are hourly sums, see hourlySumsBefore; the single events kept after that, every Hyperliquid liquidation and exchange liquidations of $10,000 or more, count for largest) and to the plan history (free key 90 days, keyless 24 h). */
  hours?: number
  /** hip3 = only Hyperliquid's HIP-3 markets (builder-deployed perps such as xyz:TSLA or io:GOLD: stocks, indices, commodities and more; optional; the same word as on /markets). Totals, byVenue, byCoin and the series then count these markets only; coveredSince is Hyperliquid's. */
  type?: "hip3"
  /**
   * Deprecated (API 1.56.0): the earlier name of `type`, accepted with the same meaning until v2; use type. Send one of the two.
   * @deprecated use `type` (the same parameter; this name works until v2).
   */
  market?: "hip3"
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to now, rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
}

/** Query parameters of getLiquidationsByPrice (GET /liquidations/by-price). */
export interface LiquidationsByPriceParams {
  /** Coin name as on Hyperliquid or an exchange form (BTC, ETH, kPEPE, xyz:TSLA, BTCUSDT); case-insensitive. Required. 404 for an unknown coin; a known coin without stored prints answers empty rows. */
  coin?: string
  /** Window in hours, default 24, clamped to 1–26280 (1095 days) and to the plan history (keyless 24 h, free key 90 days, Pro 365 days, Desk / Business 1095 days). Also as 24h, 7d, 30d, 90d or 365d. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to now, rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** all (default) | hyperliquid | lighter | binance | bybit | gate | htx | aster: only the prints of this venue. A switched-off venue answers 400, a withheld one 403 source_restricted. */
  venue?: "all" | "hyperliquid" | "lighter" | "binance" | "bybit" | "gate" | "htx" | "aster"
  /** auto (default: a round step for about 40 rows) or a price step in USD, e.g. 250 or 0.5, used as a whole multiple of the base step of the coin (about 0.1 % of the price) with at most 500 rows; data.step is the step used. */
  step?: string | number
}

/** Query parameters of getLiqMap (GET /liqmap/{coin}). */
export interface LiqmapParams {
  /** Only positions in these leverage bands, comma-separated; the plan sets the bands, the same on every coin: every key one of 1-5, 5-10, 10-25, 25+, 1-2, 2-3, 3-5, 10-20, 20-25, 25-50; Pro keys also 50+; Desk and Business keys several bands at once (send 25+ as 25%2B or as 25, 50+ as 50%2B or as 50). A fine band below Pro or several bands below Desk answer 403 plan_required; absent = every position. */
  leverage?: string
}

/** Query parameters of getLiquidationPressure (GET /liquidation-pressure). */
export interface LiquidationPressureParams {
  /** Only this coin (optional). */
  coin?: string
  /** 1 | 2 | 5 (default) | 10: the band (in % of the mark) that sorts and filters the rows. Every row carries all four bands. */
  band?: "1" | "2" | "5" | "10"
  /** total (default: longUsd + shortUsd of the band, largest first) | long (most long-heavy first: imbalance, then USD) | short (most short-heavy first). */
  sort?: "long" | "short" | "total"
  /** Minimum longUsd + shortUsd within the band, default 0. */
  minUsd?: number
  /** Number of items, default 100, clamped to 1–500. */
  limit?: number
}

/** Query parameters of getCandles (GET /candles/{coin}). */
export interface CandlesParams {
  /** Candle timeframe: 5m, 15m, 1h (default), 4h or 1d (UTC-aligned). 5m and 15m reach back to 25 May 2025 where the Hyperliquid fill record has trade candles; without them up to 90 days (our 5-minute samples are kept that long, then hourly; 5-minute trade candles 35 days, so 5m / 15m buckets between 35 and 90 days old carry no volume there), older 5m / 15m buckets are gaps there. 5m follows the 5m heatmap columns, open on every plan and keyless; the window is the plan history. Daily buckets (tf=1d, API 1.92.0) reach back to meta.access.dailyHistoryFrom where the plan includes daily history beyond its plan history (everything stored, back to the first stored day of the series); without that field the window is the plan history (meta.access.historyFrom). */
  tf?: "5m" | "15m" | "1h" | "4h" | "1d"
  /** Start (ISO 8601, optional; default: `limit` candles before `to`). */
  from?: string | number | Date
  /** End, exclusive (ISO 8601, optional; default now). */
  to?: string | number | Date
  /** Number of items, default 500, clamped to 1–5000. */
  limit?: number
  /** oracle = Hyperliquid oracle price candles of the perp market instead of the default series (optional; API 1.33.0). Every candle has price oracle and null volume fields; data.oracle says who sets the oracle (hyperliquid on the main dex, deployer on HIP-3 markets). complete is true only when every 5-minute sample of the closed bucket is stored. Not combinable with market=spot. */
  price?: "oracle"
  /** perp (default) or spot = trade candles of a Hyperliquid spot pair quoted in USDC (optional; API 1.33.0, every Hyperliquid USDC spot pair since 1.34.0). The path value is a perp coin, matched by base token name (the coin, or the coin with a leading U: UBTC for BTC), a spot token name (PURR) or a pair key (@142); a token with several USDC pairs gets its canonical pair, else the one with the most 24h volume. data.spot names the pair; GET /candles/spot-pairs lists every pair. Every candle has price spot and volumeVenue hyperliquid; a bucket without a spot trade is missing. The most traded pairs (at least $100k of 24h volume, up to 30; live true in GET /candles/spot-pairs) are current: the hours the fill record does not have yet come from live trades (provisional true, updated every 30 seconds). The other pairs are hourly and end where the archive ends (about 1 to 2 hours ago). A value without a Hyperliquid USDC spot pair answers 404 not_found. */
  market?: "perp" | "spot"
  /** venues = every candle also carries volumeByVenue: the parts of volumeAllUsd per venue (venue, usd, provisional), an empty list where no venue covers the bucket (optional; API 1.70.0). Without it the candles carry the sum only. */
  volume?: "venues"
  /** Comma-separated fields of every data.candles item to return, e.g. t,open,high,low,close (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listSpotPairs (GET /candles/spot-pairs). */
export interface SpotPairsParams {
  /** Number of rows (largest 24h volume first), 1 to 5000. Optional; default every pair. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. key,pair,volume24hUsd,live (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getSpotPairHistory (GET /spot-pairs/{pair}/history). */
export interface SpotPairHistoryParams {
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
  /** Number of items, default 288, clamped to 1–5000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of getHeatmap (GET /heatmap/{coin}). */
export interface HeatmapParams {
  /** Column interval: 1m, 5m, 15m, 1h, 4h, 12h or 1d (UTC aligned: 4h at 00/04/…, 12h at 00/12, 1d at 00:00). An interval outside the plan answers 403 plan_required. 1m only for coins in the 1-minute layer of the venue (every stored column stays readable: the newest 30 days from the live tables, older ones from the data archive); a window without a stored 1m column answers 200 without columns, and meta.warnings (code coverage) says from when 1m columns of the coin are stored. Recommended: always pass tf (tf=15m gives the same columns as the default). Without tf the API behaves as before 1.12.0 (15-minute columns, coarsened automatically for long windows) and to is not available. tf=1d on Hyperliquid: the daily history starts on 2025-12-15; a window that starts before it has no columns there, and meta.warnings says so. */
  tf?: "1m" | "5m" | "15m" | "1h" | "4h" | "12h" | "1d"
  /** Window in hours (with tf). Default = the interval's default range (1m 6, 5m 24, 15m 24, 1h 336, 4h 720, 12h 4320, 1d 8760), clamped to the plan's heatmap history (free key up to 90 days, keyless the last 24 hours, Pro up to 1 year, Desk / Business everything stored). More than the heatmap history is clamped to it and named in meta.warnings (code clamped, with the reason). More than the interval's column cap (1m 12 h, 5m 72 h, 15m 168 h, 1h 720 h, 4h 2160 h, 12h 8760 h, 1d 26280 h) answers 400 invalid_param, never coarsened silently; on 1d, the coarsest interval, it is clamped to 26280 h and named in meta.warnings, older columns page back with to. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** End of the window (ISO 8601, default now; needs tf, without tf 400): page back in time, e.g. 1m columns three days ago. Clamped to now and to the plan's heatmap history (meta.warnings says so). */
  to?: string | number | Date
  /**
   * Deprecated (API 1.56.0): the earlier name of `to`, accepted with the same meaning until v2; use to. Send one of the two.
   * @deprecated use `to` (the same parameter; this name works until v2).
   */
  end?: string | number | Date
  /** all (default, the answer as before: cells, longCells and shortCells) | sides (longCells and shortCells; cells comes as an empty list) | total (cells; longCells and shortCells come as empty lists). cells is the sum of the two sides, so sides keeps every value and sends the grid once (about half the size); total is for a chart without the long / short split. maxUsd, clusters and every other field are the same in all three. In v2 the default becomes sides. */
  cells?: "all" | "sides" | "total"
  /** all (default) | live: only the columns of the live collection (data.dataSource live); columns filled from the daily snapshot become gaps (zero cells, hasSnapshot false, mark null), like a window without a snapshot. Times and price rows stay the same. */
  columns?: "all" | "live"
  /** near (default: the rows as before, within ±50% of the column prices for the 5-minute layer) | all (API 1.74.0): every stored level of the tracked positions, longs down to 0 and shorts without an upper cap, on the same 0.5% buckets; the rows run from the lowest to the highest stored level in equal rows (at most 480; each stored bucket is added whole to the row that holds its centre, never split) and data.far names the USD beyond ±50% of the price in the newest snapshot (longUsd, shortUsd, at, beyondPct, all). Needs tf 5m or coarser (1m and the deprecated stepMinutes answer 400). tf=1d: every daily column carries every level of its daily snapshot (one snapshot of every open Hyperliquid position shortly after 00:00 UTC) for each day of the daily history, and so do the daily_fill columns (dataSource) of the intraday intervals; data.far then comes from the newest daily column when no live column of the window records levels beyond. Live columns stored before every level was recorded (until 5 December 2026) keep their own rows within ±50% of their price and take the levels beyond it from the daily snapshot at or before them, never a later one and at most 24 hours older (whole buckets beyond the edge only, so nothing counts twice; data.far.dayUntil names the newest such column); a column without such a daily snapshot keeps its ±50% (meta.warnings code coverage when the window holds no level beyond). The API returns every stored level, as All levels on the website chart; its default view draws levels from 0 up to the levels holding 99.5% of the shorts of each column, at least twice its price. */
  levels?: "near" | "all"
  /** Add data.clusters: the N (1–20) price buckets with the most USD above and below the mark of the newest column with a snapshot (price, usd, longUsd, shortUsd, signed distance): the alert-bot view without reading cells. */
  clusters?: number
  /** hyperliquid (default: the tracked Hyperliquid positions, the answer as before) | lighter | lighter_rh (tracked Lighter / Lighter RH accounts with the liquidation price Lighter reports) | dydx | gmx (every open dYdX v4 / GMX v2 position read from the chain, with the liquidation price we compute from the chain state) | all (every enabled DEX venue: the real per-venue layers added per column; data.venueColumns says which venue contributed a snapshot to which column, a venue without one adds nothing). Never an estimate for positions that cannot be read per wallet. A coin without a market on the venue answers 404; a switched-off venue 400. */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx" | "all"
  /**
   * Deprecated (API 1.12.0), use tf. Without tf: column width in minutes, default 15, clamped to 5–1440, coarsened automatically for long windows (at most 720 columns). Below 15 follows the 5m columns, open on every plan and keyless (403 plan_required where a plan lacks them, since 1.23.0). Together with tf: 400.
   * @deprecated still accepted until v2; see the description.
   */
  stepMinutes?: number
  /**
   * Deprecated (API 1.56.0): leave it out; real, the default, is the one layer (tracked positions of the venue), accepted until v2. est / both were removed on 2026-10-23 (API 1.9.0) together with the estimated CEX layer (real data only); they answer 400 invalid_param.
   * @deprecated still accepted until v2; see the description.
   */
  layer?: "real"
}

/** Query parameters of getHeatmapOpenInterest (GET /heatmap/{coin}/open-interest). */
export interface HeatmapOpenInterestParams {
  /** Window in hours, default 24, clamped to 1 to 720 (30 days of 5-minute open interest) and to the plan's heatmap history (free key up to 90 days, keyless the last 24 hours, Pro up to 1 year, Desk / Business everything stored; meta.warnings says so). */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** End of the window (ISO 8601, default now), rounded up to the end of its 5-minute step (data.from / data.to say which steps were read). Clamped to now and to the readable history. */
  to?: string | number | Date
  /**
   * Deprecated (API 1.56.0): the earlier name of `to`, accepted with the same meaning until v2; use to. Send one of the two.
   * @deprecated use `to` (the same parameter; this name works until v2).
   */
  end?: string | number | Date
  /** all (default: every enabled exchange, summed per band) | binance | bybit | hyperliquid | lighter | gate | htx | kucoin | bitget | aster (one venue; 403 source_restricted while it is withheld, 400 when switched off). hyperliquid, lighter, gate, htx, kucoin, bitget, aster since API 1.89.0, read on their own only. */
  venue?: "all" | "binance" | "bybit" | "hyperliquid" | "lighter" | "gate" | "htx" | "kucoin" | "bitget" | "aster"
  /** Band width in percent of the price, default 0.5 (a round step near it, like the heatmap rows), 0.1 to 5. */
  bandPct?: number
}

/** Query parameters of getHeatmapWallets (GET /heatmap/{coin}/wallets). */
export interface HeatmapWalletsParams {
  /** Lower edge of the band (USD, inclusive). Needs hi; the band is at most 20 % of the price wide. */
  lo?: number
  /** Upper edge of the band (USD, exclusive). Needs lo. */
  hi?: number
  /** Instead of lo / hi: the heatmap row (0.5 % bucket of the liquidation map) holding this price. */
  price?: number
  /** Instead of a band: the N (1 to 10) largest levels above and below the mark of the current liquidation map, each with its wallets. Default 3 when neither lo / hi nor price is given. */
  clusters?: number
  /** long | short (optional). */
  side?: "long" | "short"
  /** Minimum position notional in USD, default 0. */
  minUsd?: number
  /** Number of items, default 20, clamped to 1–100. */
  limit?: number
}

/** Query parameters of getMarketStress (GET /markets/{coin}/stress). */
export interface MarketStressParams {
  /** A custom move in percent, e.g. -7.5 (a 7.5 % fall) or 3 (a 3 % rise), read on a 0.5 % grid up to ±20 % (meta.warnings clamped says when it was rounded); the answer adds data.custom with the cumulative figures and the largest positions of that move. Pro, Desk or Business; other keys get 403 plan_required. */
  move?: number
  /** Largest positions listed per band, default 5, clamped to 1–20. Pro, Desk or Business (other keys get one per band; sending limit answers 403 plan_required). */
  limit?: number
}

/** Query parameters of getMarketConcentration (GET /markets/{coin}/concentration). */
export type MarketConcentrationParams = Record<string, never>

/** Query parameters of getVaults (GET /vaults). */
export interface VaultsParams {
  /** tvl (default), apr, pnl_month, pnl_week, pnl_all, followers or age. */
  sort?: "tvl" | "apr" | "pnl_month" | "pnl_week" | "pnl_all" | "followers" | "age"
  /** Only vaults with at least this TVL in USD (default 10,000; Pro, Desk and Business). */
  minTvl?: number
  /** Include closed vaults (Pro, Desk and Business); default false. */
  closed?: boolean
  /** Search in name, vault address or leader address (Pro, Desk and Business). */
  q?: string
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
}

/** Query parameters of getHyperliquidProtocol (GET /hyperliquid/protocol). */
export interface HyperliquidProtocolParams {
  /** UTC days in daily, default 30 (or the plan history when shorter), clamped to 1–3,650 and to the plan history (free key 90 days, keyless 24 h, Pro 365, Desk / Business everything stored). */
  days?: number
  /** Newest buyback fills in recent, default 20, clamped to 0–100. */
  recent?: number
}

/** Query parameters of listContextWindows (GET /hyperliquid/context-windows). */
export interface ContextWindowsParams {
  /** Only windows of this coin (optional). */
  coin?: string
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
  /** Number of items, default 5, clamped to 1–20. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of getCorrelation (GET /correlation). */
export interface CorrelationParams {
  /** Up to 50 comma-separated coins (ETH,SOL,kPEPE); default the largest Hyperliquid coins by open interest. */
  coins?: string
  /** Number of items, default 40, clamped to 1–100. */
  limit?: number
}

/** Query parameters of getScoreboard (GET /scoreboard). */
export interface ScoreboardParams {
  /** Optional: one coin, with the hit rates of its current clusters. */
  coin?: string
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
}

/** Query parameters of listClusterObservations (GET /scoreboard/observations). */
export interface ClusterObservationsParams {
  /** Only this coin (optional). */
  coin?: string
  /** long or short: the side whose positions the cluster would liquidate (optional). */
  side?: "long" | "short"
  /** reached | not_reached | open, for the chosen horizon (optional). */
  outcome?: "reached" | "not_reached" | "open"
  /** Horizon in hours the outcome is given for: 4, 24 (default) or 72. */
  horizon?: 4 | 24 | 72
  /** Observed at or after this time (ISO 8601 or a plain date, optional). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** Observed before this time (ISO 8601, optional; default now). */
  to?: string | number | Date
  /** Number of items, default 100, clamped to 1–1000; without the hit-rate lab 1–200 (the open depth). */
  limit?: number
  /** Older observations: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. observedAt,coin,side,usd,outcome (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listTopPositions (GET /positions/top). */
export interface TopPositionsParams {
  /** Coin name as on Hyperliquid (BTC, ETH, kPEPE, HIP-3 names like xyz:TSLA); case-insensitive. */
  coin?: string
  /** long | short (optional). */
  side?: "long" | "short"
  /** Minimum position notional in USD, default 0. */
  minUsd?: number
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** hyperliquid (default, the Hyperliquid answer as before) | lighter | lighter_rh (tracked Lighter accounts: address = the account index, liqPx as the exchange reports it) | dydx (every dYdX subaccount: address = owner/subaccount number, liqPx computed by Blockmetric Research from the margin rules) | gmx (every GMX position on Arbitrum and Avalanche: address = arb:0x… or avax:0x…, liqPx computed from the contract values). The rows carry venue. A switched-off venue answers 400. */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Comma-separated fields of every item to return, e.g. address,coin,side,positionUsd,liqPx (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listWhales (GET /whales). */
export interface WhalesParams {
  /** size (open notional, default) | pnl (all-time PnL) | near_liq (closest liquidation of a position ≥ $100k) | liquidated (most fill-confirmed liquidations). */
  sort?: "size" | "pnl" | "near_liq" | "liquidated"
  /** Only wallets with a position in this coin (sort=liquidated: liquidations in this coin). */
  coin?: string
  /** true = only wallets with a label from a cited source; default false. */
  labelled?: boolean
  /** Number of items, default 50, clamped to 1–500; free key and keyless 1–100, like the trader leaderboard. A larger value is answered with the `clamped` warning. */
  limit?: number
  /** hyperliquid (default, the Hyperliquid answer as before) | lighter | lighter_rh (tracked Lighter accounts: address = the account index, liqPx as the exchange reports it) | dydx (every dYdX subaccount: address = owner/subaccount number, liqPx computed by Blockmetric Research from the margin rules) | gmx (every GMX position on Arbitrum and Avalanche: address = arb:0x… or avax:0x…, liqPx computed from the contract values). The rows carry venue. A switched-off venue answers 400. */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Comma-separated fields of every item to return, e.g. address,label,accountValue,positionsUsd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listWhaleEvents (GET /whales/feed). */
export interface WhaleFeedParams {
  /** Coin name as on Hyperliquid (BTC, ETH, kPEPE, HIP-3 names like xyz:TSLA); case-insensitive. */
  coin?: string
  /** Minimum absolute USD change, default 0. */
  minUsd?: number
  /** Window start (ISO 8601): events after it (optional). Clamped to the plan history (free key 90 days, keyless 24 h): older events are never returned, also not via cursor. */
  from?: string | number | Date
  /**
   * Deprecated (API 1.56.0): the earlier name of `from`, accepted with the same meaning until v2; use from. Send one of the two.
   * @deprecated use `from` (the same parameter; this name works until v2).
   */
  since?: string | number | Date
  /** Window end (ISO 8601 or a plain date, exclusive; default now): only events before it, newest first. The cursor pages on from there. */
  to?: string | number | Date
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. ts,address,coin,kind,usdDelta (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getWallet (GET /wallets/{address}). */
export interface WalletParams {
  /** Number of position events, default 50, clamped to 1–200 and to the wallet depth of the plan: free key and keyless the last 10 (default 10), Pro the last 200 within their history. A larger value is answered with the `clamped` warning. */
  limit?: number
  /** hyperliquid (default, the Hyperliquid answer as before) | lighter | lighter_rh (tracked Lighter accounts: address = the account index, liqPx as the exchange reports it) | dydx (every dYdX subaccount: address = owner/subaccount number, liqPx computed by Blockmetric Research from the margin rules) | gmx (every GMX position on Arbitrum and Avalanche: address = arb:0x… or avax:0x…, liqPx computed from the contract values). The rows carry venue. A switched-off venue answers 400. */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
}

/** Query parameters of getWalletActivity (GET /wallets/{address}/activity). */
export interface WalletActivityParams {
  /** Number of items, default 50, clamped to 1–200 and to the wallet depth of the plan (free key and keyless the last 10), every item inside the plan history; a larger value is answered with the `clamped` warning. */
  limit?: number
}

/** Query parameters of getWalletHistory (GET /wallets/{address}/history). */
export interface WalletHistoryParams {
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
  /** latest (default): the positions of the newest snapshot in the window; all: of every snapshot (at most 20,000 rows, then the `clamped` warning). */
  positions?: "latest" | "all"
  /** hyperliquid (default). lighter, lighter_rh, dydx or gmx (API 1.91.0; a dydx1… address selects dydx by itself): the same answer for a wallet of that venue (address = the Lighter account index, the dYdX owner address with every subaccount, the GMX address with both chains) from the venue’s daily snapshot: eod with data.eod[].accounts, positions with the account and the read each one comes from, vault null, data.coverage of that venue. Days before the venue’s first wallet snapshot are not stored (meta.warnings while there is none). */
  venue?: "hyperliquid" | "lighter" | "lighter_rh" | "dydx" | "gmx"
}

/** Query parameters of getWhaleStops (GET /whales/stops). */
export interface WhaleStopsParams {
  /** Coin for the bucket map and the overlay (optional; without it: per-coin table). */
  coin?: string
}

/** Query parameters of getWhaleStopsHistory (GET /whales/stops/history). */
export interface WhaleStopsHistoryParams {
  /** Coin of the map (required). */
  coin?: string
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
  /** Number of items, default 96, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of listWhaleOrderHistory (GET /whales/orders/history). */
export interface WhaleOrderHistoryParams {
  /** Coin of the orders (required). */
  coin?: string
  /** Only this wallet (0x address, 40 hex characters; optional). One request looks through up to 20,000 orders of the coin; where it stops, a `coverage` warning names the firstSeen reached and nextCursor continues below it. */
  address?: string
  /** stop | take_profit | limit (optional). */
  kind?: "stop" | "take_profit" | "limit"
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of listTraders (GET /traders). */
export interface TradersParams {
  /** pnl_day | pnl_week | pnl_month (default) | pnl_all | roi_week | roi_month | roi_all | account_value | vlm_month | sharpe | drawdown (smallest first). */
  sort?: "pnl_day" | "pnl_week" | "pnl_month" | "pnl_all" | "roi_week" | "roi_month" | "roi_all" | "account_value" | "vlm_month" | "sharpe" | "drawdown"
  /** Text search: an address prefix (0x…) or part of a displayed name (paid plans). */
  q?: string
  /**
   * Deprecated (API 1.56.0): the earlier name of `q`, accepted with the same meaning until v2; use q. Send one of the two.
   * @deprecated use `q` (the same parameter; this name works until v2).
   */
  search?: string
  /** scalper | swing | position | high_turnover | high_leverage | mostly_long | mostly_short (paid plans). */
  style?: "scalper" | "swing" | "position" | "high_turnover" | "high_leverage" | "mostly_long" | "mostly_short"
  /** Minimum account value in USD (paid plans). */
  minAccountValue?: number
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every data.rows item to return, e.g. rank,address,pnl,roi (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getTraderHistory (GET /traders/{address}/history). */
export interface TraderHistoryParams {
  /** ISO time, start of the window (default and earliest: the start of your plan history; an earlier value is answered with the `history` warning). */
  from?: string | number | Date
  /** ISO time, end of the window (exclusive, default now). */
  to?: string | number | Date
}

/** Query parameters of getCohorts (GET /cohorts). */
export interface CohortsParams {
  /** Coin, or ALL (default) for every position. */
  coin?: string
  /** size | pnl. With `cohort`: only changes of that cohort. */
  dim?: "size" | "pnl"
  /** shrimp | fish | dolphin | shark | whale | top | profitable | flat | losing | rekt (needs dim). */
  cohort?: "shrimp" | "fish" | "dolphin" | "shark" | "whale" | "top" | "profitable" | "flat" | "losing" | "rekt"
  /** Number of items, default 30, clamped to 1–200. */
  limit?: number
}

/** Query parameters of getSmartMoney (GET /smart-money). */
export interface SmartMoneyParams {
  /** Only this coin (optional). */
  coin?: string
  /** Number of items, default 30, clamped to 1–200. */
  limit?: number
}

/** Query parameters of getOrderbook (GET /orderbook/{coin}). */
export interface OrderbookParams {
  /** hyperliquid | binance | bybit | gate | htx | kucoin | aster | bitget | dydx | lighter (optional; default every covered venue the API serves). */
  venue?: "hyperliquid" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget" | "dydx" | "lighter"
  /** Add the book heatmap over the N hours before to (default now) (free key up to 2,160, Pro up to 8,760, Desk / Business up to 26,280); 0 or absent = current book only. A window reads what is stored: Binance / Bybit books 30 days, Hyperliquid books beyond them every 15 minutes. Windows beyond 31 days come in columns of 6 hours to 7 days (each the last snapshot stored in it); page back with to for finer columns. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** End of the book heatmap window (ISO 8601 or a plain date, default now; needs hours or from, else 400): page back through the stored books, e.g. hours=168&to=2026-03-01. Clamped to now and to the book history of the plan (meta.warnings says so). The current book and the walls stay those of now. */
  to?: string | number | Date
  /** Add data.bboHistory (API 1.73.0): the stored best bid and offer samples of the last N minutes before now, one per venue every 1 minute (t, bidPx, bidSz, askPx, askSz, bidUsd, askUsd, spreadBps, source, receivedAt), oldest first. bboHistory.gaps (API 1.103.0) names the periods without a sample per venue (venue, reason, from, to; to is null while it goes on): not_recorded = no quotes of the venue were recorded, no_quote = the venue was recorded, this market had no valid quote; nothing is filled in. Samples are kept for the last 24 hours; clamped to that and to the book history of the plan (meta.warnings says so). 0 or absent = none. */
  bboMinutes?: number
}

/** Query parameters of getOrderbookDepth (GET /orderbook/{coin}/depth). */
export interface OrderbookDepthParams {
  /** hyperliquid | binance | bybit | gate | htx | kucoin | aster | bitget | dydx | lighter (optional; default every covered venue the API serves). */
  venue?: "hyperliquid" | "binance" | "bybit" | "gate" | "htx" | "kucoin" | "aster" | "bitget" | "dydx" | "lighter"
  /** Window length in hours before to (default 24). Clamped to the book history of the plan (meta.warnings says so). */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** End of the window (ISO 8601 or a plain date, default now). Clamped to now and to the book history of the plan. */
  to?: string | number | Date
  /** Point spacing: 1, 5, 15, 30, 60, 240, 720, 1440 minutes (default: the smallest with at most 1440 points in the window; a finer one is coarsened with a warning). */
  stepMinutes?: 1 | 5 | 15 | 30 | 60 | 240 | 720 | 1440
  /** Comma-separated fields of every data.points item to return, e.g. venue,t,mid,bid1,ask1 (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getFlow (GET /flow/{coin}). */
export interface FlowParams {
  /** hyperliquid | binance | bybit | lighter | gate | aster | bitget (optional). A venue whose trades we do not record (data.resolution hour) is served in bars of 60 minutes or more: its taker flow is the venue's own hourly taker buy and sell volume. Without venue, bars shorter than 60 minutes leave such venues out and meta.warnings names them. */
  venue?: "hyperliquid" | "binance" | "bybit" | "lighter" | "gate" | "aster" | "bitget"
  /** Window in hours, default 24, clamped to the order-flow history of the plan (free key 2,160, Pro 8,760, Desk / Business 87,600). */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** End of the window (ISO 8601 or a plain date, default now): page back through the stored flow, e.g. hours=24&to=2026-03-01. Clamped to now and to the order-flow history of the plan (meta.warnings says so). A window of up to 72 hours with to keeps 1-minute bars however old it is. */
  to?: string | number | Date
  /** Bar size 1 | 5 | 15 | 60 | 240 | 1440 minutes (default: ≤ 360 bars; windows older than 8 days use hourly bars, except a window of up to 72 hours with to). At most 1,440 bars per call: a finer size is coarsened to the next one that fits (e.g. stepMinutes=1 over 48 hours → 5-minute bars); a window over 1,440 days comes in daily bars (UTC), one per stored day, each the sum of its stored hours; the answer names the size used in stepMinutes. */
  stepMinutes?: 1 | 5 | 15 | 60 | 240 | 1440
}

/** Query parameters of listTape (GET /tape). */
export interface TapeParams {
  /** Only this coin (optional; every covered coin on every key, default all). */
  coin?: string
  /** hyperliquid | binance | bybit (optional). */
  venue?: "hyperliquid" | "binance" | "bybit"
  /** buy | sell = side of the taker (optional). */
  side?: "buy" | "sell"
  /** Minimum print size in USD on top of the tape threshold, default 0. */
  minUsd?: number
  /** Look-back window in minutes counted back from now, instead of from (send one of the two); default 60, clamped to the order-flow history of the plan (free key 129,600, Pro 525,600, Desk / Business 5,256,000). */
  sinceMinutes?: number
  /** Window start (ISO 8601, inclusive), instead of sinceMinutes; without both the window is the last 60 minutes. Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** Window end (ISO 8601, exclusive; default now): prints before it. */
  to?: string | number | Date
  /** Forward polling: only prints with an id above this one, oldest first (pass meta.nextAfter of the previous poll; without from / sinceMinutes the window is the plan history). Cannot be combined with cursor. */
  after?: number
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. ts,coin,side,px,usd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listTrades (GET /trades/{coin}). */
export interface TradesParams {
  /** hyperliquid (default) | lighter. */
  venue?: "hyperliquid" | "lighter"
  /** buy | sell = side of the taker (optional). */
  side?: "buy" | "sell"
  /** Only trades with px × sz at or above this value in USD, default 0. */
  minUsd?: number
  /** Only trades of this Hyperliquid address on either side (buyer or seller), 0x followed by 40 hex characters (Hyperliquid only). */
  address?: string
  /** Window start (ISO 8601, inclusive); default the last 60 minutes (with after: the plan history). Clamped to the plan history and the stored window (meta.warnings says so). */
  from?: string | number | Date
  /** Window end (ISO 8601, exclusive; default now): trades before it. */
  to?: string | number | Date
  /** Forward polling: only trades with an id above this one, oldest first (pass meta.nextAfter of the previous poll; without from / sinceMinutes the window is the plan history). Cannot be combined with cursor. */
  after?: number
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. ts,side,px,sz,tid (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getTradeCandles (GET /trades/{coin}/candles). */
export interface TradeCandlesParams {
  /** Candle width: 1s (default) | 5s | 15s | 30s | 1m. */
  tf?: "1s" | "5s" | "15s" | "30s" | "1m"
  /** Window start (ISO 8601, inclusive; rounded down to the candle width). Clamped to the plan history and the stored window (meta.warnings says so). */
  from?: string | number | Date
  /** Window end (ISO 8601, exclusive; default now). */
  to?: string | number | Date
  /** Intervals the window covers, 1 to 1000 (default 300), at most an hour (1s: 1000 = 16 min 40 s; 5s: 720; 15s: 240; 30s: 120; 1m: 60). */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every data.candles item to return, e.g. t,open,high,low,close,volume,vwap (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getScreener (GET /screener). */
export interface ScreenerParams {
  /** Only this coin (optional). */
  coin?: string
  /** oi (default) | change1h | change24h | oiChange1h | oiChange24h | funding | fundingPred | ls | liq24h | cluster | rsi1h | rsi4h | vol | coin; missing values sort last. */
  sort?: "oi" | "change1h" | "change24h" | "oiChange1h" | "oiChange24h" | "funding" | "fundingPred" | "ls" | "liq24h" | "cluster" | "rsi1h" | "rsi4h" | "vol" | "coin"
  /** desc (default) | asc. */
  dir?: "asc" | "desc"
  /** Minimum open interest in USD (oiUsd, in each exchange’s own counting), default 0. */
  minOiUsd?: number
  /** true adds every exchange per row: fundingAprByVenue (venue to funding now, annualised), fundingAprOiWeighted (funding of those venues weighted by open interest: sum of open interest times rate over the summed open interest) and longShortByVenue (every stored long/short ratio per venue, newest value of the last hour, keys as in GET /long-short/{coin}/history; account ratios of different exchanges are never added up). Withheld exchanges are left out, and fundingAprOiWeighted is null for a coin one of them lists. Default false. */
  byVenue?: boolean
  /** Number of items, default 100, clamped to 1–500. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. coin,mark,change24h,oiUsd,fundingApr,rsi1h (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getPredictedFunding (GET /funding/predicted). */
export interface PredictedFundingParams {
  /** Only this coin (optional). */
  coin?: string
  /** Number of items, default 300, clamped to 1–500. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. coin,byVenue (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getPredictedFundingHistory (GET /funding/predicted/{coin}/history). */
export interface PredictedFundingHistoryParams {
  /** hyperliquid | lighter | binance | bybit | gate (optional; default every venue the API serves). A switched-off venue answers 400. */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate"
  /** Start (ISO 8601 or a plain date, optional; default: `limit` slots before `to`). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** End, exclusive (ISO 8601 or a plain date, optional; default now). */
  to?: string | number | Date
  /** Number of items, default 500, clamped to 1–1000. */
  limit?: number
  /** Older slots: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. t,byVenue (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listFundingIntervalChanges (GET /funding/interval-changes). */
export interface FundingIntervalChangesParams {
  /** Only this coin (optional), e.g. BTC or kPEPE. */
  coin?: string
  /** hyperliquid | lighter | binance | bybit | gate (optional; default every venue the API serves). A switched-off venue answers 400. */
  venue?: "hyperliquid" | "lighter" | "binance" | "bybit" | "gate"
  /** Start on firstSeenNew (ISO 8601 or a plain date, optional; default the start of the plan history). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /** End on firstSeenNew, exclusive (ISO 8601 or a plain date, optional; default now). */
  to?: string | number | Date
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. venue,coin,oldIntervalHours,newIntervalHours,firstSeenNew (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getFundingSpreads (GET /funding/spreads). */
export interface FundingSpreadsParams {
  /** Only this coin (optional). */
  coin?: string
  /** current (default) | predicted. current = the rate of the running funding period of each venue; predicted = the rate each venue will charge at its next funding time. On Binance, Bybit and Gate both are the same figure: there the current rate is the running rate of the period, settled at the next funding time. */
  basis?: "current" | "predicted"
  /** Minimum open interest of the thinner leg in USD (openInterestUsd, in the exchange’s own counting), default 0. */
  minOiUsd?: number
  /** Number of items, default 100, clamped to 1–500. */
  limit?: number
  /** Comma-separated fields of every item to return, e.g. coin,high,low,spreadApr (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getSentiment (GET /sentiment). */
export interface SentimentParams {
  /** Days of daily history, default 90, clamped to 1–1095 and to the plan history (free key 90 days, keyless 24 h). */
  days?: number
}

/** Query parameters of listRadarEvents (GET /radar/events). */
export interface RadarEventsParams {
  /** Comma-separated: whale_open, whale_close, whale_liquidated, big_liquidation, liq_cascade, funding_extreme, funding_flip, oi_spike, hack, depeg, tvl_drop, cex_outflow, hl_market_change, hl_manipulation, hl_adl, oracle_deviation, vault_drawdown, liq_extreme, protocol_outflow, unusual_outflow, incident, big_transfer, stablecoin_mint, stablecoin_burn, dex_whale_trade, risk_wallet_move, risk_wallet_listed, market_change (optional; without it every kind but market_change, new and ended markets of the exchanges, which only comes when named). */
  kinds?: string
  /** 1 info, 2 notable, 3 major, 4 critical; default 1. */
  minSeverity?: number
  /** Coin name as on Hyperliquid (BTC, ETH, kPEPE, HIP-3 names like xyz:TSLA); case-insensitive. */
  coin?: string
  /** Window start (ISO 8601): events after it (optional, a polling cursor). Clamped to the plan history (free key 90 days, keyless 24 h; meta.warnings says so). */
  from?: string | number | Date
  /**
   * Deprecated (API 1.56.0): the earlier name of `from`, accepted with the same meaning until v2; use from. Send one of the two.
   * @deprecated use `from` (the same parameter; this name works until v2).
   */
  since?: string | number | Date
  /** Window end (ISO 8601 or a plain date, exclusive; default now): only events before it, newest first. The cursor pages on from there. */
  to?: string | number | Date
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. id,ts,kind,severity,coin,title (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listSecurityIncidents (GET /security/incidents). */
export interface SecurityIncidentsParams {
  /** all (default) | detector | curated. */
  origin?: "all" | "detector" | "curated"
  /** Incident type (exploit, hack, rug_pull, oracle_manipulation, market_manipulation, bridge, key_compromise, governance_attack, phishing, depeg, other) or detector type (tvl_drop, outflow, adl, oracle_deviation, vault_drawdown, liquidation_surge) (optional). */
  type?: "adl" | "bridge" | "depeg" | "exploit" | "governance_attack" | "hack" | "key_compromise" | "liquidation_surge" | "market_manipulation" | "oracle_deviation" | "oracle_manipulation" | "other" | "outflow" | "phishing" | "rug_pull" | "tvl_drop" | "vault_drawdown"
  /** ethereum | arbitrum | base | optimism | polygon | bnb | avalanche | solana | bitcoin | tron | hyperliquid | sui | aptos | ronin | harmony | fantom | starknet | blast | linea | zksync | mantle | sonic | ton | xrp | other (optional). */
  chain?: "ethereum" | "arbitrum" | "base" | "optimism" | "polygon" | "bnb" | "avalanche" | "solana" | "bitcoin" | "tron" | "hyperliquid" | "sui" | "aptos" | "ronin" | "harmony" | "fantom" | "starknet" | "blast" | "linea" | "zksync" | "mantle" | "sonic" | "ton" | "xrp" | "other"
  /** 1 info, 2 notable, 3 major, 4 critical; default 1. */
  minSeverity?: number
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. id,date,title,amountUsd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listSecurityWallets (GET /security/wallets). */
export interface SecurityWalletsParams {
  /** sanctioned | stolen_funds | exploit | drainer | phishing | other (optional). */
  category?: "sanctioned" | "stolen_funds" | "exploit" | "drainer" | "phishing" | "other"
  /** Address family: evm, bitcoin, tron, litecoin, monero … (optional). */
  network?: "evm" | "bitcoin" | "tron" | "litecoin" | "monero" | "bitcoin_cash" | "dash" | "zcash" | "solana" | "ripple" | "dogecoin" | "bitcoin_gold" | "bitcoin_sv" | "verge" | "ethereum_classic" | "bnb_beacon" | "other"
  /** ofac_sdn | fbi_ic3 | incident (optional). */
  source?: "ofac_sdn" | "fbi_ic3" | "incident"
  /** Address or part of one (optional). */
  q?: string
  /** Only addresses with a tracked movement in the last N days (1–400, optional). */
  movedDays?: number
  /** Number of items, default 100, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. address,network,category,source (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of listReports (GET /reports). */
export interface ReportsParams {
  /** Only reports of days from this time on (ISO 8601 or a plain date, optional), e.g. 2026-12-01. */
  from?: string | number | Date
  /** Only reports of days before this time, exclusive (ISO 8601 or a plain date, optional). */
  to?: string | number | Date
  /** Only reports that name this coin among the coins of the day (optional), e.g. BTC. */
  coin?: string
  /** Number of items, default 30, clamped to 1–100. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
}

/** Query parameters of getReport (GET /reports/{date}). */
export type ReportParams = Record<string, never>

/** Query parameters of getSecurityWallet (GET /security/wallets/{address}). */
export interface SecurityWalletParams {
  /** Number of movements, default 25, clamped to 1–100. */
  limit?: number
}

/** Query parameters of listMovements (GET /movements). */
export interface MovementsParams {
  /** Comma list of transfer | exchange_in | exchange_out | exchange_exchange | mint | burn | bridge | dex_buy | dex_sell | perp_position | big_trade (optional, default all). */
  type?: string
  /** ethereum | arbitrum | base | bitcoin | hyperliquid (optional). */
  chain?: "ethereum" | "arbitrum" | "base" | "bitcoin" | "hyperliquid"
  /** Asset symbol, e.g. BTC, ETH, USDT, USDC (ETH also finds WETH, BTC finds WBTC, USDT finds USDT0) (optional). */
  asset?: string
  /** Minimum value in USD on top of the feed thresholds, default 0. */
  minUsd?: number
  /** true = only items with a labelled sender or receiver. */
  labelled?: boolean
  /** Only movements of this EVM or Bitcoin address (includes smaller transfers of addresses watched by alert rules). */
  address?: string
  /** Window start (ISO 8601): movements after it (optional). Clamped to the plan history (meta.warnings says so). */
  from?: string | number | Date
  /**
   * Deprecated (API 1.56.0): the earlier name of `from`, accepted with the same meaning until v2; use from. Send one of the two.
   * @deprecated use `from` (the same parameter; this name works until v2).
   */
  since?: string | number | Date
  /** Window end (ISO 8601 or a plain date, exclusive; default now): only movements before it, newest first. The cursor pages on from there. */
  to?: string | number | Date
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. ts,type,asset,usd,from,to (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getExchangeFlows (GET /exchange-flows). */
export interface ExchangeFlowsParams {
  /** Window in hours, default 24, clamped to 1–26280 (1095 days) and to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to now, rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** Only this exchange, e.g. Binance (optional). */
  exchange?: string
  /** Only this asset family, e.g. BTC, ETH, USDT, USDC (optional). */
  asset?: string
}

/** Query parameters of getStats (GET /stats). */
export type StatsParams = Record<string, never>

/** Query parameters of getMe (GET /me). */
export type MeParams = Record<string, never>

/** Query parameters of getPrices (GET /prices). */
export interface PricesParams {
  /** One coin or up to 50 separated by commas (BTC,ETH,xyz:TSLA); case-insensitive. Default: every market with a live price. A named coin without a live price is listed in meta.warnings. */
  coin?: string
  /** Comma-separated fields of every item to return, e.g. coin,price,ts (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getSpotPerpFlow (GET /flow/{coin}/spot-perp). */
export interface SpotPerpFlowParams {
  /** Window in hours, default 24, clamped to 3 years and to the order-flow history of the plan (free key 2,160, Pro 8,760, Desk / Business 26,280). Also as 24h or 7d. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to now, rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** Bar size 1 | 5 | 15 | 60 | 240 | 1440 minutes (default: about 360 bars; windows older than 8 days use hourly bars); the answer names the size used. */
  stepMinutes?: 1 | 5 | 15 | 60 | 240 | 1440
}

/** Query parameters of getBasis (GET /markets/{coin}/basis). */
export interface BasisParams {
  /** Window in hours, default 24, clamped to 3 years per request and to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). Also as 24h, 7d or 30d. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** Window end (ISO 8601, default now; data.to echoes it): series over the hours before it, so a longer history is read window by window (the next one with to = data.from); a bucket that starts before to is answered whole. now stays the current reading. Inside the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored); a window reaching past it is shortened (meta.warnings). */
  to?: string | number | Date
  /** 5m | 1h (default 5m up to 7 days, 1h beyond and for older windows). 5m reaches 90 days back from now. */
  tf?: "5m" | "1h"
}

/** Query parameters of getWhalesVsCrowd (GET /cohorts/{coin}/whales-vs-crowd). */
export interface WhalesVsCrowdParams {
  /** Window in hours, default 168, clamped to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). Also as 24h, 7d, 30d, 90d or 365d. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** Window end (ISO 8601, default now; data.to echoes it): a past window of hours before it, at the same step as a window up to now. Inside the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored); a window reaching past it is shortened (meta.warnings). */
  to?: string | number | Date
}

/** Query parameters of listFreshWallets (GET /wallets/fresh). */
export interface FreshWalletsParams {
  /** Window of the deposits in hours, default 168, clamped to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored); Bridge2 deposits are kept without a time limit. Also as 7d, 30d, 90d or 365d. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to now, rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** The opening must follow the deposit within this many hours, default 24, 1 to 72. */
  withinHours?: number
  /** Smallest deposit in USD, default 0 (deposits below depositFloorUsd are not stored anyway). */
  minUsd?: number
  /** Number of items, default 50, clamped to 1–500. */
  limit?: number
}

/** Query parameters of getDailyPositions (GET /positions/daily). */
export interface DailyPositionsParams {
  /** lighter | lighter_rh | dydx | gmx. Required. */
  venue?: "lighter" | "lighter_rh" | "dydx" | "gmx"
  /** Coin (BTC, ETH, ...) or ALL (default) for every position of the venue. */
  coin?: string
  /** UTC days back from today, default 30, clamped to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). */
  days?: number
  /** Largest positions of the newest day, default 20, clamped to 1–500. */
  limit?: number
}

/** Query parameters of getInsuranceFund (GET /insurance-fund/{venue}). */
export interface InsuranceFundParams {
  /** Asset of history, e.g. USDT, USDC or BTC (default: the largest stablecoin of the fund). An asset the fund does not hold answers 400. */
  asset?: string
  /** Start of history (ISO 8601 or a plain date, default 30 days back). Clamped to the plan history. */
  from?: string | number | Date
  /** End of history (ISO 8601 or a plain date, default now). */
  to?: string | number | Date
  /** Number of items, default 1000, clamped to 1–5000. */
  limit?: number
}

/** Query parameters of getDexMarkets (GET /dex-markets/{venue}). */
export interface DexMarketsParams {
  /** A market of the venue, e.g. BTC (case-insensitive, optional): its series over the window instead of the newest bucket of every market. */
  coin?: string
  /** Window in hours with coin, default 24, clamped to 3 years (the venues’ own hourly history is loaded) and to the plan history (free key 90 days, keyless 24 h, Pro 365 days, Desk / Business everything stored). Also as 24h, 7d or 30d. */
  hours?: number
}

/** Query parameters of getSpreads (GET /spreads). */
export interface SpreadsParams {
  /** Only this coin (optional). */
  coin?: string
  /** Only rows with this venue on either side (a venue of data.venues). */
  venue?: string
  /** Minimum gap in basis points, default 0. */
  minGapBps?: number
  /** Minimum sizeUsd (rows without a book on either side are left out when set), default 0. */
  minSizeUsd?: number
  /** any (default) | same: only pairs quoted in the same currency. */
  quote?: "any" | "same"
  /** gap (default) | size | funding (absolute funding difference) | coin. */
  sort?: "gap" | "size" | "funding" | "coin"
  /** exclude (default) | include: also list the gaps of 20% or more in data.check. */
  check?: "exclude" | "include"
  /** Number of items, default 100, clamped to 1–500. */
  limit?: number
}

/** Query parameters of listAdlEvents (GET /adl). */
export interface AdlParams {
  /** lighter | dydx (optional, default every venue with ADL collection on). */
  venue?: "lighter" | "dydx"
  /** Only fills of this coin (optional), e.g. BTC. */
  coin?: string
  /** long | short: only fills that closed a position of this side (optional; leaves out the fills without a side). */
  side?: "long" | "short"
  /** Smallest fill in USD, default 0. */
  minUsd?: number
  /** Window start (ISO 8601 or a plain date, optional, default the start of the plan history). Clamped to the plan history. */
  from?: string | number | Date
  /** Window end (ISO 8601 or a plain date, exclusive, default now). */
  to?: string | number | Date
  /** Number of items, default 100, clamped to 1–1000. */
  limit?: number
  /** Next page: the value of meta.nextCursor from the previous response (keep the other parameters unchanged). Cursors are signed: an edited cursor answers 400; paging stops at the plan history. */
  cursor?: string
  /** Comma-separated fields of every item to return, e.g. ts,venue,coin,side,price,size,usd (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** Query parameters of getAdlRisk (GET /adl/risk). */
export interface AdlRiskParams {
  /** binance | bybit (optional, default both). */
  venue?: "binance" | "bybit"
  /** Only markets of this coin (optional), e.g. BTC. */
  coin?: string
  /** The venue symbol of one market, e.g. BTCUSDT (needs venue): that market only, with its history. */
  symbol?: string
  /** Start of history (ISO 8601 or a plain date, default 7 days back; needs venue and symbol). Clamped to the plan history. */
  from?: string | number | Date
  /** End of history (ISO 8601 or a plain date, exclusive, default now; needs venue and symbol). */
  to?: string | number | Date
  /** Number of items, default 500, clamped to 1–5000. */
  limit?: number
}

/** Query parameters of getSpreadHistory (GET /spreads/{coin}/history). */
export interface SpreadHistoryParams {
  /** First venue (a venue of data.venues of GET /spreads, e.g. binance); default the venue with the highest price of the coin now. */
  a?: string
  /** Second venue, the reference of the gap; default the venue with the lowest price of the coin now. */
  b?: string
  /** Window in hours before to, default 168, clamped to 1–2160 and to the plan history (meta.warnings says so). Also accepts 24h, 7d, 2w. */
  hours?: number
  /** Window start (ISO 8601 or a plain date), instead of hours: the window is the whole hours from it to the window end (to, default now), rounded up. Send from or hours, not both. Clamped like hours (meta.warnings names from). */
  from?: string | number | Date
  /** Window end (ISO 8601 or a plain date, exclusive; default now). Must lie inside the plan history. */
  to?: string | number | Date
  /** Comma-separated fields of every data.points item to return, e.g. t,gapPct,priceA,priceB (case-insensitive). All other fields are left out, so large lists get much smaller; an unknown name answers 400 with the list of fields. Default: every field. */
  fields?: string | readonly string[]
  /** json (default: the { data, meta } envelope) | csv (the rows with a header line; /funding and /funding/predicted one line per coin and venue with the column venue, /long-short and /funding/spreads with nested objects as columns such as hl_longUsd; other nested values as JSON text) | ndjson (one JSON object per row and line). csv and ndjson carry the meta block in headers: Link rel="next" and X-Blockmetric-Next-Cursor (next page), X-Blockmetric-Next-After (forward polling), X-Blockmetric-Updated-At, X-Blockmetric-Warnings, X-Blockmetric-License. Errors stay JSON. csv and ndjson need a plan that downloads files on the website (Pro, Desk, Business); keyless access and free keys answer 403 plan_required (param format). */
  format?: "json" | "csv" | "ndjson"
}

/** A channel of GET /stream. */
export type StreamChannelName = "events" | "liquidations" | "markets" | "prices" | "tape" | "bbo"

/** Query parameters of GET /stream (coin may be a comma-separated list; channel one channel or a list on one connection). */
export interface StreamParams {
  /** One channel, or several separated by commas on one connection (since 1.71.0, e.g. channel=events,liquidations; each must be part of your plan, else 403 plan_required naming the first one that is not). Channels per plan: Desk events and liquidations; Business every channel. With several channels every data frame carries "channel" as its first field ({"channel":"liquidations","id":"liq_…",…}), the SSE id is the resume position of every replayable channel ("evt_<id>,liq_<id>,tape_<id>") and a filter applies to every channel of the connection that takes it (it must be valid for each of them). events (default): radar events. liquidations: every single liquidation as { id: "liq_<id>", type: "liquidation", data: { ts, venue, coin, side, price, qty, usd, feed, ageSec, receivedAt, origin } }; feed "live" for venues streamed live, "archive" for Hyperliquid, whose liquidations arrive with the fill record (about 1 to 2 hours after the event; sent up to 24 hours after the event). receivedAt is our receive time (null where not recorded), origin how the row came in (live or archive on this channel; schema Liquidation). A liquidation stored later from a venue's own history, a gap repair or an import is not sent on this channel (GET /liquidations lists it). Single liquidations of exchanges whose raw data is withheld are not sent. markets: the live market state of every coin of every venue the API serves: one { type: "markets.snapshot", data: { count, markets } } on connect, then at most one { type: "markets.update", data: { count, markets, removed } } every 5 s with only the markets whose values changed (fields under "Channel markets"). prices: the price of the latest trade of every Hyperliquid perpetual market: one { type: "prices.snapshot", data: { feed, count, prices } } on connect, then up to one { type: "prices.update", data: { feed, count, prices, removed } } per second with the markets that traded since (fields under "Channel prices"). bbo (since 1.77.0): the best bid and offer with size of every market on every venue that gives them for each of its markets, the quotes of GET /orderbook data.bbo: one { type: "bbo.snapshot", data: { feed, count, quotes } } on connect, then up to one { type: "bbo.update", data: { feed, count, quotes, removed } } per second with the quotes that changed (fields under "Channel bbo"); 404 not_found while that feed is paused. tape: every large taker print as GET /tape returns it, as { id: "tape_<id>", type: "trade", data: { id, ts, coin, venue, market, side, px, usd, fills, taker, whale, ageSec } } (fields under "Channel tape"). */
  channel?: StreamChannelName | readonly StreamChannelName[]
  /** channel=events: comma-separated event kinds (whale_open, whale_close, whale_liquidated, whale_near_liq, big_liquidation, liq_cascade, funding_extreme, funding_flip, oi_spike, record, smart_money, hack, depeg, tvl_drop, cex_outflow, hl_market_change, hl_manipulation, hl_adl, oracle_deviation, vault_drawdown, liq_extreme, protocol_outflow, unusual_outflow, incident, big_transfer, stablecoin_mint, stablecoin_burn, dex_whale_trade, risk_wallet_move, risk_wallet_listed, market_change); default all. */
  kinds?: RadarEventKind[] | string
  /** channel=events: 1 info, 2 notable, 3 major, 4 critical; default 1. */
  minSeverity?: number
  /** channel=liquidations, channel=markets, channel=bbo and channel=tape: comma-separated venues (hyperliquid, lighter, …; tape: hyperliquid, binance, bybit; bbo: binance, bybit, gate, kucoin, htx, aster, bitget, hyperliquid); default every venue the API serves. On channel=markets, channel=bbo and channel=tape a venue whose raw data is withheld answers 403 source_restricted. */
  venue?: string
  /** channel=liquidations: only liquidations of at least this many USD. channel=tape: only prints of at least this many USD, on top of the tape threshold. Default 0. */
  minUsd?: number
  /** channel=tape: buy | sell = side of the taker; default both. */
  side?: "buy" | "sell"
  /** channel=liquidations (since 1.67.0): exclude (default) | include. By default the stream sends the exact liquidations, the same rows as GET /liquidations. include adds the provisional Hyperliquid liquidations we detect from the trades within seconds, before the fill record holds them: such a frame has data.provisional true and feed "live", and every other frame of the connection has provisional false. Each provisional row is followed by one frame with the same id ("liq_<id>", data.id): { provisional: false, confirmed: true, exactId } when the exact liquidation replaced it (that row is a frame of its own, before or after, so count exact rows and drop the provisional one), or { provisional: false, retracted: true } when it turned out not to be a liquidation or could not be confirmed. Follow-up frames carry no amounts and the SSE id of the newest liquidation read. A provisional row never appears in GET /liquidations, the downloads or the data archive. */
  provisional?: "exclude" | "include"
  /** One coin or up to 20 comma-separated (BTC,ETH,kPEPE, builder-deployed markets as xyz:TSLA); case-insensitive. Events without a coin are then not sent. */
  coin?: string | string[]
  /** Alternative to the Last-Event-ID header (resume after this event id: a number or "evt_<id>" / "liq_<id>" / "tape_<id>"; with several channels the SSE id of the last frame, "evt_<id>,liq_<id>", a channel without a part starting with new data). Ignored on channel=markets, channel=prices and channel=bbo, which always start with a snapshot. */
  lastEventId?: string
}

/** Every REST operation: SDK method → path, path parameters, query parameters, pagination. */
export const OPERATIONS = {
  markets: { operationId: "getMarkets", path: "/markets", pathParams: [], query: ["venue","coin","limit","type","deployer","fields","format"], paginated: false, auth: true },
  marketHistory: { operationId: "getMarketHistory", path: "/markets/{coin}/history", pathParams: ["coin"], query: ["venue","tf","interval","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  funding: { operationId: "getFunding", path: "/funding", pathParams: [], query: ["coin","limit","fields","format"], paginated: false, auth: true },
  fundingHeatmap: { operationId: "getFundingHeatmap", path: "/funding/heatmap", pathParams: [], query: ["venue","days","coin","cursor"], paginated: false, auth: true },
  openInterest: { operationId: "getOpenInterest", path: "/open-interest/{coin}", pathParams: ["coin"], query: ["tf","from","to","limit","cursor"], paginated: false, auth: true },
  coins: { operationId: "listCoins", path: "/coins", pathParams: [], query: ["coin","limit","fields","format"], paginated: false, auth: true },
  longShort: { operationId: "getLongShort", path: "/long-short", pathParams: [], query: ["coin","from","to","interval","tf","limit","cursor","fields","format"], paginated: false, auth: true },
  longShortHistory: { operationId: "getLongShortHistory", path: "/long-short/{coin}/history", pathParams: ["coin"], query: ["tf","interval","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  liquidations: { operationId: "listLiquidations", path: "/liquidations", pathParams: [], query: ["coin","venue","side","type","market","minUsd","sinceMinutes","from","to","after","limit","cursor","suspect","fields","format"], paginated: true, auth: true },
  liquidationSummary: { operationId: "getLiquidationSummary", path: "/liquidations/summary", pathParams: [], query: ["coin","hours","type","market","from"], paginated: false, auth: true },
  liquidationsByPrice: { operationId: "getLiquidationsByPrice", path: "/liquidations/by-price", pathParams: [], query: ["coin","hours","from","venue","step"], paginated: false, auth: true },
  liqmap: { operationId: "getLiqMap", path: "/liqmap/{coin}", pathParams: ["coin"], query: ["leverage"], paginated: false, auth: true },
  liquidationPressure: { operationId: "getLiquidationPressure", path: "/liquidation-pressure", pathParams: [], query: ["coin","band","sort","minUsd","limit"], paginated: false, auth: true },
  candles: { operationId: "getCandles", path: "/candles/{coin}", pathParams: ["coin"], query: ["tf","from","to","limit","price","market","volume","fields","format"], paginated: false, auth: true },
  spotPairs: { operationId: "listSpotPairs", path: "/candles/spot-pairs", pathParams: [], query: ["limit","fields","format"], paginated: false, auth: true },
  spotPairHistory: { operationId: "getSpotPairHistory", path: "/spot-pairs/{pair}/history", pathParams: ["pair"], query: ["from","to","limit","cursor"], paginated: false, auth: true },
  heatmap: { operationId: "getHeatmap", path: "/heatmap/{coin}", pathParams: ["coin"], query: ["tf","hours","from","to","end","cells","columns","levels","clusters","venue","stepMinutes","layer"], paginated: false, auth: true },
  heatmapOpenInterest: { operationId: "getHeatmapOpenInterest", path: "/heatmap/{coin}/open-interest", pathParams: ["coin"], query: ["hours","from","to","end","venue","bandPct"], paginated: false, auth: true },
  heatmapWallets: { operationId: "getHeatmapWallets", path: "/heatmap/{coin}/wallets", pathParams: ["coin"], query: ["lo","hi","price","clusters","side","minUsd","limit"], paginated: false, auth: true },
  marketStress: { operationId: "getMarketStress", path: "/markets/{coin}/stress", pathParams: ["coin"], query: ["move","limit"], paginated: false, auth: true },
  marketConcentration: { operationId: "getMarketConcentration", path: "/markets/{coin}/concentration", pathParams: ["coin"], query: [], paginated: false, auth: true },
  vaults: { operationId: "getVaults", path: "/vaults", pathParams: [], query: ["sort","minTvl","closed","q","limit"], paginated: false, auth: true },
  hyperliquidProtocol: { operationId: "getHyperliquidProtocol", path: "/hyperliquid/protocol", pathParams: [], query: ["days","recent"], paginated: false, auth: true },
  contextWindows: { operationId: "listContextWindows", path: "/hyperliquid/context-windows", pathParams: [], query: ["coin","from","to","limit","cursor"], paginated: false, auth: true },
  correlation: { operationId: "getCorrelation", path: "/correlation", pathParams: [], query: ["coins","limit"], paginated: false, auth: true },
  scoreboard: { operationId: "getScoreboard", path: "/scoreboard", pathParams: [], query: ["coin","limit"], paginated: false, auth: true },
  clusterObservations: { operationId: "listClusterObservations", path: "/scoreboard/observations", pathParams: [], query: ["coin","side","outcome","horizon","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  topPositions: { operationId: "listTopPositions", path: "/positions/top", pathParams: [], query: ["coin","side","minUsd","limit","cursor","venue","fields","format"], paginated: true, auth: true },
  whales: { operationId: "listWhales", path: "/whales", pathParams: [], query: ["sort","coin","labelled","limit","venue","fields","format"], paginated: false, auth: true },
  whaleFeed: { operationId: "listWhaleEvents", path: "/whales/feed", pathParams: [], query: ["coin","minUsd","from","since","to","limit","cursor","fields","format"], paginated: true, auth: true },
  wallet: { operationId: "getWallet", path: "/wallets/{address}", pathParams: ["address"], query: ["limit","venue"], paginated: false, auth: true },
  walletActivity: { operationId: "getWalletActivity", path: "/wallets/{address}/activity", pathParams: ["address"], query: ["limit"], paginated: false, auth: true },
  walletHistory: { operationId: "getWalletHistory", path: "/wallets/{address}/history", pathParams: ["address"], query: ["from","to","positions","venue"], paginated: false, auth: true },
  whaleStops: { operationId: "getWhaleStops", path: "/whales/stops", pathParams: [], query: ["coin"], paginated: false, auth: true },
  whaleStopsHistory: { operationId: "getWhaleStopsHistory", path: "/whales/stops/history", pathParams: [], query: ["coin","from","to","limit","cursor"], paginated: false, auth: true },
  whaleOrderHistory: { operationId: "listWhaleOrderHistory", path: "/whales/orders/history", pathParams: [], query: ["coin","address","kind","from","to","limit","cursor"], paginated: false, auth: true },
  traders: { operationId: "listTraders", path: "/traders", pathParams: [], query: ["sort","q","search","style","minAccountValue","limit","cursor","fields","format"], paginated: true, auth: true },
  traderHistory: { operationId: "getTraderHistory", path: "/traders/{address}/history", pathParams: ["address"], query: ["from","to"], paginated: false, auth: true },
  cohorts: { operationId: "getCohorts", path: "/cohorts", pathParams: [], query: ["coin","dim","cohort","limit"], paginated: false, auth: true },
  smartMoney: { operationId: "getSmartMoney", path: "/smart-money", pathParams: [], query: ["coin","limit"], paginated: false, auth: true },
  orderbook: { operationId: "getOrderbook", path: "/orderbook/{coin}", pathParams: ["coin"], query: ["venue","hours","from","to","bboMinutes"], paginated: false, auth: true },
  orderbookDepth: { operationId: "getOrderbookDepth", path: "/orderbook/{coin}/depth", pathParams: ["coin"], query: ["venue","hours","from","to","stepMinutes","fields","format"], paginated: false, auth: true },
  flow: { operationId: "getFlow", path: "/flow/{coin}", pathParams: ["coin"], query: ["venue","hours","from","to","stepMinutes"], paginated: false, auth: true },
  tape: { operationId: "listTape", path: "/tape", pathParams: [], query: ["coin","venue","side","minUsd","sinceMinutes","from","to","after","limit","cursor","fields","format"], paginated: true, auth: true },
  trades: { operationId: "listTrades", path: "/trades/{coin}", pathParams: ["coin"], query: ["venue","side","minUsd","address","from","to","after","limit","cursor","fields","format"], paginated: true, auth: true },
  tradeCandles: { operationId: "getTradeCandles", path: "/trades/{coin}/candles", pathParams: ["coin"], query: ["tf","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  screener: { operationId: "getScreener", path: "/screener", pathParams: [], query: ["coin","sort","dir","minOiUsd","byVenue","limit","fields","format"], paginated: false, auth: true },
  predictedFunding: { operationId: "getPredictedFunding", path: "/funding/predicted", pathParams: [], query: ["coin","limit","fields","format"], paginated: false, auth: true },
  predictedFundingHistory: { operationId: "getPredictedFundingHistory", path: "/funding/predicted/{coin}/history", pathParams: ["coin"], query: ["venue","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  fundingIntervalChanges: { operationId: "listFundingIntervalChanges", path: "/funding/interval-changes", pathParams: [], query: ["coin","venue","from","to","limit","cursor","fields","format"], paginated: false, auth: true },
  fundingSpreads: { operationId: "getFundingSpreads", path: "/funding/spreads", pathParams: [], query: ["coin","basis","minOiUsd","limit","fields","format"], paginated: false, auth: true },
  sentiment: { operationId: "getSentiment", path: "/sentiment", pathParams: [], query: ["days"], paginated: false, auth: true },
  radarEvents: { operationId: "listRadarEvents", path: "/radar/events", pathParams: [], query: ["kinds","minSeverity","coin","from","since","to","limit","cursor","fields","format"], paginated: true, auth: true },
  securityIncidents: { operationId: "listSecurityIncidents", path: "/security/incidents", pathParams: [], query: ["origin","type","chain","minSeverity","limit","cursor","fields","format"], paginated: true, auth: true },
  securityWallets: { operationId: "listSecurityWallets", path: "/security/wallets", pathParams: [], query: ["category","network","source","q","movedDays","limit","cursor","fields","format"], paginated: true, auth: true },
  reports: { operationId: "listReports", path: "/reports", pathParams: [], query: ["from","to","coin","limit","cursor"], paginated: true, auth: true },
  report: { operationId: "getReport", path: "/reports/{date}", pathParams: ["date"], query: [], paginated: false, auth: true },
  securityWallet: { operationId: "getSecurityWallet", path: "/security/wallets/{address}", pathParams: ["address"], query: ["limit"], paginated: false, auth: true },
  movements: { operationId: "listMovements", path: "/movements", pathParams: [], query: ["type","chain","asset","minUsd","labelled","address","from","since","to","limit","cursor","fields","format"], paginated: true, auth: true },
  exchangeFlows: { operationId: "getExchangeFlows", path: "/exchange-flows", pathParams: [], query: ["hours","from","exchange","asset"], paginated: false, auth: true },
  stats: { operationId: "getStats", path: "/stats", pathParams: [], query: [], paginated: false, auth: true },
  me: { operationId: "getMe", path: "/me", pathParams: [], query: [], paginated: false, auth: true },
  prices: { operationId: "getPrices", path: "/prices", pathParams: [], query: ["coin","fields","format"], paginated: false, auth: true },
  spotPerpFlow: { operationId: "getSpotPerpFlow", path: "/flow/{coin}/spot-perp", pathParams: ["coin"], query: ["hours","from","stepMinutes"], paginated: false, auth: true },
  basis: { operationId: "getBasis", path: "/markets/{coin}/basis", pathParams: ["coin"], query: ["hours","from","to","tf"], paginated: false, auth: true },
  whalesVsCrowd: { operationId: "getWhalesVsCrowd", path: "/cohorts/{coin}/whales-vs-crowd", pathParams: ["coin"], query: ["hours","from","to"], paginated: false, auth: true },
  freshWallets: { operationId: "listFreshWallets", path: "/wallets/fresh", pathParams: [], query: ["hours","from","withinHours","minUsd","limit"], paginated: false, auth: true },
  dailyPositions: { operationId: "getDailyPositions", path: "/positions/daily", pathParams: [], query: ["venue","coin","days","limit"], paginated: false, auth: true },
  insuranceFund: { operationId: "getInsuranceFund", path: "/insurance-fund/{venue}", pathParams: ["venue"], query: ["asset","from","to","limit"], paginated: false, auth: true },
  dexMarkets: { operationId: "getDexMarkets", path: "/dex-markets/{venue}", pathParams: ["venue"], query: ["coin","hours"], paginated: false, auth: true },
  spreads: { operationId: "getSpreads", path: "/spreads", pathParams: [], query: ["coin","venue","minGapBps","minSizeUsd","quote","sort","check","limit"], paginated: false, auth: true },
  adl: { operationId: "listAdlEvents", path: "/adl", pathParams: [], query: ["venue","coin","side","minUsd","from","to","limit","cursor","fields","format"], paginated: true, auth: true },
  adlRisk: { operationId: "getAdlRisk", path: "/adl/risk", pathParams: [], query: ["venue","coin","symbol","from","to","limit"], paginated: false, auth: true },
  spreadHistory: { operationId: "getSpreadHistory", path: "/spreads/{coin}/history", pathParams: ["coin"], query: ["a","b","hours","from","to","fields","format"], paginated: false, auth: true },
  status: { operationId: "getStatus", path: "/status", pathParams: [], query: [], paginated: false, auth: false },
} as const

export type OperationName = keyof typeof OPERATIONS

/** Query parameter type per operation (the client derives paginate() parameters from it). */
export interface OperationParams {
  markets: MarketsParams
  marketHistory: MarketHistoryParams
  funding: FundingParams
  fundingHeatmap: FundingHeatmapParams
  openInterest: OpenInterestParams
  coins: CoinsParams
  longShort: LongShortParams
  longShortHistory: LongShortHistoryParams
  liquidations: LiquidationsParams
  liquidationSummary: LiquidationSummaryParams
  liquidationsByPrice: LiquidationsByPriceParams
  liqmap: LiqmapParams
  liquidationPressure: LiquidationPressureParams
  candles: CandlesParams
  spotPairs: SpotPairsParams
  spotPairHistory: SpotPairHistoryParams
  heatmap: HeatmapParams
  heatmapOpenInterest: HeatmapOpenInterestParams
  heatmapWallets: HeatmapWalletsParams
  marketStress: MarketStressParams
  marketConcentration: MarketConcentrationParams
  vaults: VaultsParams
  hyperliquidProtocol: HyperliquidProtocolParams
  contextWindows: ContextWindowsParams
  correlation: CorrelationParams
  scoreboard: ScoreboardParams
  clusterObservations: ClusterObservationsParams
  topPositions: TopPositionsParams
  whales: WhalesParams
  whaleFeed: WhaleFeedParams
  wallet: WalletParams
  walletActivity: WalletActivityParams
  walletHistory: WalletHistoryParams
  whaleStops: WhaleStopsParams
  whaleStopsHistory: WhaleStopsHistoryParams
  whaleOrderHistory: WhaleOrderHistoryParams
  traders: TradersParams
  traderHistory: TraderHistoryParams
  cohorts: CohortsParams
  smartMoney: SmartMoneyParams
  orderbook: OrderbookParams
  orderbookDepth: OrderbookDepthParams
  flow: FlowParams
  tape: TapeParams
  trades: TradesParams
  tradeCandles: TradeCandlesParams
  screener: ScreenerParams
  predictedFunding: PredictedFundingParams
  predictedFundingHistory: PredictedFundingHistoryParams
  fundingIntervalChanges: FundingIntervalChangesParams
  fundingSpreads: FundingSpreadsParams
  sentiment: SentimentParams
  radarEvents: RadarEventsParams
  securityIncidents: SecurityIncidentsParams
  securityWallets: SecurityWalletsParams
  reports: ReportsParams
  report: ReportParams
  securityWallet: SecurityWalletParams
  movements: MovementsParams
  exchangeFlows: ExchangeFlowsParams
  stats: StatsParams
  me: MeParams
  prices: PricesParams
  spotPerpFlow: SpotPerpFlowParams
  basis: BasisParams
  whalesVsCrowd: WhalesVsCrowdParams
  freshWallets: FreshWalletsParams
  dailyPositions: DailyPositionsParams
  insuranceFund: InsuranceFundParams
  dexMarkets: DexMarketsParams
  spreads: SpreadsParams
  adl: AdlParams
  adlRisk: AdlRiskParams
  spreadHistory: SpreadHistoryParams
}

/** Response type per operation. */
export interface OperationResponses {
  markets: MarketsResponse
  marketHistory: MarketHistoryResponse
  funding: FundingResponse
  fundingHeatmap: FundingHeatmapResponse
  openInterest: OpenInterestResponse
  coins: CoinsResponse
  longShort: LongShortResponse
  longShortHistory: LongShortHistoryResponse
  liquidations: LiquidationsResponse
  liquidationSummary: LiquidationSummaryResponse
  liquidationsByPrice: LiquidationsByPriceResponse
  liqmap: LiqMapResponse
  liquidationPressure: LiquidationPressureResponse
  candles: CandlesResponse
  spotPairs: SpotPairsResponse
  spotPairHistory: SpotPairHistoryResponse
  heatmap: HeatmapResponse
  heatmapOpenInterest: HeatmapOpenInterestResponse
  heatmapWallets: HeatmapWalletsResponse
  marketStress: MarketStressResponse
  marketConcentration: MarketConcentrationResponse
  vaults: VaultsResponse
  hyperliquidProtocol: HyperliquidProtocolResponse
  contextWindows: ContextWindowsResponse
  correlation: CorrelationResponse
  scoreboard: ScoreboardResponse
  clusterObservations: ClusterObservationsResponse
  topPositions: TopPositionsResponse
  whales: WhalesResponse
  whaleFeed: WhaleFeedResponse
  wallet: WalletResponse
  walletActivity: WalletActivityResponse
  walletHistory: WalletHistoryResponse
  whaleStops: WhaleStopsResponse
  whaleStopsHistory: WhaleStopsHistoryResponse
  whaleOrderHistory: WhaleOrdersHistoryResponse
  traders: TradersResponse
  traderHistory: TraderHistoryResponse
  cohorts: CohortsResponse
  smartMoney: SmartMoneyResponse
  orderbook: OrderbookResponse
  orderbookDepth: OrderbookDepthResponse
  flow: FlowResponse
  tape: TapeResponse
  trades: TradesResponse
  tradeCandles: TradeCandlesResponse
  screener: ScreenerResponse
  predictedFunding: PredictedFundingResponse
  predictedFundingHistory: PredictedFundingHistoryResponse
  fundingIntervalChanges: FundingIntervalChangesResponse
  fundingSpreads: FundingSpreadsResponse
  sentiment: SentimentResponse
  radarEvents: RadarEventsResponse
  securityIncidents: SecurityIncidentsResponse
  securityWallets: SecurityWalletsResponse
  reports: ReportsResponse
  report: ReportResponse
  securityWallet: SecurityWalletResponse
  movements: MovementsResponse
  exchangeFlows: ExchangeFlowsResponse
  stats: StatsResponse
  me: MeResponse
  prices: PricesResponse
  spotPerpFlow: SpotPerpResponse
  basis: BasisResponse
  whalesVsCrowd: WhalesVsCrowdResponse
  freshWallets: FreshWalletsResponse
  dailyPositions: PositionsDailyResponse
  insuranceFund: InsuranceFundResponse
  dexMarkets: DexMarketsResponse
  spreads: SpreadsResponse
  adl: AdlResponse
  adlRisk: AdlRiskResponse
  spreadHistory: SpreadHistoryResponse
  status: StatusResponse
}
