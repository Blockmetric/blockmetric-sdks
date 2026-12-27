import { DEFAULT_BASE_URL, FREE_KEY_LIMITS, KEYLESS_DEFAULTS, PUBLIC_LIMITS } from './config.gen.js'
import { BlockmetricError, errorFromCode } from './errors.js'
import { SseParser } from './sse.js'
import type {
  CandlesParams,
  CoinsParams,
  SpotPairsParams,
  CohortsParams,
  EventEnvelope,
  FundingParams,
  FundingHeatmapParams,
  HeatmapParams,
  HeatmapOpenInterestParams,
  HeatmapWalletsParams,
  Market,
  ScoreboardParams,
  ClusterObservationsParams,
  VaultsParams,
  HyperliquidProtocolParams,
  CorrelationParams,
  LiqmapParams,
  LiquidationSummaryParams,
  LiquidationsByPriceParams,
  LiquidationsParams,
  LongShortHistoryParams,
  LongShortParams,
  MarketsParams,
  MarketHistoryParams,
  MarketStressParams,
  MarketConcentrationParams,
  MeParams,
  OpenInterestParams,
  OperationName,
  OperationParams,
  OrderbookParams,
  FlowParams,
  TapeParams,
  TradesParams,
  TradeCandlesParams,
  OrderbookDepthParams,
  ScreenerParams,
  LiquidationPressureParams,
  PredictedFundingParams,
  PredictedFundingHistoryParams,
  FundingIntervalChangesParams,
  PricesParams,
  FundingSpreadsParams,
  SentimentParams,
  OperationResponses,
  RadarEventsParams,
  SecurityIncidentsParams,
  ReportsParams,
  AdlParams,
  AdlRiskParams,
  SecurityWalletParams,
  SecurityWalletsParams,
  MovementsParams,
  ExchangeFlowsParams,
  SmartMoneyParams,
  StatsParams,
  StreamChannelName,
  StreamParams,
  TapePrint,
  TopPositionsParams,
  TradersParams,
  WalletActivityParams,
  WalletHistoryParams,
  WalletParams,
  WhaleFeedParams,
  WhaleStopsParams,
  WhaleStopsHistoryParams,
  WhaleOrderHistoryParams,
  TraderHistoryParams,
  ContextWindowsParams,
  SpotPairHistoryParams,
  WhalesParams,
  BasisParams,
  DailyPositionsParams,
  DexMarketsParams,
  SpreadsParams,
  SpreadHistoryParams,
  BboQuote,
  InsuranceFundParams,
  FreshWalletsParams,
  SpotPerpFlowParams,
  WhalesVsCrowdParams,
} from './types.gen.js'
import { API_VERSION, OPERATIONS } from './types.gen.js'
import { webhooks } from './webhooks.js'

/** Version of this SDK (semver; also in package.json and the User-Agent). */
export const SDK_VERSION = '0.9.0'

/** Header of keyless public access: sent with the value "public" instead of a key. */
export const PUBLIC_ACCESS_HEADER = 'X-Blockmetric-Access'
/** Where a free key is created. */
export const KEY_URL = 'https://blockmetric.io/account/api'
/** Retries per call are capped here, whatever maxRetries says. */
export const MAX_RETRIES_CAP = 10

const int = (n: number) => n.toLocaleString('en-US')
const span = (days: number) => (days === 1 ? '24 h' : `${days} days`)
/** "10 requests per minute, 25 per day per IP address, 24 h of history": the keyless limits in words. */
const KEYLESS_TEXT = `${int(PUBLIC_LIMITS.perMinute)} requests per minute, ${int(PUBLIC_LIMITS.perDay)} per day per IP address, ${span(PUBLIC_LIMITS.historyDays)} of history`
const FREE_KEY_TEXT = `${int(FREE_KEY_LIMITS.perMinute)} requests per minute, ${int(FREE_KEY_LIMITS.perDay)} per day, ${span(FREE_KEY_LIMITS.historyDays)} of history`
const GET_KEY_TEXT = `Create a free key on ${KEY_URL} (${FREE_KEY_TEXT}) and pass { apiKey } or set BLOCKMETRIC_API_KEY.`

export interface ClientOptions {
  /** API key (bm_live_…). Default: the BLOCKMETRIC_API_KEY environment variable (Node, Deno, Bun). Without a key the client uses keyless access (see publicAccess). */
  apiKey?: string
  /**
   * Keyless public access (header X-Blockmetric-Access: public) when no key is set: free-tier data with the limits in
   * PUBLIC_LIMITS per IP address. Default: on, with a one-time hint on stderr. `true` = on without that hint; `false` =
   * a key is required (every call without one throws `unauthorized` before any request, as up to 0.5.0). A key always wins.
   */
  publicAccess?: boolean
  /** Keyless mode only: requests per minute the client sends at most (default KEYLESS_DEFAULTS.requestsPerMinute, one under the server's limit; values above the server's limit are lowered to it). Further calls wait. */
  keylessRequestsPerMinute?: number
  /** e.g. https://api.blockmetric.io/v1. Default: BLOCKMETRIC_BASE_URL, else the production URL built into the published package. */
  baseUrl?: string
  /** Per-attempt timeout in ms (default 30 000). */
  timeoutMs?: number
  /** Retries on 429, 5xx, timeouts and network errors (default 3, at most MAX_RETRIES_CAP), exponential backoff with jitter. Retry-After is honoured up to maxRetryDelayMs. A 4xx other than 429 is never retried. */
  maxRetries?: number
  /** Longest wait for one retry (default 60 000 ms). A longer Retry-After (daily limit) fails immediately. */
  maxRetryDelayMs?: number
  /** Longest total wait of all retries of one call (default 120 000 ms); the call fails with the last error beyond it. */
  maxRetryTotalMs?: number
  /** Keep the last body per URL (up to 200 URLs, least recently used dropped) and revalidate with If-None-Match (304 = served from memory). Default false. */
  etagCache?: boolean
  /** Your app, prepended to the User-Agent (e.g. "liq-alerts/1.2 (+https://example.com)"): helps support find your requests. */
  userAgent?: string
  /** Called before every retry (logging, metrics). */
  onRetry?: (info: { attempt: number; delayMs: number; error: BlockmetricError; url: string }) => void
  /** Called for every entry of `meta.warnings` (e.g. a clamped limit or an ignored parameter). Default: ignored (keyless mode prints a history cut once, see hints). */
  onWarning?: (warning: unknown, info: { url: string; requestId: string | null }) => void
  /** Keyless mode: one-time hints (no key in use, requests being paced, history cut, page cap reached). Default true: each kind once per process on stderr. */
  hints?: boolean
  /** Receives the hints instead of stderr (each kind once per client). */
  onHint?: (message: string, kind: HintKind) => void
  /** Custom fetch (tests, proxies). Default: globalThis.fetch. */
  fetch?: typeof fetch
}

/** Kinds of keyless hints: no key in use, the limiter is pacing calls, the history window cut a request, pages() stopped at its cap. */
export type HintKind = 'keyless' | 'pacing' | 'history' | 'pages'

/** One entry of `meta.warnings`. */
export interface ApiWarning {
  code: string
  param?: string
  message?: string
  requested?: string | number
  applied?: string | number
}

export interface RequestOptions {
  signal?: AbortSignal
  timeoutMs?: number
  maxRetries?: number
}

export interface RateLimit {
  /** Requests allowed per minute. */
  limit: number | null
  /** Requests left in the current minute. */
  remaining: number | null
  /** Unix seconds when the minute window ends. */
  reset: number | null
  /** Requests allowed per UTC day (X-RateLimit-Limit-Day); null when the server does not send it. */
  limitDay: number | null
  /** Requests left today (X-RateLimit-Remaining-Day). */
  remainingDay: number | null
  /** Unix seconds when the daily window ends (X-RateLimit-Reset-Day). */
  resetDay: number | null
  /** true when this request was billed as overage (X-Blockmetric-Overage: billed). */
  overage: boolean
}

/** HTTP details of the response a result came from (non-enumerable, so JSON.stringify(result) stays clean). */
export interface ResponseInfo {
  status: number
  requestId: string | null
  rateLimit: RateLimit
  etag: string | null
  /** True when the body came from the ETag cache after a 304. */
  notModified: boolean
  /** Deprecation / Sunset headers, when the endpoint or a parameter is deprecated. */
  deprecation: string | null
  sunset: string | null
  /** API contract version that answered (X-Blockmetric-Api-Version), when sent. */
  apiVersion: string | null
  /** Expiry of the key (X-Blockmetric-Key-Expires), sent when it expires soon. */
  keyExpiresAt: string | null
  /** Every response header, lower-case names. */
  headers: Record<string, string>
  /** True when the request went out without a key (keyless public access). */
  keyless: boolean
  /** `meta.warnings` of the answer ([] when it was served exactly as asked): e.g. code "history" when the window was cut to the plan's (keyless: PUBLIC_LIMITS.historyDays). */
  warnings: ApiWarning[]
  /** `meta.access.historyDays`: days of history this caller may read; null when the answer carries none. */
  historyDays: number | null
}

export type WithResponse<T> = T & { readonly lastResponse: ResponseInfo }

/** A row list as CSV or NDJSON (`text()`, API 1.24.0): the body, the next page and the HTTP details. */
export interface TextResult {
  text: string
  /** X-Blockmetric-Next-Cursor: pass it as `cursor` for the next page; null on the last page. */
  nextCursor: string | null
  /** Every header (x-blockmetric-updated-at, -warnings, -restricted, -license carry the JSON format's meta). */
  lastResponse: ResponseInfo
}

/** Operations that answer as CSV / NDJSON too (their query takes `format`). */
/** Query of text(): the operation's parameters, format limited to the text formats. */
export type TextParams<N extends TextName> = (N extends keyof OperationParams ? Omit<OperationParams[N], 'format'> : Record<string, never>) & { format?: 'csv' | 'ndjson' }
export type TextName = { [K in OperationName]: 'format' extends (typeof OPERATIONS)[K]['query'][number] ? K : never }[OperationName]

type Query = Record<string, string | number | boolean | Date | readonly string[] | null | undefined>

type PaginatedName = { [K in OperationName]: (typeof OPERATIONS)[K]['paginated'] extends true ? K : never }[OperationName]
/** Feeds that are ordered newest first and carry an `id` per item: the ones `follow()` can poll for new items. */
export type FollowName = Extract<PaginatedName, 'liquidations' | 'whaleFeed' | 'radarEvents' | 'tape' | 'movements'>
/** A page's items: `data` itself, or `data.rows` for the trader leaderboard. */
type ItemOf<N extends OperationName> = OperationResponses[N] extends { data: (infer I)[] } ? I : OperationResponses[N] extends { data: { rows: (infer R)[] } } ? R : never
type ParamsOf<N extends PaginatedName> = N extends keyof OperationParams ? OperationParams[N] : never

/** Most URLs the ETag cache keeps (least recently used are dropped; cursor URLs are new on every page). */
const ETAG_CACHE_MAX = 200

export interface StreamOptions {
  signal?: AbortSignal
  /**
   * Resume after this id: a number or the envelope id ("evt_<id>", "liq_<id>", "tape_<id>"); with several channels the
   * SSE id of the last frame ("evt_<id>,liq_<id>"). Ignored on channel markets and prices: they are a state and every
   * connection starts with a full snapshot.
   */
  lastEventId?: string | number
  /** Called once per connection with the server's `ready` frame. */
  onReady?: (info: unknown) => void
  /** Called when items after lastEventId are outside the resume window: backfill with radarEvents(), liquidations({ after }) or tape({ after }). */
  onGap?: (info: { lastEventId: string | null; message: string }) => void
  /** Called before each reconnect. */
  onReconnect?: (info: { attempt: number; delayMs: number; reason: string }) => void
  /** Reconnect after drops / max_duration (default true). */
  reconnect?: boolean
  /** Reconnect when no byte (event or the 15 s heartbeat) arrived for this long (default 45 000 ms). */
  idleTimeoutMs?: number
}

/** Channels of GET /stream. */
export type StreamChannel = StreamChannelName
/** A market that left a state channel (markets, prices). */
export interface RemovedMarket {
  venue: string
  coin: string
}
/** channel=liquidations: one single liquidation as it is stored (`id` "liq_<id>"). */
export interface LiquidationFrame {
  id: string
  type: 'liquidation'
  created: number
  createdAt?: string
  data: {
    ts: string
    venue: string
    coin: string
    side: 'long' | 'short' | null
    price: number | null
    qty: number | null
    usd: number | null
    /** "live" for venues streamed live, "archive" for Hyperliquid (arrives with the fill record, about 1 to 2 hours late). */
    feed: 'live' | 'archive'
    /** Age of ts in seconds when the frame was built. */
    ageSec: number
    /** The liquidation id (the number in "liq_<id>"). */
    id?: number
    /**
     * Only with `provisional: 'include'` (API 1.67.0): true for a provisional Hyperliquid liquidation detected from the
     * trades, false on every other frame. A provisional row is followed by one frame with the same id that carries only
     * id, venue, coin, provisional: false and either `confirmed: true` + `exactId` (the exact row is a frame of its own)
     * or `retracted: true`.
     */
    provisional?: boolean
    confirmed?: true
    exactId?: number | null
    retracted?: true
  }
}
/** channel=markets: a snapshot on connect (replace your state), then updates with the changed markets only. */
export interface MarketsFrame {
  id: string
  type: 'markets.snapshot' | 'markets.update'
  created: number
  createdAt?: string
  data: { count: number; markets: (Market & { ageSec?: number })[]; removed?: RemovedMarket[] }
}
/** One market of channel=prices: the latest trade. */
export interface StreamPrice {
  coin: string
  venue: 'hyperliquid'
  /** Price of the latest trade. */
  price: number
  /** Time of that trade (ISO 8601). */
  ts: string
  /** Age of ts in seconds when the frame was built. */
  ageSec: number
}
/** channel=prices: a snapshot on connect (replace your state), then up to one update per second with the markets that traded. */
export interface PricesFrame {
  id: string
  type: 'prices.snapshot' | 'prices.update'
  created: number
  createdAt?: string
  /** feed "live" while the live hand-over is refreshed, "stale" after 20 s without a refresh (prices are then the last trades received). */
  data: { feed: 'live' | 'stale'; count: number; prices: StreamPrice[]; removed?: RemovedMarket[] }
}
/** channel=tape: one large taker print (`id` "tape_<id>"; resume with lastEventId). */
export interface TapeFrame {
  id: string
  type: 'trade'
  created: number
  createdAt?: string
  data: TapePrint & { ageSec: number }
}
/** One quote of channel=bbo (API 1.77.0): the best bid and offer with size of one market on one venue, as GET /orderbook data.bbo. */
export type StreamBboQuote = BboQuote & { coin: string }
/** channel=bbo (API 1.77.0): a snapshot on connect (replace your state), then up to one update per second with the quotes that changed and the ones that left. */
export interface BboFrame {
  id: string
  type: 'bbo.snapshot' | 'bbo.update'
  created: number
  createdAt?: string
  /** feed "live" while the order-flow hand-over is refreshed, "stale" when it is older than its age limit (no quote is served then). */
  data: { feed: 'live' | 'stale'; count: number; quotes: StreamBboQuote[]; removed?: { coin: string; venue: string }[] }
}
/** What stream() yields per channel. */
export interface StreamFrames {
  events: EventEnvelope
  liquidations: LiquidationFrame
  markets: MarketsFrame
  prices: PricesFrame
  tape: TapeFrame
  bbo: BboFrame
}
/**
 * The frame type of a channel (events when the channel is left out). A list of channels on one connection (API 1.71.0)
 * yields the frames of those channels, each with `channel` naming it.
 */
export type StreamFrameOf<C extends StreamChannel | readonly StreamChannel[] | undefined> = C extends readonly (infer X)[]
  ? X extends StreamChannel
    ? StreamFrames[X] & { channel: X }
    : never
  : StreamFrames[C extends StreamChannel ? C : 'events']

/** One state of livePrices(): every market's latest trade after a frame of channel=prices. */
export interface LivePrices {
  /** Latest trade per market, keyed by coin (BTC, xyz:TSLA). A fresh object on every yield. */
  prices: Record<string, StreamPrice>
  /** "live" while the live hand-over is refreshed, "stale" after 20 s without a refresh. */
  feed: 'live' | 'stale'
  /** true when this frame was a snapshot (the whole state was replaced: on connect and after every reconnect). */
  snapshot: boolean
  /** Markets that traded in this frame (on a snapshot: every market). */
  changed: StreamPrice[]
  /** Markets that left in this frame (no trade for 10 minutes). */
  removed: RemovedMarket[]
  /** Server time of the frame (ISO 8601), when sent. */
  createdAt: string | null
}

export interface LivePricesParams {
  /** One coin or up to 20 (comma-separated or an array); default every Hyperliquid market with a live price. */
  coin?: string | string[]
}

export interface FollowOptions extends RequestOptions {
  /** Poll interval in ms (default 15 000; at least 1 000). Mind the per-minute limit of your plan. Keyless mode: default and minimum from KEYLESS_DEFAULTS (followIntervalSeconds, followMinIntervalSeconds). */
  intervalMs?: number
  /** Also yield the items of the first poll (default false: only what arrives after the call). */
  backfill?: boolean
  /** Pages read per poll to catch up after a burst (default 5; keyless mode: 1). */
  maxPagesPerPoll?: number
  /** A poll failed with a retryable error (after the client's own retries); the loop goes on. Other errors end it. */
  onError?: (error: BlockmetricError) => void
  /** More new items arrived than maxPagesPerPoll pages hold: some were skipped; backfill with paginate(). */
  onGap?: (info: { pages: number }) => void
}

const env = (name: string): string | undefined => {
  const g = globalThis as { process?: { env?: Record<string, string | undefined> }; Deno?: { env?: { get(n: string): string | undefined } } }
  try {
    return g.process?.env?.[name] || g.Deno?.env?.get(name) || undefined
  } catch {
    return undefined
  }
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason)
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    const onAbort = () => {
      clearTimeout(t)
      reject(signal!.reason)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })

/** Exponential backoff with ±25 % jitter: 0.5 s, 1 s, 2 s, 4 s, then 8 s. */
const backoff = (attempt: number) => Math.min(8_000, 500 * 2 ** attempt) * (0.75 + Math.random() * 0.5)

/** Up to 250 ms on top of a Retry-After, so clients that were limited together do not come back together. */
const afterJitter = () => Math.random() * 250

/** Seconds until the next 00:00 UTC (the daily limits reset then). */
export const secondsToUtcMidnight = (now = Date.now()): number => Math.max(1, Math.ceil((Math.floor(now / 86_400_000) * 86_400_000 + 86_400_000 - now) / 1000))

/**
 * follow() after a used-up day: no further request until the reset the server gave (Retry-After of
 * the 429 daily_limit_exceeded, else the next 00:00 UTC), plus up to 5 minutes, so the clients of one day do not all
 * come back in the first second after midnight.
 */
export function dayLimitPauseMs(e: { retryAfter: number | null }, now = Date.now(), rnd: () => number = Math.random): number {
  return (e.retryAfter ?? secondsToUtcMidnight(now)) * 1000 + rnd() * 300_000
}

/**
 * Stream reconnects wait between once and twice the server's `retry:` / Retry-After (never shorter), so
 * streams dropped in the same moment spread over the whole interval.
 */
export const reconnectJitter = (ms: number, rnd: () => number = Math.random) => ms * (1 + rnd())

/** A `bye` after which the next connect starts without backoff: the planned ends (hour reached, server restart). */
export const PLANNED_BYE_REASONS: readonly string[] = ['max_duration', 'restart']

/**
 * Rolling window: at most `max` requests start in any `windowMs`. The server counts fixed minute windows, so a client
 * that keeps to `max` in every rolling minute can never exceed `max` in one of the server's. reserve() books the next
 * free start and returns how long to wait for it; hold() delays every later start (the server said the window is used up).
 */
export class RollingLimiter {
  private starts: number[] = []
  private holdUntil = 0
  constructor(
    readonly max: number,
    readonly windowMs = 60_000,
    private readonly now: () => number = Date.now,
  ) {}
  reserve(): number {
    const t = this.now()
    while (this.starts.length && this.starts[0]! <= t - this.windowMs) this.starts.shift()
    let at = Math.max(t, this.holdUntil)
    if (this.starts.length >= this.max) at = Math.max(at, this.starts[this.starts.length - this.max]! + this.windowMs)
    this.starts.push(at)
    return at - t
  }
  hold(until: number): void {
    this.holdUntil = Math.max(this.holdUntil, until)
  }
}

const hintedOnStderr = new Set<string>()
/** Test hook: lets the default stderr hints print again. */
export const resetHints = (): void => hintedOnStderr.clear()

const num = (v: string | null) => (v !== null && v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)

/** Retry-After as seconds: delta-seconds or an HTTP date (RFC 9110 §10.2.3). */
export function retryAfterSeconds(v: string | null, now = Date.now()): number | null {
  if (v === null) return null
  const s = v.trim()
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s)
  const t = Date.parse(s)
  return Number.isFinite(t) ? Math.max(0, Math.ceil((t - now) / 1000)) : null
}

function encodeQuery(q: Query): string {
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (v === undefined || v === null || v === '') continue
    sp.set(k, Array.isArray(v) ? v.join(',') : queryValue(v as string | number | boolean | Date))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

/**
 * One query value as text: a Date becomes its ISO 8601 time in UTC (time parameters take Date, ISO text, a
 * plain date or Unix time since API 1.78.0); everything else as String() did before. An invalid Date throws here instead
 * of sending "Invalid Date" to the API.
 */
export function queryValue(v: string | number | boolean | Date): string {
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) throw new RangeError('blockmetric: an invalid Date was passed as a time parameter')
    return v.toISOString()
  }
  return String(v)
}

const headerMap = (h: Headers): Record<string, string> => {
  const out: Record<string, string> = {}
  h.forEach((v, k) => (out[k.toLowerCase()] = v))
  return out
}

/**
 * Seconds to wait after a 429 / 503: Retry-After, else what the rate-limit headers of a 429 say (X-RateLimit-Reset of
 * a used-up minute, or the first used-up window of the RateLimit header, `"minute";r=0;t=12`).
 */
export function waitSeconds(status: number, h: { get(name: string): string | null }, now = Date.now()): number | null {
  const after = retryAfterSeconds(h.get('retry-after'), now)
  if (after !== null || status !== 429) return after
  const reset = num(h.get('x-ratelimit-reset'))
  if (num(h.get('x-ratelimit-remaining')) === 0 && reset !== null) return Math.max(0, Math.ceil(reset - now / 1000))
  for (const part of (h.get('ratelimit') ?? '').split(',')) {
    const r = /;\s*r=(\d+)/.exec(part)
    const t = /;\s*t=(\d+)/.exec(part)
    if (r && t && Number(r[1]) === 0) return Number(t[1])
  }
  return null
}

function responseInfo(res: Response): ResponseInfo {
  const h = res.headers
  return {
    status: res.status,
    requestId: h.get('x-request-id'),
    rateLimit: {
      limit: num(h.get('x-ratelimit-limit')),
      remaining: num(h.get('x-ratelimit-remaining')),
      reset: num(h.get('x-ratelimit-reset')),
      limitDay: num(h.get('x-ratelimit-limit-day')),
      remainingDay: num(h.get('x-ratelimit-remaining-day')),
      resetDay: num(h.get('x-ratelimit-reset-day')),
      overage: (h.get('x-blockmetric-overage') ?? '').toLowerCase() === 'billed',
    },
    etag: h.get('etag'),
    notModified: false,
    deprecation: h.get('deprecation'),
    sunset: h.get('sunset'),
    apiVersion: h.get('x-blockmetric-api-version'),
    keyExpiresAt: h.get('x-blockmetric-key-expires'),
    headers: headerMap(h),
    keyless: false,
    warnings: [],
    historyDays: null,
  }
}

type ApiErrorBody = { error?: { code?: string; message?: string; doc_url?: string; request_id?: string; param?: string; retryable?: boolean } } | null

function apiError(status: number, body: ApiErrorBody, headers: Headers): BlockmetricError {
  const e = body?.error
  return errorFromCode({
    code: (e?.code as BlockmetricError['code']) ?? (status >= 500 ? 'internal_error' : 'invalid_response'),
    status,
    message: e?.message ?? `HTTP ${status}`,
    requestId: e?.request_id ?? headers.get('x-request-id'),
    docUrl: e?.doc_url ?? null,
    retryAfter: waitSeconds(status, headers),
    param: typeof e?.param === 'string' ? e.param : null,
    retryable: typeof e?.retryable === 'boolean' ? e.retryable : null,
  })
}

const idOf = (item: unknown): string | null => {
  const id = (item as { id?: unknown } | null)?.id
  return typeof id === 'number' || typeof id === 'string' ? String(id) : null
}

/**
 * Blockmetric API client. Zero dependencies, runs wherever fetch exists (Node 18+, Deno, Bun, browsers, but keep keys
 * on servers). Every method resolves to the API envelope `{ data, meta }` with `lastResponse` attached.
 */
export class Blockmetric {
  readonly baseUrl: string
  private readonly apiKey: string | undefined
  private readonly timeoutMs: number
  private readonly maxRetries: number
  private readonly maxRetryDelayMs: number
  private readonly fetchImpl: typeof fetch
  private readonly cache: Map<string, { etag: string; body: unknown }> | null
  private readonly userAgent: string
  private readonly onRetry: ClientOptions['onRetry']
  private readonly onWarning: ClientOptions['onWarning']
  private readonly maxRetryTotalMs: number
  /** True when this client calls without a key (keyless public access, limits in PUBLIC_LIMITS). */
  readonly keyless: boolean
  private readonly limiter: RollingLimiter | null
  private readonly hints: boolean
  private readonly onHint: ClientOptions['onHint']
  private readonly hinted = new Set<string>()
  /** Keyless: the day's requests are used up until this time (ms); calls fail locally instead of asking the server again. */
  private dayUsedUpUntil = 0
  private dayUsedUpMessage = ''
  private dayUsedUpCode: 'daily_limit_exceeded' | 'key_required' = 'daily_limit_exceeded'

  /** Webhook signature helpers (verify, constructEvent, sign). */
  static readonly webhooks = webhooks
  readonly webhooks = webhooks

  constructor(o: ClientOptions = {}) {
    const base = o.baseUrl ?? env('BLOCKMETRIC_BASE_URL') ?? DEFAULT_BASE_URL
    if (!base) throw errorFromCode({ code: 'config', message: 'No base URL: pass { baseUrl: "https://api.blockmetric.io/v1" } or set BLOCKMETRIC_BASE_URL.' })
    this.baseUrl = base.replace(/\/+$/, '')
    this.apiKey = o.apiKey ?? env('BLOCKMETRIC_API_KEY')
    this.timeoutMs = o.timeoutMs ?? 30_000
    this.maxRetries = Math.min(MAX_RETRIES_CAP, Math.max(0, o.maxRetries ?? 3))
    this.maxRetryDelayMs = o.maxRetryDelayMs ?? 60_000
    this.maxRetryTotalMs = o.maxRetryTotalMs ?? 120_000
    this.keyless = !this.apiKey && o.publicAccess !== false
    const perMinute = Math.min(PUBLIC_LIMITS.perMinute, Math.max(1, Math.floor(o.keylessRequestsPerMinute ?? KEYLESS_DEFAULTS.requestsPerMinute)))
    this.limiter = this.keyless ? new RollingLimiter(perMinute) : null
    this.hints = o.hints !== false
    this.onHint = o.onHint
    this.cache = o.etagCache ? new Map() : null
    const runtime = (globalThis as { process?: { version?: string } }).process?.version
    // The comment says whether the client runs without a key.
    this.userAgent = `${o.userAgent ? `${o.userAgent} ` : ''}blockmetric-js/${SDK_VERSION} (${this.keyless ? 'keyless; ' : ''}api ${API_VERSION}${runtime ? `; node ${runtime}` : ''})`
    this.onRetry = o.onRetry
    this.onWarning = o.onWarning
    const f = o.fetch ?? (globalThis.fetch as typeof fetch | undefined)
    if (!f) throw errorFromCode({ code: 'config', message: 'No fetch available: use Node 18+ or pass { fetch }.' })
    this.fetchImpl = f.bind(globalThis)
    // An explicit publicAccess: true needs no reminder that no key is set.
    if (o.publicAccess === true) this.hinted.add('keyless')
  }

  /** A keyless hint, each kind once: to onHint (per client) or to stderr (per process). */
  private hint(kind: HintKind, message: string): void {
    if (!this.hints || this.hinted.has(kind)) return
    this.hinted.add(kind)
    if (this.onHint) return this.onHint(message, kind)
    if (hintedOnStderr.has(kind)) return
    hintedOnStderr.add(kind)
    console.warn(`[blockmetric] ${message}`)
  }

  private noKey(): BlockmetricError {
    return errorFromCode({ code: 'unauthorized', status: 0, message: `No API key: pass { apiKey } or set BLOCKMETRIC_API_KEY (free key: ${KEY_URL}), or allow keyless access with { publicAccess: true } (${KEYLESS_TEXT}).` })
  }

  // ---- Endpoints --------------------------------------------------------------------------------------------------

  /** Latest market state of one venue (mark, funding, OI, volume); on Hyperliquid filter by type (core, hip3 or a HIP-3 asset type) and deployer (API 1.44.0). */
  markets(params: MarketsParams = {}, o?: RequestOptions) {
    return this.call('markets', {}, params, o)
  }
  /** Market history of a coin on one venue (venue: hyperliquid by default; mark, funding, open interest, on Hyperliquid also oracle, premium, impact bid / ask): tf 5m | 1h | 1d (one bucket per UTC day with `fundingHourlyMean`, API 1.92.0), optional from / to / limit, older buckets with cursor. */
  marketHistory(coin: string, params: MarketHistoryParams = {}, o?: RequestOptions) {
    return this.call('marketHistory', { coin }, params, o)
  }
  /** Liquidation stress test of a Hyperliquid coin: tracked notional reached by a fall or rise of 1, 2, 5, 10 and 20 %, per band and cumulative, with the resting order book; move (custom move in percent) and limit with Pro, Desk or Business. Arithmetic over observed positions, not a forecast. */
  marketStress(coin: string, params: MarketStressParams = {}, o?: RequestOptions) {
    return this.call('marketStress', { coin }, params, o)
  }
  /** Position concentration of a Hyperliquid coin: share of the tracked long and short notional held by the largest 1, 5 and 10 wallets, with the change over 24 hours. */
  marketConcentration(coin: string, params: MarketConcentrationParams = {}, o?: RequestOptions) {
    return this.call('marketConcentration', { coin }, params, o)
  }
  /** Cross-venue funding board: per coin the funding and open interest of every venue (byVenue); since API 1.94.0 also dYdX (its one rate per market) and GMX (open interest only, one side = half of oiStatedUsd; a pool venue has one rate per side, see dexMarkets('gmx')). */
  funding(params: FundingParams = {}, o?: RequestOptions) {
    return this.call('funding', {}, params, o)
  }
  /** Funding heatmap of one venue (API 1.52.0): the largest coins as rows, funding per UTC day (per week above 365 days) and the cumulative funding of each coin over the window; venue, days (up to the plan history), coin. */
  fundingHeatmap(params: FundingHeatmapParams = {}, o?: RequestOptions) {
    return this.call('fundingHeatmap', {}, params, o)
  }
  /** Open interest of one coin on every venue over time (API 1.52.0), hourly or daily, with the total per bucket and each venue's current share (dYdX and GMX since API 1.94.0, GMX as one side with longPlusShortUsd); tf 1h | 1d, optional from / to / limit, older buckets with cursor. */
  openInterest(coin: string, params: OpenInterestParams = {}, o?: RequestOptions) {
    return this.call('openInterest', { coin }, params, o)
  }
  /** Hyperliquid coins with market data. */
  coins(params: CoinsParams = {}, o?: RequestOptions) {
    return this.call('coins', {}, params, o)
  }
  /** Long/short positioning per coin (Hyperliquid positions + exchange account ratios); every row carries changes (API 1.93.0): per measure the ratio 4h, 24h, 7d and 30d ago and the change since (null where the history does not reach); 90d and 1y on plans with that much history (API 1.95.0). With coin and from / to / interval: the stored history of that coin, one row per bucket. */
  longShort(params: LongShortParams = {}, o?: RequestOptions) {
    return this.call('longShort', {}, params, o)
  }
  /** Long/short history of one coin (API 1.51.0), oldest first: tracked Hyperliquid positions and the account ratios of the exchanges per bucket; tf 5m | 1h | 1d, optional from / to / limit, older buckets with cursor. */
  longShortHistory(coin: string, params: LongShortHistoryParams = {}, o?: RequestOptions) {
    return this.call('longShortHistory', { coin }, params, o)
  }
  /** Liquidations feed, newest first (paginated: see paginate('liquidations'); new ones as they come: follow('liquidations')). */
  liquidations(params: LiquidationsParams = {}, o?: RequestOptions) {
    return this.call('liquidations', {}, params, o)
  }
  /** Liquidation totals of the last hours (default 24). */
  liquidationSummary(params: LiquidationSummaryParams = {}, o?: RequestOptions) {
    return this.call('liquidationSummary', {}, params, o)
  }
  /**
   * Liquidations of one coin per price step (API 1.58.0): the stored prints of every venue the API serves, longs and shorts
   * apart (USD and count), with the price now, totals and halfBand (the narrowest range holding half of the USD); optional
   * hours (default 24, up to 90 days within the plan history) or from, venue ('all' or one venue) and step ('auto' or a
   * step in USD). Binance amounts are a lower bound (at most the largest liquidation of a symbol per second is visible there).
   */
  liquidationsByPrice(coin: string, params: Omit<LiquidationsByPriceParams, 'coin'> = {}, o?: RequestOptions) {
    return this.call('liquidationsByPrice', {}, { ...params, coin }, o)
  }
  /** Current liquidation map of a coin from tracked positions; data.pressure (API 1.93.0): long against short liquidations within 1, 2, 5 and 10 % of the mark. */
  liqmap(coin: string, params: LiqmapParams = {}, o?: RequestOptions) {
    return this.call('liqmap', { coin }, params, o)
  }
  /**
   * Price candles (OHLC) of a coin: tf 5m | 15m | 1h | 4h | 1d, optional from / to / limit. `price: 'oracle'` = Hyperliquid
   * oracle price candles (no volume), `market: 'spot'` = trade candles of a Hyperliquid USDC spot pair (data.spot): `coin`
   * is then a perp coin (BTC), a spot token (PURR) or a pair key from spotPairs() (@142). Every candle carries volumeAllUsd,
   * the volume of every perpetual venue that covers the whole bucket, summed (null where none does); `volume: 'venues'`
   * adds volumeByVenue, the parts per venue (API 1.70.0).
   */
  candles(coin: string, params: CandlesParams = {}, o?: RequestOptions) {
    return this.call('candles', { coin }, params, o)
  }
  /** Every Hyperliquid USDC spot pair candles({ market: 'spot' }) serves: key, token names, 24h volume, live. */
  spotPairs(params: SpotPairsParams = {}, o?: RequestOptions) {
    return this.call('spotPairs', {}, params, o)
  }
  /** Our readings of one Hyperliquid spot pair: mark, mid, 24h volume and supply every 5 minutes (API 1.100.0). */
  spotPairHistory(pair: string, params: SpotPairHistoryParams = {}, o?: RequestOptions) {
    return this.call('spotPairHistory', { pair }, params, o)
  }
  /**
   * Liquidation heatmap over time (price × time grid of USD). Pass `tf` (e.g. "15m") for exact columns and
   * `cells: 'sides'` for the long and short grids only (about half the payload; `cells`, their sum, then comes empty).
   * `from` / `to` set the window; `heatmapClusters()` finds the largest clusters.
   */
  heatmap(coin: string, params: HeatmapParams = {}, o?: RequestOptions) {
    return this.call('heatmap', { coin }, params, o)
  }
  /** Open interest added and removed on the exchanges per price band (5-minute steps of their published open interest; no leverage assumed). `venue`: all (the exchanges, default) or one venue such as `hyperliquid` or `gate` (API 1.89.0). */
  heatmapOpenInterest(coin: string, params: HeatmapOpenInterestParams = {}, o?: RequestOptions) {
    return this.call('heatmapOpenInterest', { coin }, params, o)
  }
  /** Tracked wallets with their liquidation price in a band now: lo + hi, price, or clusters (default 3 levels above and below). */
  heatmapWallets(coin: string, params: HeatmapWalletsParams = {}, o?: RequestOptions) {
    return this.call('heatmapWallets', { coin }, params, o)
  }
  /** Cluster scoreboard: how often big liquidation clusters were reached (with coin: the clusters now and similar past ones). */
  scoreboard(params: ScoreboardParams = {}, o?: RequestOptions) {
    return this.call('scoreboard', {}, params, o)
  }
  /** Single cluster observations with their outcome for one horizon, newest first (every key and keyless access: the newest 200 observations; older ones and CSV with Desk or Business; pages: paginate('clusterObservations')). */
  clusterObservations(params: ClusterObservationsParams = {}, o?: RequestOptions) {
    return this.call('clusterObservations', {}, params, o)
  }
  /** Hyperliquid vaults by TVL, APR, PnL, followers or age (Free: the 25 largest by TVL). */
  vaults(params: VaultsParams = {}, o?: RequestOptions) {
    return this.call('vaults', {}, params, o)
  }
  /** Hyperliquid protocol state: Assistance Fund buybacks, HYPE supply and HLP. */
  hyperliquidProtocol(params: HyperliquidProtocolParams = {}, o?: RequestOptions) {
    return this.call('hyperliquidProtocol', {}, params, o)
  }
  /** Hyperliquid market context second by second from 10 minutes before to 10 minutes after large events (API 1.100.0). */
  contextWindows(params: ContextWindowsParams = {}, o?: RequestOptions) {
    return this.call('contextWindows', {}, params, o)
  }
  /** Correlation and beta of daily returns to BTC over the windows of your plan. */
  correlation(params: CorrelationParams = {}, o?: RequestOptions) {
    return this.call('correlation', {}, params, o)
  }
  /** Largest tracked Hyperliquid positions (paginated). */
  topPositions(params: TopPositionsParams = {}, o?: RequestOptions) {
    return this.call('topPositions', {}, params, o)
  }
  /** Whale leaderboard with public labels. */
  whales(params: WhalesParams = {}, o?: RequestOptions) {
    return this.call('whales', {}, params, o)
  }
  /** Whale position changes, newest first (paginated). */
  whaleFeed(params: WhaleFeedParams = {}, o?: RequestOptions) {
    return this.call('whaleFeed', {}, params, o)
  }
  /** One tracked wallet: positions, events, totals. `venue`: lighter | lighter_rh | dydx | gmx reads the wallet on that venue (accounts, open positions and, since API 1.91.0, its moves between two reads in `events`). */
  wallet(address: string, params: WalletParams = {}, o?: RequestOptions) {
    return this.call('wallet', { address }, params, o)
  }
  /** One wallet over time: its open book once a day (daily snapshot of every position) and, for a vault, its account value and PnL. `venue`: hyperliquid (default), or lighter | lighter_rh | dydx | gmx for that venue's daily snapshot (API 1.91.0). */
  walletHistory(address: string, params: WalletHistoryParams = {}, o?: RequestOptions) {
    return this.call('walletHistory', { address }, params, o)
  }
  /** One wallet's time line of position changes and on-chain transfers, events per weekday and UTC hour, and its exchange flows (API 1.77.0). */
  walletActivity(address: string, params: WalletActivityParams = {}, o?: RequestOptions) {
    return this.call('walletActivity', { address }, params, o)
  }
  /** CVD spot vs perp of a coin (API 1.65.0): taker delta of spot and of the perpetual market over the same bars. */
  spotPerpFlow(coin: string, params: SpotPerpFlowParams = {}, o?: RequestOptions) {
    return this.call('spotPerpFlow', { coin }, params, o)
  }
  /** Basis of a coin (API 1.65.0): perp vs index now per venue, Hyperliquid perp vs oracle and exchange perp vs spot over time. */
  basis(coin: string, params: BasisParams = {}, o?: RequestOptions) {
    return this.call('basis', { coin }, params, o)
  }
  /** Whales vs crowd on a coin or ALL (API 1.65.0): long share of accounts worth $10M or more against the crowd, now and over time. */
  whalesVsCrowd(coin: string, params: WhalesVsCrowdParams = {}, o?: RequestOptions) {
    return this.call('whalesVsCrowd', { coin }, params, o)
  }
  /** Freshly funded accounts (API 1.65.0): deposits into Hyperliquid followed by a position, new to our records. */
  freshWallets(params: FreshWalletsParams = {}, o?: RequestOptions) {
    return this.call('freshWallets', {}, params, o)
  }
  /** Daily snapshot of the positions on Lighter, Lighter RH, dYdX or GMX (API 1.65.0): totals per day and the largest positions. */
  dailyPositions(venue: string, params: Omit<DailyPositionsParams, 'venue'> = {}, o?: RequestOptions) {
    return this.call('dailyPositions', {}, { ...params, venue }, o)
  }
  /** Insurance fund of an exchange (API 1.68.0): balances per asset and pool now, and one asset over time; data is null until a figure is stored. */
  insuranceFund(venue: string, params: InsuranceFundParams = {}, o?: RequestOptions) {
    return this.call('insuranceFund', { venue }, params, o)
  }
  /** Market series of dYdX or GMX (API 1.68.0): every market's newest bucket, or one coin over hours (OI, funding of both sides, borrowing, long / short, volume). */
  dexMarkets(venue: string, params: DexMarketsParams = {}, o?: RequestOptions) {
    return this.call('dexMarkets', { venue }, params, o)
  }
  /** Perp price spreads between venues (API 1.72.0): per coin highest vs lowest venue, gap, book size near both sides, funding difference, price ages; plus the stablecoin board. */
  spreads(params: SpreadsParams = {}, o?: RequestOptions) {
    return this.call('spreads', {}, params, o)
  }
  /** Price gap of one venue pair of a coin over time (API 1.77.0): both stored prices per point, the gap and its median, range and last value; a / b default to the highest and the lowest venue now. */
  spreadHistory(coin: string, params: SpreadHistoryParams = {}, o?: RequestOptions) {
    return this.call('spreadHistory', { coin }, params, o)
  }
  /** Stop / take-profit map of the largest tracked whales (with coin: buckets + heatmap overlay; without: per-coin table). */
  whaleStops(params: WhaleStopsParams = {}, o?: RequestOptions) {
    return this.call('whaleStops', {}, params, o)
  }
  /** The stop / take-profit map of a coin every 15 minutes, newest first (API 1.100.0). */
  whaleStopsHistory(coin: string, params: Omit<WhaleStopsHistoryParams, 'coin'> = {}, o?: RequestOptions) {
    return this.call('whaleStopsHistory', {}, { ...params, coin }, o)
  }
  /** Every large stop, take-profit and limit order of the largest wallets on a coin: seen, changed, gone (API 1.100.0). */
  whaleOrderHistory(coin: string, params: Omit<WhaleOrderHistoryParams, 'coin'> = {}, o?: RequestOptions) {
    return this.call('whaleOrderHistory', {}, { ...params, coin }, o)
  }
  /** Trader leaderboard: leaderboard PnL / ROI per window, observed win rate, drawdown, Sharpe, style tags. */
  traders(params: TradersParams = {}, o?: RequestOptions) {
    return this.call('traders', {}, params, o)
  }
  /** One trader on the leaderboard per UTC day: account value, PnL, volume and rank of every window (API 1.100.0). */
  traderHistory(address: string, params: TraderHistoryParams = {}, o?: RequestOptions) {
    return this.call('traderHistory', { address }, params, o)
  }
  /** Positioning by size and PnL cohort, trend and position changes by cohort. */
  cohorts(params: CohortsParams = {}, o?: RequestOptions) {
    return this.call('cohorts', {}, params, o)
  }
  /** Smart-money convergence events and positioning of the top-PnL wallets. */
  smartMoney(params: SmartMoneyParams = {}, o?: RequestOptions) {
    return this.call('smartMoney', {}, params, o)
  }
  /** Order book liquidity per price bucket, depth, walls (pulled / filled) and, with hours, the book heatmap over time. */
  orderbook(coin: string, params: OrderbookParams = {}, o?: RequestOptions) {
    return this.call('orderbook', { coin }, params, o)
  }

  /** Order book depth over time (API 1.90.0): bid and ask USD within ±0.5 / 1 / 2 % of the mid per venue, once a minute from the stored books (hours or from, to, stepMinutes); partial names the fields where a book ends before the band edge. */
  orderbookDepth(coin: string, params: OrderbookDepthParams = {}, o?: RequestOptions) {
    return this.call('orderbookDepth', { coin }, params, o)
  }
  /** Taker flow: buy / sell volume, delta and CVD per venue, by print size and for tracked whales, plus the volume profile. */
  flow(coin: string, params: FlowParams = {}, o?: RequestOptions) {
    return this.call('flow', { coin }, params, o)
  }
  /** Large-trade tape: taker prints above the threshold, newest first (paginated). */
  tape(params: TapeParams = {}, o?: RequestOptions) {
    return this.call('tape', {}, params, o)
  }
  /** Tick trades of one Hyperliquid market: every trade with exchange and receive time, exact price and size, taker side and both wallets (paginated; `after` polls forward). `venue: 'lighter'` (API 1.88.0): every trade of one Lighter market (`BTC`, spot `ETH-USDC`) with `type`, no wallets. */
  trades(coin: string, params: TradesParams = {}, o?: RequestOptions) {
    return this.call('trades', { coin }, params, o)
  }

  /** Second candles with VWAP of one Hyperliquid market from the same trades (API 1.87.0), oldest first: tf 1s (default) to 1m, exact OHLC, volume, quoteVolume, vwap, trades and taker buy volume; up to 1,000 intervals and one hour per call. An interval without a trade has no candle. */
  tradeCandles(coin: string, params: TradeCandlesParams = {}, o?: RequestOptions) {
    return this.call('tradeCandles', { coin }, params, o)
  }
  /** Screener: every coin with price / OI change, funding now and predicted, long/short, liquidations, RSI and volatility. `byVenue: true` (API 1.97.0) adds every exchange per row: fundingAprByVenue, fundingAprOiWeighted and longShortByVenue. */
  screener(params: ScreenerParams = {}, o?: RequestOptions) {
    return this.call('screener', {}, params, o)
  }
  /**
   * Liquidation pressure of every coin (API 1.93.0, SDK 0.9.0): long liquidations within 1, 2, 5 and 10 % below the mark
   * against short liquidations within the same distance above it (cumulative bands; longUsd, shortUsd, ratio, imbalance
   * from -1 to 1), from the tracked Hyperliquid positions. band ('1' | '2' | '5' | '10', default '5') sorts and filters,
   * sort 'total' (default) | 'long' | 'short', minUsd, limit; coin for one coin. One coin with its levels: liqmap(coin).pressure.
   */
  liquidationPressure(params: LiquidationPressureParams = {}, o?: RequestOptions) {
    return this.call('liquidationPressure', {}, params, o)
  }
  /** Predicted next funding per coin and venue. */
  predictedFunding(params: PredictedFundingParams = {}, o?: RequestOptions) {
    return this.call('predictedFunding', {}, params, o)
  }
  /** Predicted funding of one coin over time (API 1.55.0), oldest first: one row per 15-minute slot with the prediction per venue (hourly rate and APR as fractions, interval hours, next funding time); optional venue / from / to / limit, older slots with cursor. */
  predictedFundingHistory(coin: string, params: PredictedFundingHistoryParams = {}, o?: RequestOptions) {
    return this.call('predictedFundingHistory', { coin }, params, o)
  }
  /** Funding interval changes (API 1.84.0), newest first: per venue and coin the old and new interval in hours, the last reading with the old one and the first with the new one; optional coin / venue / from / to / limit, older changes with cursor. */
  fundingIntervalChanges(params: FundingIntervalChangesParams = {}, o?: RequestOptions) {
    return this.call('fundingIntervalChanges', {}, params, o)
  }
  /** Cross-venue funding spread per coin (current or predicted rates). */
  fundingSpreads(params: FundingSpreadsParams = {}, o?: RequestOptions) {
    return this.call('fundingSpreads', {}, params, o)
  }
  /** Blockmetric Sentiment: current value with the score of every input, and the daily history. */
  sentiment(params: SentimentParams = {}, o?: RequestOptions) {
    return this.call('sentiment', {}, params, o)
  }
  /** Risk radar events, newest first (paginated). */
  radarEvents(params: RadarEventsParams = {}, o?: RequestOptions) {
    return this.call('radarEvents', {}, params, o)
  }

  /** Security view: detector events of the security kinds and curated incidents (own words, primary-source links). */
  securityIncidents(params: SecurityIncidentsParams = {}, o?: RequestOptions) {
    return this.call('securityIncidents', {}, params, o)
  }
  /** Listed wallets: addresses listed by OFAC, the FBI or an incident post-mortem, with source, wording and date (paginated). */
  securityWallets(params: SecurityWalletsParams = {}, o?: RequestOptions) {
    return this.call('securityWallets', {}, params, o)
  }
  /** One listed wallet: its listings, last known balances and tracked movements. */
  securityWallet(address: string, params: SecurityWalletParams = {}, o?: RequestOptions) {
    return this.call('securityWallet', { address }, params, o)
  }

  /** Daily reports (API 1.85.0), newest first: per UTC day the headline, a summary, the coins, the sections and the page of the report; optional from / to / coin / limit, older reports with cursor (paginated). */
  reports(params: ReportsParams = {}, o?: RequestOptions) {
    return this.call('reports', {}, params, o)
  }

  /** The daily report of one UTC day (API 1.85.0) with its text: date as YYYY-MM-DD; intro and the text of each section as plain text. 404 for a day without a report. */
  report(date: string, o?: RequestOptions) {
    return this.call('report', { date }, {}, o)
  }

  /** Auto-deleveraging fills (API 1.86.0), newest first: every fill a venue flags as ADL with venue, coin, side of the closed position (null where the venue does not say it), exact price, size, USD and time; optional venue / coin / side / minUsd / from / to / limit, older fills with cursor (paginated). Never part of the liquidations. */
  adl(params: AdlParams = {}, o?: RequestOptions) {
    return this.call('adl', {}, params, o)
  }

  /** The ADL state of every exchange market (API 1.86.0): markets = the newest state of every market, riskiest first (Binance rating; Bybit drawdown, trigger and stop ratio, insurance pool); with venue and symbol also history, that market's changes in [from, to). */
  adlRisk(params: AdlRiskParams = {}, o?: RequestOptions) {
    return this.call('adlRisk', {}, params, o)
  }
  /** Whale movements: on-chain transfers, exchange flows, mints / burns, DEX swaps and Hyperliquid whale moves (paginated). */
  movements(params: MovementsParams = {}, o?: RequestOptions) {
    return this.call('movements', {}, params, o)
  }
  /** On-chain exchange flows: in, out and net per exchange and asset over a window. */
  exchangeFlows(params: ExchangeFlowsParams = {}, o?: RequestOptions) {
    return this.call('exchangeFlows', {}, params, o)
  }
  /**
   * Coverage and freshness of the data.
   * @deprecated GET /stats answers until v2; use status() (`data.coverage`, `data.feeds`) and me() (your key).
   */
  stats(params: StatsParams = {}, o?: RequestOptions) {
    return this.call('stats', {}, params, o)
  }
  /** The calling key: plan, limits per minute and day, today's usage, history window, overage. Not counted against the limits. */
  me(params: MeParams = {}, o?: RequestOptions) {
    return this.call('me', {}, params, o)
  }
  /**
   * Live prices: the latest trade of every Hyperliquid market (or of `coin`: one name, several comma-separated or an
   * array), with the trade time and its age. Every key and keyless. Pushed every second: `stream({ channel: 'prices' })`
   * or the ready-made state of `livePrices()` (Business).
   */
  prices(params: Omit<PricesParams, 'coin'> & { coin?: string | readonly string[] } = {}, o?: RequestOptions) {
    return this.call('prices', {}, params, o)
  }
  /** Public API status (no key needed): API and feed state and `coverage` (tracked wallets, positions, markets per venue). */
  status(o?: RequestOptions) {
    return this.call('status', {}, {}, o)
  }

  // ---- Pagination -------------------------------------------------------------------------------------------------

  /** Every page of a paginated list (follows meta.nextCursor); each page is the full envelope with `lastResponse`. Keyless mode: at most KEYLESS_DEFAULTS.maxPages pages unless `maxPages` is passed. */
  async *pages<N extends PaginatedName>(name: N, params: ParamsOf<N> = {} as ParamsOf<N>, o?: RequestOptions & { maxPages?: number }): AsyncGenerator<WithResponse<OperationResponses[N]>, void, undefined> {
    let cursor: string | undefined = (params as { cursor?: string }).cursor
    // Keyless mode stops at a page cap by default: a forgotten loop must not use up the day's requests.
    const maxPages = o?.maxPages ?? (this.keyless ? KEYLESS_DEFAULTS.maxPages : Infinity)
    for (let page = 0; page < maxPages; page++) {
      const res = await this.call(name, {}, { ...(params as Query), cursor }, o)
      yield res
      const next = (res as unknown as { meta: { nextCursor?: string | null } }).meta.nextCursor
      if (!next) return
      cursor = next
    }
    if (this.keyless && o?.maxPages === undefined) this.hint('pages', `Keyless mode: stopped after ${maxPages} pages (pass { maxPages } for more; every page is one of ${int(PUBLIC_LIMITS.perDay)} requests per day). ${GET_KEY_TEXT}`)
  }

  /** Every item of a paginated list, page by page (follows meta.nextCursor). Stop early with `break`. */
  async *paginate<N extends PaginatedName>(name: N, params: ParamsOf<N> = {} as ParamsOf<N>, o?: RequestOptions & { maxPages?: number }): AsyncGenerator<ItemOf<N>, void, undefined> {
    for await (const res of this.pages(name, params, o)) {
      const data = (res as unknown as { data: ItemOf<N>[] | { rows: ItemOf<N>[] } }).data
      for (const item of Array.isArray(data) ? data : data.rows) yield item
    }
  }

  /**
   * New items of a feed as they arrive, oldest first: polls every `intervalMs`, reads back until the newest item it
   * has already seen (up to `maxPagesPerPoll` pages) and never yields an item twice. Works with every key; the
   * live stream (`stream()`) needs Desk (events and liquidations) or Business (every channel). Filters (coin, venue, …) go in `params`; stop with `break` or the signal.
   */
  async *follow<N extends FollowName>(name: N, params: ParamsOf<N> = {} as ParamsOf<N>, o: FollowOptions = {}): AsyncGenerator<ItemOf<N>, void, undefined> {
    // Keyless mode polls slowly, one page per poll: the day has PUBLIC_LIMITS.perDay requests per IP address.
    const interval = this.keyless ? Math.max(KEYLESS_DEFAULTS.followMinIntervalSeconds * 1000, o.intervalMs ?? KEYLESS_DEFAULTS.followIntervalSeconds * 1000) : Math.max(1_000, o.intervalMs ?? 15_000)
    const maxPages = Math.max(1, o.maxPagesPerPoll ?? (this.keyless ? 1 : 5))
    // Keyless: when the day's requests are used up, or keyless reading is closed (401 key_required), the loop ends with
    // that error instead of polling on until midnight.
    const fatal = (e: unknown) => !(e instanceof BlockmetricError) || !e.retryable || (this.keyless && (e.code === 'daily_limit_exceeded' || e.code === 'key_required'))
    // With a key: a used-up day pauses the loop until the reset the server gave, instead of a 429 every interval.
    let pauseMs = 0
    const failed = (e: unknown) => {
      if (fatal(e)) throw e
      if ((e as BlockmetricError).code === 'daily_limit_exceeded') pauseMs = dayLimitPauseMs(e as BlockmetricError)
      o.onError?.(e as BlockmetricError)
    }
    const nextWait = () => {
      const ms = pauseMs || interval
      pauseMs = 0
      return ms
    }
    // Feeds with ?after= (API 1.14.0) poll forward on the server: oldest first after the last id, nothing to compare.
    const forward = (OPERATIONS[name].query as readonly string[]).includes('after')
    let after: number | null = null
    const seen = new Set<string>()
    const remember = (id: string) => {
      seen.add(id)
      if (seen.size > 10_000) seen.delete(seen.values().next().value as string)
    }
    for (let first = true; !o.signal?.aborted; first = false) {
      const fresh: ItemOf<N>[] = []
      if (forward && after !== null) {
        try {
          for (let pages = 0; pages < maxPages; pages++) {
            const res = (await this.call(name, {}, { ...(params as Query), cursor: undefined, after }, o)) as unknown as { data: ItemOf<N>[]; meta: { nextAfter?: number } }
            fresh.push(...res.data)
            const limit = Number((params as { limit?: number }).limit ?? 100)
            after = typeof res.meta.nextAfter === 'number' ? res.meta.nextAfter : after
            if (res.data.length < limit) break
            if (pages === maxPages - 1) o.onGap?.({ pages: maxPages })
          }
        } catch (e) {
          if (o.signal?.aborted) return
          failed(e)
        }
        for (const item of fresh) yield item
        try {
          await sleep(nextWait(), o.signal)
        } catch {
          return
        }
        continue
      }
      try {
        let cursor: string | undefined
        let reachedSeen = false
        let pages = 0
        while (pages < maxPages) {
          const res = (await this.call(name, {}, { ...(params as Query), cursor }, o)) as unknown as { data: ItemOf<N>[] | { rows: ItemOf<N>[] }; meta: { nextCursor?: string | null } }
          pages++
          for (const item of Array.isArray(res.data) ? res.data : res.data.rows) {
            const id = idOf(item)
            if (id !== null && seen.has(id)) {
              reachedSeen = true
              break
            }
            fresh.push(item)
          }
          // The first poll only marks the current head; later polls read back until they meet a known item.
          if (reachedSeen || first || !res.meta.nextCursor) break
          cursor = res.meta.nextCursor
        }
        if (!first && !reachedSeen && seen.size > 0 && pages >= maxPages) o.onGap?.({ pages })
      } catch (e) {
        if (o.signal?.aborted) return
        failed(e)
      }
      fresh.reverse()
      for (const item of fresh) {
        const id = idOf(item)
        if (id !== null) remember(id)
        // The newest numeric id is where forward polling starts.
        const n = Number(id)
        if (forward && id !== null && Number.isSafeInteger(n) && (after === null || n > after)) after = n
      }
      if (!first || o.backfill) for (const item of fresh) yield item
      try {
        await sleep(nextWait(), o.signal)
      } catch {
        return
      }
    }
  }

  // ---- Generic request --------------------------------------------------------------------------------------------

  async call<N extends OperationName>(name: N, pathParams: Record<string, string>, query: object, o: RequestOptions = {}): Promise<WithResponse<OperationResponses[N]>> {
    const format = (query as { format?: unknown }).format
    if (format !== undefined && format !== null && format !== '' && String(format).toLowerCase() !== 'json')
      throw errorFromCode({ code: 'invalid_param', status: 0, param: 'format', message: `format=${String(format)} answers with text, not the JSON envelope: use client.text('${name}', …).` })
    const op = OPERATIONS[name]
    return this.request<OperationResponses[N]>(this.pathFor(name, pathParams) + encodeQuery(query as Query), { ...o, auth: op.auth })
  }

  /**
   * A row list (markets, liquidations, candles, screener, …) as CSV (default) or NDJSON text, e.g.
   * `client.text('screener', {}, { fields: ['coin', 'rsi1h'] })`. Same retries and errors as the JSON calls; the next
   * page is `result.nextCursor` (pass it as `cursor`). CSV and NDJSON need a plan that downloads files on the website
   * (Pro, Desk, Business); keyless access and free keys get 403 plan_required (param format).
   */
  async text<N extends TextName>(name: N, pathParams: Record<string, string>, query: TextParams<N> = {} as TextParams<N>, o: RequestOptions = {}): Promise<TextResult> {
    const format = query.format ?? 'csv'
    if (format !== 'csv' && format !== 'ndjson') throw errorFromCode({ code: 'invalid_param', status: 0, param: 'format', message: 'format must be "csv" or "ndjson" (the JSON envelope: the method calls).' })
    const url = `${this.baseUrl}${this.pathFor(name, pathParams)}${encodeQuery({ ...(query as Query), format })}`
    if (!this.apiKey && !this.keyless) throw this.noKey()
    return this.retrying(url, o, () => this.once<never>(url, { ...o, asText: true }) as unknown as Promise<TextResult>)
  }

  private pathFor(name: OperationName, pathParams: Record<string, string>): string {
    const op = OPERATIONS[name]
    return op.path.replace(/\{(\w+)\}/g, (_, k: string) => {
      const v = pathParams[k]
      if (!v) throw errorFromCode({ code: 'invalid_param', status: 0, param: k, message: `"${k}" is required.` })
      return encodeURIComponent(v)
    })
  }

  /** GET any API path (relative to baseUrl, e.g. "/markets?venue=hyperliquid"). */
  async request<T>(pathAndQuery: string, o: RequestOptions & { auth?: boolean } = {}): Promise<WithResponse<T>> {
    const url = `${this.baseUrl}${pathAndQuery.startsWith('/') ? '' : '/'}${pathAndQuery}`
    if (o.auth !== false && !this.apiKey && !this.keyless) throw this.noKey()
    return this.retrying(url, o, () => this.once<T>(url, o))
  }

  /** Retries a request on retryable errors (Retry-After honoured up to maxRetryDelayMs, else backoff with jitter). */
  private async retrying<R>(url: string, o: RequestOptions, attemptOnce: () => Promise<R>): Promise<R> {
    const retries = Math.min(MAX_RETRIES_CAP, Math.max(0, o.maxRetries ?? this.maxRetries))
    let waited = 0
    for (let attempt = 0; ; attempt++) {
      try {
        await this.beforeRequest(o.signal)
        return await attemptOnce()
      } catch (err) {
        if (!(err instanceof BlockmetricError) || !err.retryable || attempt >= retries || o.signal?.aborted) throw err
        // The server's Retry-After (or its rate-limit headers) decides; a longer wait than allowed fails at once.
        if (err.retryAfter !== null && err.retryAfter * 1000 > this.maxRetryDelayMs) throw err
        const delay = err.retryAfter !== null ? err.retryAfter * 1000 + afterJitter() : backoff(attempt)
        if (waited + delay > this.maxRetryTotalMs) throw err
        waited += delay
        this.onRetry?.({ attempt: attempt + 1, delayMs: delay, error: err, url })
        await sleep(delay, o.signal)
      }
    }
  }

  /**
   * Keyless mode, before every attempt: fail locally while the day's requests are used up, and wait for a free slot of
   * the client-side limiter (at most KEYLESS_DEFAULTS.requestsPerMinute starts in any minute, retries included).
   */
  private async beforeRequest(signal?: AbortSignal): Promise<void> {
    if (!this.limiter) return
    const now = Date.now()
    if (this.dayUsedUpUntil > now) throw errorFromCode({ code: this.dayUsedUpCode, status: this.dayUsedUpCode === 'key_required' ? 401 : 429, keyless: true, retryAfter: Math.ceil((this.dayUsedUpUntil - now) / 1000), message: `${this.dayUsedUpMessage} (not sent again: the server said so earlier)` })
    this.hint('keyless', `No API key: using keyless access (${KEYLESS_TEXT}). ${GET_KEY_TEXT} Silence this hint with { publicAccess: true }.`)
    const wait = this.limiter.reserve()
    if (wait <= 0) return
    if (wait >= 1_000) this.hint('pacing', `Keyless mode: pacing requests to ${this.limiter.max} per minute (the limit without a key is ${PUBLIC_LIMITS.perMinute} per IP address). ${GET_KEY_TEXT}`)
    await sleep(wait, signal)
  }

  /** Keyless mode: what the SDK adds to an API error that a key would solve or ease. */
  private keylessError(e: BlockmetricError, headers: Headers): BlockmetricError {
    if (!this.keyless || !['unauthorized', 'key_required', 'plan_required', 'rate_limited', 'daily_limit_exceeded'].includes(e.code)) return e
    const why =
      e.code === 'plan_required'
        ? `This data needs a paid plan (the message above names it; plans: see docUrl); a free key does not open it. This call was made without an API key (keyless access: free-tier data, ${span(PUBLIC_LIMITS.historyDays)} of history).`
        : `This call was made without an API key (keyless access: ${KEYLESS_TEXT}). ${GET_KEY_TEXT}`
    const out = errorFromCode({ code: e.code, status: e.status, message: `${e.message} ${why}`, requestId: e.requestId, docUrl: e.docUrl, retryAfter: e.retryAfter, param: e.param, retryable: e.retryHint, keyless: true })
    if (e.code === 'daily_limit_exceeded' || e.code === 'key_required') {
      const resetDay = num(headers.get('x-ratelimit-reset-day'))
      // key_required (keyless reading closed for the day or for good): no request until the next UTC day.
      const until = e.retryAfter !== null ? Date.now() + e.retryAfter * 1000 : resetDay !== null ? resetDay * 1000 : e.code === 'key_required' ? Date.now() + secondsToUtcMidnight() * 1000 : 0
      if (until > Date.now()) {
        this.dayUsedUpUntil = until
        this.dayUsedUpMessage = out.message
        this.dayUsedUpCode = e.code
      }
    }
    return out
  }

  private headers(extra: Record<string, string> = {}, auth = true): Record<string, string> {
    const h: Record<string, string> = { Accept: 'application/json', ...extra }
    if (auth && this.apiKey) h.Authorization = `Bearer ${this.apiKey}`
    else if (auth && this.keyless) h[PUBLIC_ACCESS_HEADER] = 'public'
    // Browsers forbid setting User-Agent; elsewhere it identifies the SDK.
    if (!(globalThis as { document?: unknown }).document) h['User-Agent'] = this.userAgent
    return h
  }

  /** ETag cache as a small LRU (Map keeps insertion order: re-insert on use, drop the oldest beyond ETAG_CACHE_MAX). */
  private remember(url: string, entry: { etag: string; body: unknown }): void {
    if (!this.cache) return
    this.cache.delete(url)
    this.cache.set(url, entry)
    while (this.cache.size > ETAG_CACHE_MAX) this.cache.delete(this.cache.keys().next().value as string)
  }

  private async once<T>(url: string, o: RequestOptions & { auth?: boolean; asText?: boolean }): Promise<WithResponse<T>> {
    const ctrl = new AbortController()
    const timeoutMs = o.timeoutMs ?? this.timeoutMs
    const timer = setTimeout(() => ctrl.abort(errorFromCode({ code: 'timeout', message: `Request timed out after ${timeoutMs} ms.` })), timeoutMs)
    const onAbort = () => ctrl.abort(o.signal!.reason)
    o.signal?.addEventListener('abort', onAbort, { once: true })
    const cached = o.asText ? undefined : this.cache?.get(url)
    let res: Response
    try {
      const extra: Record<string, string> = { ...(cached ? { 'If-None-Match': cached.etag } : {}), ...(o.asText ? { Accept: 'text/csv, application/x-ndjson, application/json' } : {}) }
      res = await this.fetchImpl(url, { headers: this.headers(extra, o.auth !== false), signal: ctrl.signal })
    } catch (err) {
      clearTimeout(timer)
      o.signal?.removeEventListener('abort', onAbort)
      if (o.signal?.aborted) throw o.signal.reason
      const reason = ctrl.signal.reason
      if (reason instanceof BlockmetricError) throw reason
      throw errorFromCode({ code: 'network_error', message: `Network error: ${(err as Error)?.message ?? String(err)}`, cause: err })
    }
    try {
      const info = responseInfo(res)
      info.keyless = this.keyless && o.auth !== false
      // The server says this minute is used up (also by other processes behind the same address): start no call before it ends.
      if (this.limiter && info.rateLimit.remaining === 0 && info.rateLimit.reset !== null) this.limiter.hold(info.rateLimit.reset * 1000)
      if (res.status === 304 && cached) {
        fillFromMeta(info, cached.body)
        this.remember(url, cached)
        return withInfo(structuredCloneSafe(cached.body) as T, { ...info, notModified: true })
      }
      let text: string
      try {
        text = await res.text()
      } catch (err) {
        if (o.signal?.aborted) throw o.signal.reason
        const reason = ctrl.signal.reason
        if (reason instanceof BlockmetricError) throw reason
        throw errorFromCode({ code: 'network_error', status: res.status, requestId: info.requestId, message: `Network error while reading the response: ${(err as Error)?.message ?? String(err)}`, cause: err })
      }
      if (o.asText && res.ok) return { text, nextCursor: res.headers.get('x-blockmetric-next-cursor') || null, lastResponse: info } as unknown as WithResponse<T>
      let body: unknown
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        // A proxy's HTML error page (502 / 503) is still worth a retry.
        if (res.status >= 500 || res.status === 429) throw errorFromCode({ code: res.status === 429 ? 'rate_limited' : 'internal_error', status: res.status, requestId: info.requestId, retryAfter: waitSeconds(res.status, res.headers), message: `HTTP ${res.status}: ${text.slice(0, 120)}` })
        throw errorFromCode({ code: 'invalid_response', status: res.status, requestId: info.requestId, message: `Expected JSON, got: ${text.slice(0, 120)}` })
      }
      if (!res.ok) throw this.keylessError(apiError(res.status, body as ApiErrorBody, res.headers), res.headers)
      if (info.etag) this.remember(url, { etag: info.etag, body })
      fillFromMeta(info, body)
      if (this.onWarning) for (const w of info.warnings) this.onWarning(w, { url, requestId: info.requestId })
      else if (info.keyless) {
        const cut = info.warnings.find((w) => w.code === 'history')
        if (cut) this.hint('history', `Keyless mode reads ${span(PUBLIC_LIMITS.historyDays)} of history: a request was cut to it${cut.message ? ` (${cut.message})` : ''}. See lastResponse.warnings. ${GET_KEY_TEXT}`)
      }
      return withInfo(body as T, info)
    } finally {
      clearTimeout(timer)
      o.signal?.removeEventListener('abort', onAbort)
    }
  }

  // ---- Stream -----------------------------------------------------------------------------------------------------

  /**
   * The live stream (Server-Sent Events) as an async iterator. Desk opens `events` and `liquidations` over one
   * connection, Business every channel over two (another channel: 403 plan_required, param channel; one connection too
   * many: 429 stream_limit). `channel` takes one channel or a list that shares one connection (API 1.71.0:
   * `channel: ['events', 'liquidations']`; every frame then carries `channel`). The frame type follows `channel`:
   * - `events` (default): radar events in the webhook envelope (EventEnvelope);
   * - `liquidations`: every single liquidation (LiquidationFrame; filters venue, coin, minUsd);
   * - `markets`: mark, funding, open interest and volume of every market, a snapshot then changes (MarketsFrame);
   * - `prices`: the latest trade of every Hyperliquid market, a snapshot then up to one update per second (PricesFrame;
   *   `livePrices()` keeps the state for you);
   * - `tape`: every large taker print (TapeFrame; filters venue, coin, side, minUsd).
   * Reconnects automatically: with Last-Event-ID on events, liquidations and tape (nothing lost within the resume window;
   * `onGap` says when to backfill), with a fresh snapshot on markets and prices, also when the connection goes silent (no
   * heartbeat for `idleTimeoutMs`). `break` or abort the signal to stop. Without a channel in your plan use `follow()`.
   *
   * @example
   * for await (const f of client.stream({ channel: 'liquidations', minUsd: 100_000 })) console.log(f.data.coin, f.data.usd)
   * for await (const f of client.stream({ channel: ['events', 'liquidations'] as const })) console.log(f.channel, f.id)
   */
  async *stream<C extends StreamChannel | readonly StreamChannel[] | undefined = undefined>(params: StreamParams & { channel?: C } = {}, o: StreamOptions = {}): AsyncGenerator<StreamFrameOf<C>, void, undefined> {
    if (!this.apiKey) throw errorFromCode({ code: this.keyless ? 'plan_required' : 'unauthorized', keyless: this.keyless, message: `The live stream needs a key of Desk (events and liquidations) or Business (every channel); without a key use follow(). ${GET_KEY_TEXT}` })
    // markets and prices are a state: the server ignores Last-Event-ID there and every connection starts with a snapshot.
    // A list of channels shares one connection; its SSE id ("evt_<id>,liq_<id>") is kept whole for the resume.
    const channels: readonly StreamChannel[] = params.channel === undefined ? [] : typeof params.channel === 'string' ? [params.channel] : params.channel
    const listed = Array.isArray(params.channel)
    const stateful = channels.length > 0 && channels.every((c) => c === 'markets' || c === 'prices' || c === 'bbo')
    let lastId: string | null = o.lastEventId !== undefined && !stateful ? (channels.length > 1 ? String(o.lastEventId) : String(o.lastEventId).replace(/^(?:evt|liq|tape)_/, '')) : null
    let retryMs = 3_000
    let failures = 0
    const idleMs = Math.max(1_000, o.idleTimeoutMs ?? 45_000)
    const query = encodeQuery({ ...params, coin: Array.isArray(params.coin) ? params.coin.join(',') : params.coin, channel: channels.length ? channels.join(',') : undefined } as Query)
    for (let attempt = 0; ; attempt++) {
      if (o.signal?.aborted) return
      let reason = 'disconnected'
      let res: Response | null = null
      // One controller per connection: the caller's signal and the idle watchdog both end it (and cancel the body
      // reader, for fetch implementations that do not tie the body to the signal).
      const conn = new AbortController()
      let reader: ReadableStreamDefaultReader<string> | null = null
      let idleFired = false
      const idleReason = `idle timeout (${Math.round(idleMs / 1000)} s without data)`
      const onAbort = () => {
        conn.abort(o.signal?.reason)
        reader?.cancel().catch(() => {})
      }
      o.signal?.addEventListener('abort', onAbort, { once: true })
      let idle: ReturnType<typeof setTimeout> | undefined
      const arm = () => {
        clearTimeout(idle)
        idle = setTimeout(() => {
          idleFired = true
          conn.abort(new Error('idle'))
          reader?.cancel().catch(() => {})
        }, idleMs)
      }
      const disarm = () => clearTimeout(idle)
      try {
        arm()
        try {
          res = await this.fetchImpl(`${this.baseUrl}/stream${query}`, {
            headers: this.headers({ Accept: 'text/event-stream', ...(lastId ? { 'Last-Event-ID': lastId } : {}) }),
            signal: conn.signal,
          })
        } catch (err) {
          if (o.signal?.aborted) return
          reason = idleFired ? idleReason : `network error: ${(err as Error)?.message ?? err}`
        }
        if (res && !res.ok) {
          disarm()
          const body = (await res.json().catch(() => null)) as ApiErrorBody
          const err = apiError(res.status, body, res.headers)
          if (!err.retryable || o.reconnect === false) throw err
          reason = `${err.code}`
          retryMs = Math.max(retryMs, (err.retryAfter ?? 0) * 1000)
          res = null
        }
        if (res?.body) {
          const parser = new SseParser()
          reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
          let closedByServer: { reason?: string; reconnect?: boolean } | null = null
          try {
            for (;;) {
              arm()
              const { value, done } = await reader.read()
              if (o.signal?.aborted) return
              if (done) {
                if (idleFired) reason = idleReason
                break
              }
              for (const f of parser.push(value)) {
                if (f.retry !== null) retryMs = f.retry
                if (f.event === 'message' && f.data) {
                  if (f.id && !stateful) lastId = f.id
                  failures = 0
                  // The consumer may take its time: the watchdog only measures the connection, not the caller.
                  disarm()
                  const frame = JSON.parse(f.data) as StreamFrameOf<C>
                  // A list of one channel is a connection of one channel (no channel field on the wire): named here too.
                  if (listed && channels.length === 1 && frame && typeof frame === 'object' && !('channel' in frame)) (frame as { channel?: string }).channel = channels[0]
                  yield frame
                } else if (f.event === 'ready') o.onReady?.(safeJson(f.data))
                else if (f.event === 'gap') o.onGap?.(safeJson(f.data) as { lastEventId: string | null; message: string })
                else if (f.event === 'bye') closedByServer = (safeJson(f.data) as { reason?: string; reconnect?: boolean }) ?? {}
              }
            }
          } catch (err) {
            if (o.signal?.aborted) return
            reason = idleFired ? idleReason : `read error: ${(err as Error)?.message ?? err}`
          } finally {
            disarm()
            reader.cancel().catch(() => {})
            reader = null
          }
          if (closedByServer) {
            if (closedByServer.reconnect === false) throw errorFromCode({ code: 'stream_closed', message: `The server closed the stream: ${closedByServer.reason ?? 'unknown'}.` })
            reason = closedByServer.reason ?? 'bye'
            // Only a planned end starts the backoff anew; a slow consumer or an error keeps backing off.
            if (PLANNED_BYE_REASONS.includes(reason)) failures = 0
          }
        }
      } finally {
        disarm()
        o.signal?.removeEventListener('abort', onAbort)
      }
      if (o.reconnect === false) return
      failures++
      const delay = reconnectJitter(failures <= 1 ? retryMs : Math.min(60_000, retryMs * 2 ** Math.min(5, failures - 1)))
      o.onReconnect?.({ attempt: attempt + 1, delayMs: delay, reason })
      try {
        await sleep(delay, o.signal)
      } catch {
        return
      }
    }
  }

  /**
   * The live price of every Hyperliquid market as a ready state (Business): consumes `stream({ channel: 'prices' })`,
   * replaces the state on every snapshot, merges every update, drops removed markets and yields the whole state after
   * each frame (the same rules as live_prices() of the Python SDK). Reconnects like stream(); a reconnect starts with a
   * fresh snapshot. Without Business poll `prices()`.
   *
   * @example
   * for await (const s of client.livePrices({ coin: ['BTC', 'ETH'] })) console.log(s.feed, s.prices.BTC?.price)
   */
  async *livePrices(params: LivePricesParams = {}, o: StreamOptions = {}): AsyncGenerator<LivePrices, void, undefined> {
    const state = new Map<string, StreamPrice>()
    for await (const frame of this.stream({ channel: 'prices', coin: params.coin }, o)) {
      const d = frame.data
      const snapshot = frame.type === 'prices.snapshot'
      if (snapshot) state.clear()
      const removed = d.removed ?? []
      for (const r of removed) state.delete(r.coin)
      const changed = d.prices ?? []
      for (const p of changed) state.set(p.coin, p)
      yield { prices: Object.fromEntries(state), feed: d.feed, snapshot, changed: [...changed], removed: [...removed], createdAt: frame.createdAt ?? null }
    }
  }
}

const safeJson = (s: string): unknown => {
  try {
    return JSON.parse(s)
  } catch {
    return s
  }
}

/** meta.warnings and meta.access.historyDays of an answer, onto its ResponseInfo. */
function fillFromMeta(info: ResponseInfo, body: unknown): void {
  const meta = (body as { meta?: { warnings?: unknown; access?: { historyDays?: unknown } } } | null)?.meta
  info.warnings = Array.isArray(meta?.warnings) ? (meta.warnings as ApiWarning[]) : []
  info.historyDays = typeof meta?.access?.historyDays === 'number' ? meta.access.historyDays : null
}

const structuredCloneSafe = (v: unknown) => (typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v)))

function withInfo<T>(body: T, info: ResponseInfo): WithResponse<T> {
  if (body && typeof body === 'object') Object.defineProperty(body, 'lastResponse', { value: info, enumerable: false })
  return body as WithResponse<T>
}
