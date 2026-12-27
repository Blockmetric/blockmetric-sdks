#!/usr/bin/env node
/**
 * Blockmetric MCP server: read-only tools over the Blockmetric REST API for AI agents (Claude Desktop, Claude Code, Cursor, …).
 *
 * Transport: stdio, newline-delimited JSON-RPC 2.0. stdout carries MCP messages only; logs go to stderr. The process
 * exits when stdin closes.
 *
 * Protocol (dual-era):
 *  - Modern (2026-07-28): every request carries _meta["io.modelcontextprotocol/protocolVersion"]; served statelessly,
 *    results carry resultType "complete" and _meta["io.modelcontextprotocol/serverInfo"]; `server/discover` describes
 *    the server; unknown versions get UnsupportedProtocolVersionError (-32022); `ping` is not part of this revision
 *    (removed by 2026-07-28, SEP-2575) and gets -32601 like any other unknown method.
 *  - Legacy (2025-11-25, 2025-06-18, 2025-03-26, 2024-11-05): `initialize` handshake, then requests without _meta.
 *
 * Config: BLOCKMETRIC_API_KEY (optional: without it the server uses the API's keyless access: free-tier data with
 * PUBLIC_HISTORY_LABEL of history and low per-IP limits; a free key raises the history to FREE_KEY_HISTORY_LABEL),
 * BLOCKMETRIC_BASE_URL (e.g. https://api.blockmetric.io/v1). Zero dependencies; Node 18+ (global fetch).
 *
 * Tool arguments are checked against each tool's inputSchema; a bad argument comes back as a tool result with
 * isError: true (so the model can correct itself), an unknown tool as JSON-RPC error -32602. Query parameters are
 * only sent when the API's OpenAPI document (OPERATION_PARAMS, generated) knows them.
 *
 * Earlier tool and argument names keep working through TOOL_ALIASES and ARG_ALIASES; they are not listed in tools/list.
 * Output schemas list the top-level fields only.
 */
import fs from 'node:fs'
import readline from 'node:readline'
import { fileURLToPath } from 'node:url'
// Everything API-specific below is generated from the OpenAPI document and the plans.
import {
  DAILY_POSITIONS_SINCE,
  DEFAULT_BASE_URL,
  FREE_KEY_HISTORY_LABEL,
  INSTRUCTIONS,
  MOVEMENT_TYPES,
  OI_HISTORY_EXCHANGES,
  OPERATION_PARAMS,
  PATH_PARAMS,
  PUBLIC_HISTORY_LABEL,
  PUBLIC_LIMITS,
  RADAR_KINDS,
  SERVER_NAME,
  SERVER_VERSION,
  VENUES,
} from './config.mjs'

export const MODERN_VERSIONS = ['2026-07-28']
export const LEGACY_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
export const SUPPORTED_VERSIONS = [...MODERN_VERSIONS, ...LEGACY_VERSIONS]
const META_VERSION = 'io.modelcontextprotocol/protocolVersion'
const META_SERVER_INFO = 'io.modelcontextprotocol/serverInfo'
const USER_AGENT = `${SERVER_NAME}/${SERVER_VERSION}`
const TIMEOUT_MS = 30_000
const SOURCE_NOTE = 'Market and on-chain data, collected and processed by Blockmetric Research.'

/** Venues of get_whales / get_wallet (API 1.62.0): Hyperliquid and the perp DEX venues whose accounts we store. */
const WALLET_VENUES = ['hyperliquid', 'lighter', 'lighter_rh', 'dydx', 'gmx']
const COIN = { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9:._-]{0,39}$', description: 'Coin name as on Hyperliquid, e.g. BTC, ETH, kPEPE, xyz:TSLA (case-insensitive).' }
// API 1.78.0: every time parameter also takes Unix time (10 digits = seconds, 13 = milliseconds); the tools pass it on unchanged.
const ISO_TIME = { type: 'string', pattern: '^(\\d{10}|\\d{13}|\\d{4}-\\d{2}-\\d{2}(T\\d{2}:\\d{2}(:\\d{2}(\\.\\d{1,3})?)?(Z|[+-]\\d{2}:\\d{2})?)?)$', description: 'ISO 8601 time in UTC, e.g. 2026-10-26T00:00:00Z, or Unix time in seconds or milliseconds.' }
/** A time input with its own description and the forms it takes. */
const isoTime = (description) => ({ ...ISO_TIME, description: `${description} ISO 8601 (UTC) or Unix seconds / milliseconds.` })
const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }

/** Enum of a query parameter from the generated OpenAPI parameter table (null when the API version has none). */
const paramEnum = (path, name) => OPERATION_PARAMS[path]?.[name]?.enum ?? null
const withEnum = (schema, values) => (values?.length ? { ...schema, enum: values } : schema)

// ---- Formatting -----------------------------------------------------------------------------------------------------

/** x to `digits` decimals as text, half away from zero on the decimal value (1.005 → 1.01), as the site's roundFixed. */
export function roundFixed(x, digits) {
  const clean = Number(x.toPrecision(12))
  const r = Math.sign(clean) * Math.round(Number(`${Math.abs(clean)}e${digits}`))
  const out = Number(`${r}e-${digits}`)
  return Number.isFinite(out) ? (Object.is(out, -0) ? 0 : out).toFixed(digits) : x.toFixed(digits)
}
/**
 * A sum, a difference or an average in USD to the cent with thousands separators: "$1,234,567.89", "$2,000,000". The digits
 * behind the cent of a sum we computed are float remainder, not a stored digit. Under $1 every digit (usdExact), so a
 * real non-zero amount never reads "$0.00". The CLI follows the same rule.
 */
export function usd(n) {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a'
  if (Math.abs(n) < 1) return usdExact(n)
  const body = exact(Number(roundFixed(Math.abs(n), 2)), { minFraction: 2 })
  return `${n < 0 ? '-' : ''}$${body}`
}
const pct = (f, d = 2) => (f === null || f === undefined || !Number.isFinite(f) ? 'n/a' : `${(f * 100).toFixed(d)}%`)
const signedPct = (f, d = 1) => (f === null || f === undefined || !Number.isFinite(f) ? 'n/a' : `${f > 0 ? '+' : ''}${(f * 100).toFixed(d)}%`)
// A price is a stored value: every digit with thousands separators (exact), never cut to whole dollars or 4 digits.
const price = (p) => exact(p)
const ratio = (r) => (r === null || r === undefined || !Number.isFinite(r) ? 'n/a' : r.toFixed(2))
/**
 * A stored number with every digit, in plain decimal with thousands separators: "1,234,567.89", "67,123.45", "0.0000012345". The price, size and USD of a
 * single row (a liquidation, a trade, a position) go into the text exactly, because many MCP clients give the model only
 * the text; 15 significant digits are kept (every digit a venue reports; the 16th is float noise of a product). Totals
 * and summaries go to the cent (usd). structuredContent keeps the raw JSON numbers.
 */
export function exact(n, o = {}) {
  if (n === null || n === undefined || !Number.isFinite(n)) return 'n/a'
  const a = Number(Math.abs(n).toPrecision(15))
  const s = String(a)
  const e = s.indexOf('e')
  let plain = s
  if (e >= 0) {
    const exp = Number(s.slice(e + 1))
    const [i0 = '0', f0 = ''] = s.slice(0, e).split('.')
    const digits = i0 + f0
    plain = exp < 0 ? `0.${'0'.repeat(-exp - 1)}${digits}` : exp >= f0.length ? digits + '0'.repeat(exp - f0.length) : `${digits.slice(0, 1 + exp)}.${digits.slice(1 + exp)}`
  }
  const [i = '0', f = ''] = plain.split('.')
  const frac = f && o.minFraction && f.length < o.minFraction ? f.padEnd(o.minFraction, '0') : f
  return `${a !== 0 && n < 0 ? '-' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac ? `.${frac}` : ''}`
}
/** USD of a single row with every digit, cents padded where it has decimals ("$1,234,567.89", "$2,000,000", "$12.50"). */
export const usdExact = (n) => (n === null || n === undefined || !Number.isFinite(n) ? 'n/a' : n < 0 ? `-$${exact(-n, { minFraction: 2 })}` : `$${exact(n, { minFraction: 2 })}`)
/**
 * Lists cut for the answer: spec = [[name, fullList, n]]; returns { name: { shown, total } }
 * for every list longer than n, so structuredContent says "10 of 37" instead of cutting without a word.
 */
export function cutInfo(spec) {
  const t = {}
  for (const [k, list, n] of spec) if ((list?.length ?? 0) > n) t[k] = { shown: n, total: list.length }
  return t
}
/**
 * The text with one line per cut list, and the structured field `shortened` (absent when nothing was cut; the endpoint
 * tools' boolean `truncated` is a different, older field).
 */
const cutText = (lines, t) => [...lines, ...Object.entries(t).map(([k, v]) => `Showing ${v.shown} of ${v.total} ${k}; the full list is in the API answer.`)].join('\n')
const cutField = (t) => (Object.keys(t).length ? { shortened: t } : {})
/** One band of GET /liquidation-pressure or /liqmap/{coin} data.pressure (API 1.93.0). */
const pressureLine = (b) => `  within ${Math.round(b.band * 100)}%: longs ${usd(b.longUsd)} vs shorts ${usd(b.shortUsd)}, ratio ${ratio(b.ratio)}${b.imbalance === null || b.imbalance === undefined ? '' : ` (imbalance ${signedPct(b.imbalance, 0)})`}`
/** The changes of a /long-short row (API 1.93.0; 30d, 90d and 1y 1.95.0, the last two by plan): the Hyperliquid USD ratio, else the first measure with a value. */
const lsChangeText = (changes) => {
  const key = changes?.hyperliquid ? 'hyperliquid' : Object.keys(changes ?? {})[0]
  const c = key ? changes[key] : null
  return c ? `; ${key} change 4h ${signedPct(c.change4h)}, 24h ${signedPct(c.change24h)}, 7d ${signedPct(c.change7d)}, 30d ${signedPct(c.change30d)}${'change90d' in c ? `, 90d ${signedPct(c.change90d)}` : ''}${'change1y' in c ? `, 1y ${signedPct(c.change1y)}` : ''}` : ''
}
const short = (a) => (typeof a === 'string' && a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : String(a))

/**
 * Credit line of a tool answer, then one line per meta.warnings entry: a clamped window or a history cut must reach the
 * model as text, so a shorter window than asked for never goes unnoticed.
 */
export function footer(meta) {
  if (!meta) return SOURCE_NOTE
  // The credit line is the API's meta.attribution.text; without it our own line, never a venue list (source rule:
  // a source line names Blockmetric Research only, meta.source lists venues and is no credit).
  const parts = [meta.attribution?.text ? meta.attribution.text : 'Source: Blockmetric Research', `updated ${meta.updatedAt ?? 'n/a'}`]
  if (meta.delayMinutes) parts.push(`feed delayed ${meta.delayMinutes} min on plan ${meta.plan}`)
  if (Array.isArray(meta.restricted) && meta.restricted.length) parts.push(`not included under the data licence: ${meta.restricted.join(', ')}`)
  const notes = Array.isArray(meta.warnings) ? meta.warnings.filter((w) => typeof w?.message === 'string' && w.message).map((w) => `Note: ${w.message}`) : []
  return [`${parts.join(', ')}.`, ...notes].join('\n')
}

/** The value the API used for a parameter it clamped (meta.warnings), else the asked one. */
const appliedValue = (meta, param, asked) => {
  const w = Array.isArray(meta?.warnings) ? meta.warnings.find((x) => x?.param === param && (x.code === 'clamped' || x.code === 'history')) : undefined
  return typeof w?.applied === 'number' ? w.applied : asked
}

// ---- API client -----------------------------------------------------------------------------------------------------

export class ToolError extends Error {
  constructor(message, details = {}) {
    super(message)
    this.details = details
  }
}

/**
 * May the API key go to this base URL? Only https, or plain http to the own machine (local development). The key
 * is never sent over an unencrypted connection.
 */
export function keySafeBaseUrl(baseUrl) {
  let u
  try {
    u = new URL(baseUrl)
  } catch {
    return false
  }
  if (u.protocol === 'https:') return true
  return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
}

function config(env = process.env) {
  const baseUrl = (env.BLOCKMETRIC_BASE_URL || DEFAULT_BASE_URL || '').replace(/\/+$/, '')
  return { apiKey: env.BLOCKMETRIC_API_KEY?.trim() || null, baseUrl: baseUrl || null }
}

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => (clearTimeout(t), reject(signal.reason)), { once: true })
  })

/** Query string with only the parameters the API knows for this path (OPERATION_PARAMS); empty values are dropped. */
export function qs(template, query) {
  const known = OPERATION_PARAMS[template]
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v === undefined || v === null || v === '') continue
    if (known && !known[k]) continue
    sp.set(k, Array.isArray(v) ? v.join(',') : String(v))
  }
  const s = sp.toString()
  return s ? `?${s}` : ''
}

/**
 * The wait before the one retry of a 429 or 5xx, null = no retry. The server's
 * Retry-After in seconds, 1 s when the header is missing or unreadable,
 * never under 250 ms, plus a random 0 to 50 % so clients cut off together do not come back together. A wait over 10 s
 * (a used-up day, a long outage) is not waited for: the error goes to the agent.
 */
export function retryDelayMs(status, retryAfterHeader, random = Math.random) {
  if (status !== 429 && status < 500) return null
  const raw = retryAfterHeader == null || String(retryAfterHeader).trim() === '' ? NaN : Number(retryAfterHeader)
  const base = Number.isFinite(raw) && raw >= 0 ? raw * 1000 : 1000
  if (base > 10_000) return null
  return Math.round(Math.max(250, base) * (1 + 0.5 * random()))
}

/** Whether the API version this server was generated for knows a query parameter. */
export const supports = (template, name) => Boolean(OPERATION_PARAMS[template]?.[name])

/**
 * GET an API path template ("/heatmap/{coin}"); returns the envelope { data, meta } or throws ToolError with the API error details.
 * The default of every tool's `api`; the remote endpoint passes its own through createServer's options.
 */
async function httpApi(template, query, signal, pathParams = {}) {
  const { apiKey, baseUrl } = config()
  if (!baseUrl) throw new ToolError('BLOCKMETRIC_BASE_URL is not set (e.g. https://api.blockmetric.io/v1). Add it to the env of this MCP server in your client config.', { code: 'missing_base_url' })
  if (apiKey && !keySafeBaseUrl(baseUrl)) throw new ToolError('BLOCKMETRIC_BASE_URL must start with https:// (plain http only for localhost): the API key is not sent over an unencrypted connection.', { code: 'insecure_base_url' })
  const path = template.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(pathParams[k] ?? '')))
  const url = `${baseUrl}${path}${qs(template, query)}`
  for (let attempt = 0; ; attempt++) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(new Error(`timeout after ${TIMEOUT_MS / 1000} s`)), TIMEOUT_MS)
    const onAbort = () => ctrl.abort(signal.reason)
    signal?.addEventListener('abort', onAbort, { once: true })
    let res
    let text
    try {
      // No key: the API's keyless access (X-Blockmetric-Access: public): free tier, PUBLIC_HISTORY_LABEL of history, per-IP limits.
      const auth = apiKey ? { Authorization: `Bearer ${apiKey}` } : { 'X-Blockmetric-Access': 'public' }
      // "(keyless)" lets the API tell traffic without a key apart, as the SDKs do since 0.6.0.
      res = await fetch(url, { headers: { ...auth, Accept: 'application/json', 'User-Agent': apiKey ? USER_AGENT : `${USER_AGENT} (keyless)` }, signal: ctrl.signal })
      text = await res.text()
    } catch (e) {
      if (signal?.aborted) throw e
      throw new ToolError(`Network error calling the Blockmetric API: ${ctrl.signal.reason?.message ?? e?.message ?? e}`, { code: 'network_error' })
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      throw new ToolError(`The API answered HTTP ${res.status} without JSON.`, { code: 'invalid_response', status: res.status })
    }
    if (res.ok) return body
    const wait = attempt === 0 ? retryDelayMs(res.status, res.headers.get('retry-after')) : null
    if (wait !== null) {
      await sleep(wait, signal)
      continue
    }
    const e = body?.error ?? {}
    const details = { code: e.code ?? 'http_error', status: res.status, doc_url: e.doc_url ?? null, request_id: e.request_id ?? res.headers.get('x-request-id'), param: e.param ?? null }
    if (!apiKey && (res.status === 401 || res.status === 429))
      throw new ToolError(
        `${e.message ?? `HTTP ${res.status}`} Keyless access (no key) is limited to free-tier data, ${PUBLIC_HISTORY_LABEL} of history, ${PUBLIC_LIMITS.perMinute} requests per minute and ${PUBLIC_LIMITS.perDay} per day. A free personal developer key (Blockmetric account page, /account/api) raises the history to ${FREE_KEY_HISTORY_LABEL} and gives the key's own limits; paid plans add history and coins. Set it in this MCP server's env: "env": { "BLOCKMETRIC_API_KEY": "bm_live_…" }.`,
        details,
      )
    throw new ToolError(e.message ?? `HTTP ${res.status}`, details)
  }
}

// ---- Tool helpers -----------------------------------------------------------------------------------------------------

/**
 * Third-party text in a tool's text answer: wallet names, labels and the
 * titles of events, movements and incidents (they can carry a vault, protocol or wallet name chosen by someone else)
 * appear JSON-quoted, never bare, so an agent reads them as data, and the quoted part parses back with JSON.parse.
 * INSTRUCTIONS says the same. structuredContent keeps the API's fields unchanged.
 */
export const quoted = (s) => JSON.stringify(String(s))
/** Label sources that name a cited source (an evidence link, or a curated label without one); anything else is self-chosen. */
const citedLabel = (src) => typeof src === 'string' && (/^https?:\/\//i.test(src) || src === 'curated-label')
/** A wallet's name for the text answer: `label: "…"` for a cited label, `name (user-set): "…"` for a self-chosen one. */
export function walletName(label, labelSource) {
  if (label === null || label === undefined || label === '') return null
  return citedLabel(labelSource) ? `label: ${quoted(label)}` : `name (user-set): ${quoted(label)}`
}

/** A shallow copy without the given keys (trims bulky arrays from structuredContent). */
const omit = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)))
const clampInt = (v, def, min, max) => (v === undefined ? def : Math.max(min, Math.min(max, Math.trunc(v))))
const upper = (c) => (typeof c === 'string' ? c.toUpperCase() : c)

/**
 * Heatmap column interval for a window: the finest one whose column cap covers it (15m ≤ 7 days, 1h ≤ 30 days, 4h ≤ 90
 * days, 12h ≤ 1 year, then 1d up to HEATMAP_MAX_HOURS).
 */
export const heatmapTfFor = (hours) => (hours <= 168 ? '15m' : hours <= 720 ? '1h' : hours <= 2160 ? '4h' : hours <= 8760 ? '12h' : '1d')

/** Longest window per heatmap interval in hours (its column cap: 720 1m columns, 864 5m, 672 15m, 720 1h, 540 4h, 730 12h, 1095 1d). */
export const HEATMAP_TF_HOURS = { '1m': 12, '5m': 72, '15m': 168, '1h': 720, '4h': 2160, '12h': 8760, '1d': 26280 }

/**
 * The interval for a window among the intervals an access opens (GET /me access.heatmapTimeframes): the one
 * heatmapTfFor names when it is open, else the finest open interval whose cap covers the window, else the coarsest
 * open one (the window is then cut to its cap). null when none of them is a known interval.
 */
export function heatmapTfWithin(hours, allowed) {
  const open = Object.keys(HEATMAP_TF_HOURS).filter((tf) => Array.isArray(allowed) && allowed.includes(tf))
  if (!open.length) return null
  const want = heatmapTfFor(hours)
  if (open.includes(want)) return want
  return open.find((tf) => tf !== '1m' && HEATMAP_TF_HOURS[tf] >= hours) ?? open[open.length - 1]
}

/** Point spacings of GET /orderbook/{coin}/depth (stepMinutes) and the points per venue get_orderbook view depth asks for. */
const DEPTH_STEPS = [1, 5, 15, 30, 60, 240, 720, 1440]
const DEPTH_POINTS = 48

/**
 * get_orderbook view depth (API 1.90.0): the depth bands of every venue over a window, from GET /orderbook/{coin}/depth.
 * The smallest spacing that keeps at most DEPTH_POINTS points per venue; per venue the newest point, the change of the
 * 1 % depth against the first point and the range of the 1 % depth on both sides.
 */
async function orderbookDepthView(a, signal, api) {
  const hours = clampInt(a.hours, 24, 1, BOOK_MAX_HOURS)
  const stepMinutes = DEPTH_STEPS.find((s) => (hours * 60) / s <= DEPTH_POINTS) ?? DEPTH_STEPS[DEPTH_STEPS.length - 1]
  const res = await api('/orderbook/{coin}/depth', { venue: a.venue, hours, stepMinutes }, signal, { coin: a.coin })
  const d = res.data
  const points = d.points ?? []
  const structured = { view: 'depth', coin: d.coin, from: d.from, to: d.to, stepMinutes: d.stepMinutes, bands: d.bands, venues: d.venues, points, meta: res.meta }
  if (!points.length) return { text: `No stored order book depth of ${d.coin} from ${d.from} to ${d.to}. ${footer(res.meta)}`, structured }
  const lines = [`${d.coin} order book depth ${d.from} → ${d.to} (${d.stepMinutes}-minute points, bid and ask USD within 0.5 %, 1 % and 2 % of the mid):`]
  for (const venue of d.venues) {
    const vp = points.filter((p) => p.venue === venue)
    if (!vp.length) continue
    const first = vp[0]
    const last = vp[vp.length - 1]
    const one = vp.map((p) => p.bid1 + p.ask1)
    const partial = [...new Set(vp.flatMap((p) => p.partial ?? []))]
    lines.push(
      `  ${venue} at ${last.t} (mid ${price(last.mid)}): ±0.5% bids ${usd(last.bid05)} / asks ${usd(last.ask05)}, ±1% bids ${usd(last.bid1)} / asks ${usd(last.ask1)}, ±2% bids ${usd(last.bid2)} / asks ${usd(last.ask2)}; ±1% since ${first.t}: bids ${usd(first.bid1)} → ${usd(last.bid1)}, asks ${usd(first.ask1)} → ${usd(last.ask1)}; both sides ±1% ranged ${usd(Math.min(...one))} to ${usd(Math.max(...one))} over ${vp.length} points${partial.length ? ` (book ended before the band edge in ${partial.join(', ')}: lower bounds)` : ''}.`,
    )
  }
  lines.push(footer(res.meta))
  return { text: lines.join('\n'), structured }
}

// Upper limits of the windows: the REST maxima (the plan history of Desk and Business; the API clamps each plan to its own
// history and says so in meta.warnings, which the footer passes on). /heatmap/{coin}: the 1d column cap;
// /liquidations/summary: LIQUIDATION_TOTALS_MAX_DAYS x 24; /flow/{coin} and /tape: the full order-flow tier (FULL_FLOW_HOURS).
export const HEATMAP_MAX_HOURS = 26280
export const LIQUIDATIONS_MAX_HOURS = 26280
/** Longest window of GET /liquidations/by-price: 3 years like the endpoint, the plan history cuts it. */
export const LIQ_BY_PRICE_MAX_HOURS = 26280
/** Longest window of the summing reads (GET /exchange-flows, /cohorts/{coin}/whales-vs-crowd): 3 years, the plan history cuts it. */
export const WINDOW_MAX_HOURS = 26280
// Order flow: everything stored (Desk and Business). The order book over time: 3 years per request.
export const FLOW_MAX_HOURS = 87600
export const BOOK_MAX_HOURS = 26280
export const TAPE_MAX_MINUTES = FLOW_MAX_HOURS * 60

/** Largest clusters of the newest heatmap column with a snapshot, split by side of the mark. */
export function heatmapClusters(h, top = 5) {
  let last = h.times.length - 1
  if (Array.isArray(h.hasSnapshot)) while (last >= 0 && h.hasSnapshot[last] === false) last--
  if (last < 0) return null
  let mark = null
  for (let i = last; mark === null && i >= 0; i--) mark = h.mark[i] ?? null
  const rows = h.prices.map((p, i) => {
    const longUsd = h.longCells[last]?.[i] ?? 0
    const shortUsd = h.shortCells[last]?.[i] ?? 0
    return { price: p, usd: longUsd + shortUsd, longUsd, shortUsd, distance: mark ? (p - mark) / mark : null }
  })
  const live = rows.filter((r) => r.usd > 0)
  const by = (xs) => [...xs].sort((a, b) => b.usd - a.usd).slice(0, top)
  return {
    time: h.times[last],
    mark,
    longUsd: live.reduce((s, r) => s + r.longUsd, 0),
    shortUsd: live.reduce((s, r) => s + r.shortUsd, 0),
    above: mark ? by(live.filter((r) => r.price >= mark)) : [],
    below: mark ? by(live.filter((r) => r.price < mark)) : by(live),
  }
}

const clusterLine = (c) => `  ${price(c.price)} (${signedPct(c.distance)} from mark): ${usd(c.usd)}${c.longUsd && c.shortUsd ? ` (longs ${usd(c.longUsd)}, shorts ${usd(c.shortUsd)})` : c.shortUsd ? ' shorts' : ' longs'}`

/** Default floor of the latest-liquidations list of get_liquidations (USD; the totals count every size). */
export const LATEST_LIQUIDATIONS_MIN_USD = 10_000

const obj = (properties, required) => ({ type: 'object', properties, ...(required ? { required } : {}), additionalProperties: false })
const limitProp = (def, max, what = 'rows') => ({ type: 'integer', minimum: 1, maximum: max, description: `Number of ${what} (default ${def}, at most ${max}).` })

// ---- query_api ----------------------------------------------------------------------

/** Paths query_api may call: every GET path of the generated OpenAPI table (OPERATION_PARAMS; no stream, no OpenAPI document). */
export const QUERY_API_PATHS = Object.keys(OPERATION_PARAMS)
/** Largest structuredContent.data of one query_api answer (characters of JSON); longer lists are shortened. */
export const QUERY_API_MAX_CHARS = 60_000
/** Largest JSON part of the text answer (the whole answer stays in structuredContent). */
const QUERY_API_TEXT_CHARS = 12_000
/** A path value without a pattern in the spec: a coin, venue or address, never a separator of its own. */
const PATH_VALUE = /^[A-Za-z0-9][A-Za-z0-9:._-]{0,99}$/
const pathNames = (template) => [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1])

/** What is wrong with a query_api call (path, params), or null: path values against the spec, only known query parameters. */
export function queryApiProblem(path, params) {
  if (!Object.hasOwn(OPERATION_PARAMS, path)) return `unknown path ${String(path).slice(0, 80)} (one of: ${QUERY_API_PATHS.join(', ')})`
  if (typeof params !== 'object' || params === null || Array.isArray(params)) return '"params" must be an object'
  const names = pathNames(path)
  const spec = (PATH_PARAMS ?? {})[path] ?? {}
  for (const n of names) {
    const v = params[n]
    if (v === undefined || v === null || v === '') return `${path} needs params.${n}`
    const s = String(v)
    const p = spec[n] ?? {}
    if (p.enum && !p.enum.includes(s)) return `params.${n} must be one of: ${p.enum.join(', ')}`
    if (p.pattern ? !new RegExp(p.pattern).test(s) : !PATH_VALUE.test(s)) return `params.${n} has an invalid format`
  }
  const known = OPERATION_PARAMS[path]
  for (const [k, v] of Object.entries(params)) {
    if (names.includes(k)) continue
    if (!Object.hasOwn(known, k)) return `unknown parameter "${k}" for ${path} (known: ${[...names, ...Object.keys(known).filter((x) => x !== 'format')].join(', ') || 'none'})`
    if (!['string', 'number', 'boolean'].includes(typeof v)) return `params.${k} must be a string, a number or a boolean`
    if (k === 'format' && v !== 'json') return 'query_api answers JSON only; download csv or ndjson with the REST API'
    const e = known[k].enum
    if (e && !e.includes(String(v))) return `params.${k} must be one of: ${e.join(', ')}`
  }
  return null
}

/** The path values and the query of a checked query_api call. */
export function splitQueryApiParams(path, params) {
  const names = pathNames(path)
  const pathValues = {}
  const query = {}
  for (const [k, v] of Object.entries(params)) {
    if (names.includes(k)) pathValues[k] = String(v)
    else if (k !== 'format') query[k] = v
  }
  return { pathValues, query }
}

const capArrays = (v, cap) =>
  Array.isArray(v) ? v.slice(0, cap).map((x) => capArrays(x, cap)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, capArrays(x, cap)])) : v

/** The value as it is when its JSON fits maxChars, else with every list cut to the largest length that fits. */
export function fitJson(value, maxChars) {
  const json = JSON.stringify(value)
  if (json === undefined || json.length <= maxChars) return { value, truncated: false, cap: null }
  for (const cap of [500, 200, 100, 50, 20, 10, 5, 2]) {
    const v = capArrays(value, cap)
    if (JSON.stringify(v).length <= maxChars) return { value: v, truncated: true, cap }
  }
  return { value: capArrays(value, 1), truncated: true, cap: 1 }
}

/**
 * One GET of a path template and its answer as a tool result: a headline with the request, the JSON of data (lists
 * shortened to fit, `truncated` says so), the next-page hint and the credit footer. Shared by the endpoint tools and the
 * deprecated query_api. `cursorName` is how the model passes the cursor back.
 */
async function runEndpoint(path, pathValues, query, signal, api, cursorName = 'cursor') {
  const res = await api(path, query, signal, pathValues)
  const fitted = fitJson(res?.data ?? null, QUERY_API_MAX_CHARS)
  const shown = path.replace(/\{(\w+)\}/g, (_, k) => encodeURIComponent(String(pathValues[k])))
  const json = JSON.stringify(fitted.value) ?? 'null'
  const lines = [
    `GET ${shown}${qs(path, query)}${fitted.truncated ? ` (lists shortened to ${fitted.cap} items to fit; narrow the request or use fields=, limit= or a cursor)` : ''}:`,
    json.length > QUERY_API_TEXT_CHARS ? `${json.slice(0, QUERY_API_TEXT_CHARS)} … (the whole answer is in structuredContent.data)` : json,
  ]
  if (res?.meta?.nextCursor) lines.push(`Next page: ${cursorName} = ${quoted(res.meta.nextCursor)}.`)
  lines.push(footer(res?.meta))
  return { text: lines.join('\n'), structured: { data: fitted.value, truncated: fitted.truncated, meta: res?.meta ?? null } }
}

// ---- Endpoint tools ------------------------------------------------------------

const intArg = (min, max, description) => ({ type: 'integer', minimum: min, maximum: max, description })
const numArg = (min, max, description) => ({ type: 'number', ...(min !== null ? { minimum: min } : {}), ...(max !== null ? { maximum: max } : {}), description })
const strArg = (description, pattern) => ({ type: 'string', ...(pattern ? { pattern } : {}), description })
const FIELDS = strArg('Comma-separated row fields to keep (e.g. t,hl,binance); every other field is left out, so long lists fit.', '^[A-Za-z0-9_]{1,40}(,[A-Za-z0-9_]{1,40}){0,63}$')
const CURSOR = strArg('Older rows: the cursor of the previous answer (keep the other arguments unchanged).', '^[A-Za-z0-9_-]{1,400}$')

/**
 * A named read-only tool for one API path: its arguments are the path's own parameters with their API names, enums
 * from the generated OpenAPI table (PATH_PARAMS / OPERATION_PARAMS), so a new enum value reaches the tool with the next
 * generation; the answer is the endpoint's JSON (runEndpoint). tests/integration/mcp-endpoint-tools-2026-12-21.test.ts
 * keeps every argument a real parameter of the path.
 */
function endpointTool({ name, title, path, description, props, required }) {
  const properties = {}
  for (const [k, s] of Object.entries(props)) properties[k] = withEnum(s, PATH_PARAMS?.[path]?.[k]?.enum ?? paramEnum(path, k))
  const names = pathNames(path)
  return {
    name,
    title,
    description,
    endpoint: path,
    inputSchema: obj(properties, (required ?? names).length ? (required ?? names) : undefined),
    async run(a, signal, api = httpApi) {
      const pathValues = {}
      const query = {}
      for (const [k, v] of Object.entries(a ?? {})) {
        if (names.includes(k)) pathValues[k] = String(v)
        else query[k] = v
      }
      return runEndpoint(path, pathValues, query, signal, api)
    },
  }
}

export const ENDPOINT_TOOLS = [
  endpointTool({
    name: 'get_long_short_history',
    title: 'Long/short ratio history',
    path: '/long-short/{coin}/history',
    description:
      'The long/short history of one coin, oldest first: per 5-minute, hourly or daily bucket the tracked Hyperliquid positions (USD and wallets per side, ratio) and the account ratios of the exchanges that publish them, as far back as each history reaches. Nothing is interpolated: a bucket without a stored value is missing. Use it for "how did the BTC long/short ratio move this month?"; for the ratio now and its changes over 4 h to 1 y use get_long_short.',
    props: { coin: COIN, tf: strArg('Bucket size: 5m, 1h (default) or 1d.'), from: isoTime('Start, inside the plan history.'), to: isoTime('End, exclusive (default now).'), limit: intArg(1, 500, 'Buckets per page (default 500, the newest of the window).'), cursor: CURSOR, fields: FIELDS },
  }),
  endpointTool({
    name: 'get_spot_pairs',
    title: 'Hyperliquid spot pairs',
    path: '/candles/spot-pairs',
    description:
      'The Hyperliquid spot pairs quoted in USDC, largest 24h volume first: the pair key to pass as the coin of get_candles with market spot (e.g. @142 or PURR/USDC), base and quote token, 24h volume in USD, whether it is the canonical pair of its token and whether its candles are live. Use it to find a spot pair before asking for its candles.',
    props: { limit: intArg(1, 5000, 'Number of pairs (default every pair).'), fields: FIELDS },
    required: [],
  }),
  endpointTool({
    name: 'get_spot_pair_history',
    title: 'Hyperliquid spot pair history',
    path: '/spot-pairs/{pair}/history',
    description:
      'The stored market context of one Hyperliquid spot pair, oldest first: per reading mark, mid, price 24 h before, 24h notional volume, circulating and total supply, every 5 minutes for pairs with $10,000+ of 24h volume, else hourly (and hourly after 35 days). Use it for "how did the supply or volume of PURR move this month?"; find the pair with get_spot_pairs first.',
    props: { pair: strArg('Pair key (@142), token name (PURR) or BASE/QUOTE (PURR/USDC).'), from: isoTime('Start, inside the plan history.'), to: isoTime('End, exclusive (default now).'), limit: intArg(1, 5000, 'Readings per page (default 288).'), cursor: strArg('Next page: the cursor of the previous answer (keep the other arguments unchanged).', '^[A-Za-z0-9_-]{1,400}$') },
  }),
  endpointTool({
    name: 'get_open_interest_by_price',
    title: 'Open interest added per price band',
    path: '/heatmap/{coin}/open-interest',
    description:
      'Where open interest was added and removed per price band over a window: the "open interest added at this price" layer of the heatmap, from the stored open interest and mark price of each venue in 5-minute steps (addedUsd, removedUsd, net per band). venue all (default) sums the exchanges of the heatmap; one venue at a time for the others. Use it for "at which prices did BTC open interest build up today?".',
    props: { coin: COIN, hours: intArg(1, 720, 'Window in hours (default 24), inside the plan heatmap history.'), from: isoTime('Window start instead of hours.'), to: isoTime('Window end (default now).'), venue: strArg('Venue: all (default) or one venue.'), bandPct: numArg(0.1, 5, 'Band width in percent of the price (default 0.5).') },
  }),
  endpointTool({
    name: 'get_liquidation_wallets',
    title: 'Wallets behind a liquidation level',
    path: '/heatmap/{coin}/wallets',
    description:
      'The tracked Hyperliquid wallets whose position in a coin would be liquidated in a price band right now: size, side, leverage, liquidation price, distance from the mark and a link to the wallet page. Ask for a band (lo and hi), the heatmap row holding a price (price), or the largest levels above and below the mark (clusters, default 3). Use it for "who gets liquidated if BTC drops to 90,000?". Now only; reconstructed history has no wallets.',
    props: { coin: COIN, lo: numArg(0, null, 'Lower band edge in USD (needs hi; at most 20 % of the price wide).'), hi: numArg(0, null, 'Upper band edge in USD (needs lo).'), price: numArg(0, null, 'Instead of lo / hi: the heatmap row holding this price.'), clusters: intArg(1, 10, 'Instead of a band: the N largest levels above and below the mark (default 3).'), side: strArg('long or short (optional).'), minUsd: numArg(0, null, 'Minimum position notional in USD (default 0).'), limit: intArg(1, 100, 'Wallets per band (default 20).') },
  }),
  endpointTool({
    name: 'get_position_concentration',
    title: 'Position concentration of a coin',
    path: '/markets/{coin}/concentration',
    description:
      'How concentrated the tracked Hyperliquid positions of one coin are: the share of the long and of the short notional held by the largest one, five and ten wallets (top1, top5, top10), the number of wallets and the notional per side, the largest single position with its share, and the change over 24 hours among wallets tracked that long. Use it for "do a few whales hold most of the ETH shorts?".',
    props: { coin: COIN },
  }),
  endpointTool({
    name: 'get_vaults',
    title: 'Hyperliquid vaults',
    path: '/vaults',
    description:
      'Hyperliquid vaults with TVL, APR, PnL (day, week, month, all time), leader, age, followers and commission, sorted by the chosen column. Keyless and free keys read the 25 largest open vaults; Pro and up every vault, search, closed vaults and a minimum TVL. Use it for "which Hyperliquid vaults made the most this month?".',
    props: { sort: strArg('Sort column: tvl (default), apr, pnl_month, pnl_week, pnl_all, followers or age.'), minTvl: numArg(0, null, 'Minimum TVL in USD (Pro and up).'), closed: { type: 'boolean', description: 'Include closed vaults (Pro and up); default false.' }, q: strArg('Search in name, vault or leader address (Pro and up).', '^[\\w .:-]{1,60}$'), limit: intArg(1, 500, 'Number of vaults (default 50).') },
    required: [],
  }),
  endpointTool({
    name: 'get_hyperliquid_protocol',
    title: 'Hyperliquid protocol state',
    path: '/hyperliquid/protocol',
    description:
      'The Hyperliquid protocol state: the Assistance Fund buybacks (HYPE bought, USD spent and average price over 24 h, 7 d, 30 d and since the start, per UTC day, the newest fills), its holdings, the HYPE supply and HLP (TVL, APR, PnL, account value over time). Use it for "how much HYPE did the Assistance Fund buy this week?".',
    props: { days: intArg(1, 3650, 'UTC days of daily figures (default 30), inside the plan history.'), recent: intArg(0, 100, 'Newest buyback fills to list (default 20).') },
    required: [],
  }),
  endpointTool({
    name: 'get_correlation',
    title: 'Correlation and beta to BTC',
    path: '/correlation',
    description:
      'Correlation and beta of daily returns to BTC per coin over the windows of the plan (30 days keyless, 30 and 90 days with a free key, up to 365 days on Pro and up), from stored daily candles; a window with less than 80 % of its days is null. Default: the largest Hyperliquid coins by open interest. Use it for "which altcoins move most with BTC?".',
    props: { coins: strArg('Up to 50 comma-separated coins, e.g. ETH,SOL,kPEPE (default the largest by open interest).', '^[A-Za-z0-9][A-Za-z0-9:._-]{0,39}(?:,[A-Za-z0-9][A-Za-z0-9:._-]{0,39}){0,49}$'), limit: intArg(1, 100, 'Number of coins (default 40).') },
    required: [],
  }),
  endpointTool({
    name: 'get_cluster_observations',
    title: 'Liquidation cluster observations',
    path: '/scoreboard/observations',
    description:
      'The single liquidation clusters behind the hit rates, newest first: each large cluster of the tracked Hyperliquid positions as recorded (price bucket, USD, positions, mark and distance then, rank) with its outcome for one horizon: reached (with the time it took), not_reached or open. Filters coin, side, outcome, horizon (4, 24 or 72 h), from, to. Use it to check single cases; for the rates use get_cluster_hit_rates.',
    props: { coin: { ...COIN, description: 'Only this coin (optional).' }, side: strArg('long or short: the side the cluster would liquidate (optional).'), outcome: strArg('reached, not_reached or open (optional).'), horizon: { type: 'integer', description: 'Horizon in hours: 4, 24 (default) or 72.' }, from: isoTime('Observed at or after this time.'), to: isoTime('Observed before this time (default now).'), limit: intArg(1, 1000, 'Number of observations (default 100).'), cursor: CURSOR, fields: FIELDS },
    required: [],
  }),
  endpointTool({
    name: 'get_spot_perp_flow',
    title: 'CVD spot vs perp',
    path: '/flow/{coin}/spot-perp',
    description:
      'Whether spot or the perpetual market is doing the net buying of a coin: taker buy and sell USD and the net delta of the spot markets and of every perpetual venue over the same bars, the cumulative deltas (CVD) from the first common bar, and the perp of the spot venues alone. Bars missing on either side are left out, never zero. Use it for "is the BTC rally spot-led or perp-led?".',
    props: { coin: COIN, hours: intArg(1, 26280, 'Window in hours (default 24), inside the plan order-flow history.'), from: isoTime('Window start instead of hours.'), stepMinutes: { type: 'integer', description: 'Bar size in minutes: 1, 5, 15, 60, 240 or 1440 (default about 360 bars).' } },
  }),
  endpointTool({
    name: 'get_daily_positions',
    title: 'Daily positions on DEX venues',
    path: '/positions/daily',
    description:
      'The daily snapshot of the positions on the DEX venues that keep only the current state per account (venue lighter, lighter_rh, dydx or gmx; every UTC day stores the positions read that day): per day positions, accounts, long and short notional and the long share for one coin or ALL, plus the largest positions of the newest day with account, side, size, entry and liquidation price. Use it for "how did dYdX BTC positioning change this month?".',
    props: { venue: strArg('lighter, lighter_rh, dydx or gmx.'), coin: { ...COIN, description: 'Coin, or ALL (default) for every position of the venue.' }, days: intArg(1, 3650, 'UTC days back (default 30), inside the plan history.'), limit: intArg(1, 500, 'Largest positions of the newest day (default 20).') },
    required: ['venue'],
  }),
  endpointTool({
    name: 'get_dex_markets',
    title: 'DEX market series',
    path: '/dex-markets/{venue}',
    description:
      'The market series of the DEX venues dydx and gmx: without coin the newest 5-minute bucket of every market, with coin that market over the window. Per row the oracle mark, open interest as the venue counts it (dYdX one side, GMX long plus short), the hourly funding of the long side and, for GMX, each side’s own rate. Use it for "what are GMX long and short funding rates on ETH?".',
    props: { venue: strArg('dydx or gmx.'), coin: strArg('A market of the venue, e.g. BTC (optional): its series over the window.'), hours: intArg(1, 26280, 'Window in hours with coin (default 24), inside the plan history.') },
  }),
]

// ---- Funding views (get_funding view=…) ------------

/** view current: funding now per coin and venue (GET /funding). */
async function fundingNow(a, signal, api) {
  const res = await api('/funding', { coin: a.coin, limit: clampInt(a.limit, 10, 1, 50) }, signal)
  const lines = res.data.length
    ? ['Annualised funding (APR) per venue:', ...res.data.map((r) => `  ${r.coin}: ${VENUES.filter((v) => r.byVenue[v]).map((v) => `${v} ${pct(r.byVenue[v].fundingApr)}`).join(', ')}${r.aprSpread !== null ? `; spread ${pct(r.aprSpread)}` : ''}`)]
    : ['No funding data for this filter.']
  lines.push(footer(res.meta))
  return { text: lines.join('\n'), structured: { view: 'current', funding: res.data, meta: res.meta } }
}

/** view predicted: the predicted next rate per coin and venue (GET /funding/predicted). */
async function fundingPredicted(a, signal, api) {
  const res = await api('/funding/predicted', { coin: a.coin, limit: clampInt(a.limit, 10, 1, 50) }, signal)
  const cell = (v, c) => `${v} ${pct(c.fundingApr)}${c.intervalHours !== 1 ? ` (every ${c.intervalHours} h)` : ''}${c.nextFundingTime ? ` next ${c.nextFundingTime}` : ''}`
  const lines = res.data.length
    ? ['Predicted next funding (APR) per venue:', ...res.data.map((r) => `  ${r.coin}: ${VENUES.filter((v) => r.byVenue[v]).map((v) => cell(v, r.byVenue[v])).join(', ')}`)]
    : ['No predicted funding for this filter.']
  lines.push(footer(res.meta))
  return { text: lines.join('\n'), structured: { view: 'predicted', predicted: res.data, meta: res.meta } }
}

/** view spreads: highest and lowest venue per coin (GET /funding/spreads). */
async function fundingSpreads(a, signal, api) {
  const res = await api('/funding/spreads', { coin: a.coin, basis: a.basis, minOiUsd: a.min_oi_usd, limit: clampInt(a.limit, 10, 1, 50) }, signal)
  const leg = (l) => `${l.venue} ${l.fundingApr === null ? 'rate withheld' : pct(l.fundingApr)}`
  const lines = res.data.length
    ? [`Funding spreads (${a.basis ?? 'current'} rates, annualised), widest first:`, ...res.data.map((r) => `  ${r.coin}: ${pct(r.spreadApr)} a year (${pct(r.spreadDaily, 3)} a day), high ${leg(r.high)}, low ${leg(r.low)}${r.minOpenInterestUsd !== null ? `, thinner leg OI ${usd(r.minOpenInterestUsd)}` : ''}`)]
    : ['No funding spreads for this filter.']
  lines.push("A spread between two venues' rates is not an executable return (fees, price moves, funding times and margin).", footer(res.meta))
  return { text: lines.join('\n'), structured: { view: 'spreads', spreads: res.data, meta: res.meta } }
}

/** view heatmap: funding per UTC day of the largest coins of one venue (GET /funding/heatmap). */
async function fundingHeatmap(a, signal, api) {
  const res = await api('/funding/heatmap', { venue: a.venue, days: a.days, coin: a.coin }, signal)
  const d = res.data
  const limit = clampInt(a.limit, 10, 1, 30)
  const rows = (d.coins ?? []).slice(0, limit)
  const lines = []
  if (!d.columns?.length) lines.push(`The funding heatmap of ${d.venue} has no stored view yet; ask again in a few minutes.`)
  else if (!rows.length) lines.push(`No funding rows for this filter on ${d.venue}.`)
  else {
    lines.push(`Funding on ${d.venue}, ${d.columns.length} ${d.step === 'week' ? 'weekly' : 'daily'} column${d.columns.length === 1 ? '' : 's'} from ${d.from} to ${d.to} (cumulative: what a 1x long paid per dollar; negative = it received):`)
    for (const c of rows) {
      const i = c.hours.length - 1
      lines.push(`  ${c.coin}: cumulative ${pct(c.cumulative.funding, 3)} (average ${pct(c.cumulative.apr)} APR), ${c.cumulative.hoursCovered} of ${c.cumulative.hoursInRange} hours covered${i >= 0 && c.hours[i] > 0 ? `; last column ${pct(c.funding[i], 4)} over ${c.hours[i]} h` : ''}`)
    }
  }
  if (d.preparing?.length) lines.push(`Still being prepared from the stored history: ${d.preparing.join(', ')}.`)
  if (d.stale) lines.push(`This view was built at ${d.builtAt} and is older than usual.`)
  lines.push(footer(res.meta))
  return {
    text: lines.join('\n'),
    structured: { view: 'heatmap', venue: d.venue, days: d.days, step: d.step, from: d.from, to: d.to, coins: rows.map((c) => ({ coin: c.coin, openInterestOneSideUsd: c.openInterestOneSideUsd ?? null, openInterestUsd: c.openInterestUsd, cumulative: c.cumulative })), preparing: d.preparing ?? [], meta: res.meta },
  }
}

/** view predicted_history: the predicted funding of one coin in 15-minute slots (GET /funding/predicted/{coin}/history). */
async function fundingPredictedHistory(a, signal, api) {
  const hours = clampInt(a.hours, 24, 1, 250)
  const from = new Date(Date.now() - hours * 3_600_000).toISOString()
  const res = await api('/funding/predicted/{coin}/history', { venue: a.venue, from, limit: Math.min(1000, hours * 4) }, signal, { coin: a.coin })
  const rows = res.data ?? []
  const coin = upper(a.coin)
  if (!rows.length) return { text: `No stored predicted funding for ${coin} in this window. ${footer(res.meta)}`, structured: { view: 'predicted_history', coin, slots: 0, byVenue: {}, points: [], meta: res.meta } }
  const byVenue = {}
  for (const v of VENUES) {
    const pts = rows.filter((r) => r.byVenue?.[v]).map((r) => ({ t: r.t, apr: r.byVenue[v].fundingApr }))
    if (!pts.length) continue
    const aprs = pts.map((p) => p.apr)
    byVenue[v] = { slots: pts.length, first: pts[0], last: pts[pts.length - 1], high: Math.max(...aprs), low: Math.min(...aprs), intervalHours: rows.findLast((r) => r.byVenue?.[v]).byVenue[v].intervalHours }
  }
  const lines = [`${coin} predicted funding (APR), ${rows.length} slots of 15 minutes from ${rows[0].t} to ${rows[rows.length - 1].t}:`]
  for (const [v, s] of Object.entries(byVenue)) lines.push(`  ${v}: ${pct(s.first.apr)} then ${pct(s.last.apr)} now, range ${pct(s.low)} to ${pct(s.high)}${s.intervalHours !== 1 ? `, paid every ${s.intervalHours} h` : ''}`)
  lines.push('Newest slots (time, APR per venue):', ...rows.slice(-6).map((r) => `  ${r.t} ${Object.entries(r.byVenue).map(([v, c]) => `${v} ${pct(c.fundingApr)}`).join(', ')}`))
  lines.push(footer(res.meta))
  const cut = cutInfo([['points', rows, 50]])
  return { text: cutText(lines, cut), structured: { view: 'predicted_history', coin, from: rows[0].t, to: rows[rows.length - 1].t, slots: rows.length, byVenue, points: rows.slice(-50), ...cutField(cut), meta: res.meta } }
}

/** view interval_changes: observed changes of the funding interval per venue and coin (GET /funding/interval-changes, API 1.84.0). */
async function fundingIntervalChanges(a, signal, api) {
  const days = clampInt(a.days, 30, 1, LIQUIDATIONS_MAX_HOURS / 24)
  const from = new Date(Date.now() - days * 86_400_000).toISOString()
  const limit = clampInt(a.limit, 20, 1, 50)
  const res = await api('/funding/interval-changes', { coin: a.coin, venue: a.venue, from, limit }, signal)
  const rows = res.data ?? []
  const what = `${a.coin ? `${upper(a.coin)} ` : ''}funding interval changes${a.venue ? ` on ${a.venue}` : ''} in the last ${days} days`
  if (!rows.length) return { text: `No ${what}. ${footer(res.meta)}`, structured: { view: 'interval_changes', days, changes: [], meta: res.meta } }
  const lines = [`${rows.length}${res.meta?.nextCursor ? '+' : ''} ${what}, newest first (the change happened between the two times):`]
  for (const r of rows) lines.push(`  ${r.coin} ${r.venue}: every ${r.oldIntervalHours} h -> every ${r.newIntervalHours} h, between ${r.lastSeenOld} and ${r.firstSeenNew}`)
  lines.push(footer(res.meta))
  return { text: lines.join('\n'), structured: { view: 'interval_changes', days, changes: rows, meta: res.meta } }
}

/** The arguments each funding view reads (get_funding refuses the others, so an agent learns which view it meant). */
export const FUNDING_VIEWS = {
  current: { run: fundingNow, args: ['coin', 'limit'] },
  predicted: { run: fundingPredicted, args: ['coin', 'limit'] },
  spreads: { run: fundingSpreads, args: ['coin', 'basis', 'min_oi_usd', 'limit'] },
  heatmap: { run: fundingHeatmap, args: ['venue', 'days', 'coin', 'limit'] },
  predicted_history: { run: fundingPredictedHistory, args: ['coin', 'venue', 'hours'], required: ['coin'] },
  interval_changes: { run: fundingIntervalChanges, args: ['coin', 'venue', 'days', 'limit'] },
}

// ---- Open interest views (get_open_interest) -------------

/** Open interest with every contract counted once (API 1.102.0); where that is not known the figure the exchange publishes. */
const oneSideOi = (c) => c.openInterestOneSideUsd ?? c.openInterestUsd
/** "$5.0B", and the exchange's own figure behind it where it is another one. */
const oiText = (c) =>
  c.openInterestOneSideUsd === null ? `${usd(c.openInterestUsd)} in the exchange’s own counting` : c.openInterestOneSideUsd !== undefined && c.openInterestOneSideUsd !== c.openInterestUsd ? `${usd(c.openInterestOneSideUsd)} (own counting: ${usd(c.openInterestUsd)})` : usd(c.openInterestUsd)
/** Change of one venue between two buckets in one counting: one side where both have it, else as published. */
const sideChange = (a, b) => {
  const k = typeof a.openInterestOneSideUsd === 'number' && typeof b.openInterestOneSideUsd === 'number' ? 'openInterestOneSideUsd' : 'openInterestUsd'
  return a[k] ? (b[k] - a[k]) / a[k] : null
}
/** The one-side sum of an answer, else the sum as published. */
const oneSideTotal = (x) => x.openInterestOneSideUsd ?? x.totalUsd

/** Every venue: open interest now (with each venue's share) and per hourly or daily bucket (GET /open-interest/{coin}). */
async function openInterestVenues(a, signal, api) {
  const tf = a.tf ?? '1h'
  // Without hours: the last 24 hourly buckets, so "now" comes with the day's change per venue (one request).
  const hours = clampInt(a.hours, 24, 1, LIQUIDATIONS_MAX_HOURS)
  const limit = Math.min(366, Math.max(1, Math.ceil(hours / (tf === '1d' ? 24 : 1))))
  const res = await api('/open-interest/{coin}', { tf, limit }, signal, { coin: a.coin })
  const d = res.data
  const nowVenues = VENUES.filter((v) => d.now?.byVenue?.[v])
  // The API's share is of totalUsd; a venue in no total has none.
  const shareOf = (v) => (d.now.byVenue[v].share === null || !(oneSideTotal(d.now) > 0) ? null : oneSideOi(d.now.byVenue[v]) / oneSideTotal(d.now))
  const lines = [
    nowVenues.length
      ? `${d.coin} open interest now${typeof d.now.openInterestOneSideUsd === 'number' ? ', every contract counted once' : ''}: ${usd(oneSideTotal(d.now))} across ${nowVenues.length} venue${nowVenues.length === 1 ? '' : 's'} (${nowVenues.map((v) => `${v} ${oiText(d.now.byVenue[v])}, ${pct(shareOf(v), 1)}`).join('; ')}).`
      : `No current open interest for ${d.coin}.`,
  ]
  const pts = d.points ?? []
  if (pts.length) {
    const first = pts[0]
    const last = pts[pts.length - 1]
    const same = VENUES.filter((v) => first.byVenue[v] && last.byVenue[v])
    lines.push(`${d.tf} buckets from ${first.t} to ${last.t} (${pts.length}): total ${usd(oneSideTotal(first))} to ${usd(oneSideTotal(last))}${same.length ? `; change per venue: ${same.map((v) => `${v} ${signedPct(sideChange(first.byVenue[v], last.byVenue[v]))}`).join(', ')}` : ''}.`)
    lines.push('Newest buckets (time, total, per venue):', ...pts.slice(-6).map((p) => `  ${p.t} ${usd(oneSideTotal(p))}: ${VENUES.filter((v) => p.byVenue[v]).map((v) => `${v} ${usd(oneSideOi(p.byVenue[v]))}`).join(', ')}${p.closed === false ? ' (forming)' : ''}`))
    if (pts.some((p) => VENUES.some((v) => p.byVenue[v]?.unit === 'USDT'))) lines.push('Values marked by the API with unit USDT are the exchange history before our own collection.')
    lines.push('A venue without a value in a bucket is left out of that bucket and of its total: compare totals only between buckets with the same venues.')
  } else lines.push(`No open interest history for ${d.coin} in this window.`)
  lines.push(footer(res.meta))
  const cut = cutInfo([['points', pts, 50]])
  return { text: cutText(lines, cut), structured: { view: 'venues', coin: d.coin, tf: d.tf, now: d.now, points: pts.slice(-50), ...cutField(cut), meta: res.meta } }
}

/** One venue in 5-minute, hourly or daily buckets: first, last, change, high, low (GET /markets/{coin}/history; 1d since API 1.92.0). */
async function openInterestVenue(a, signal, api) {
  const hours = clampInt(a.hours, 24, 1, LIQUIDATIONS_MAX_HOURS)
  const tf = a.tf ?? (hours <= 48 ? '5m' : '1h')
  const limit = tf === '1d' ? Math.min(366, Math.ceil(hours / 24)) : Math.min(5000, Math.ceil((hours * 60) / (tf === '5m' ? 5 : 60)))
  const from = new Date(Date.now() - hours * 3_600_000).toISOString()
  const res = await api('/markets/{coin}/history', { venue: a.venue, tf, from, limit }, signal, { coin: a.coin })
  const d = res.data
  const pts = d.points.filter((p) => Number.isFinite(p.openInterestUsd))
  if (!pts.length) return { text: `No open interest history for ${d.coin} on ${d.venue} in this window. ${footer(res.meta)}`, structured: { view: 'venue', coin: d.coin, venue: d.venue, tf: d.tf, points: [], meta: res.meta } }
  const first = pts[0]
  const last = pts[pts.length - 1]
  // One side for the whole window, or the published figure where the counting is not known in a part of it.
  const oneSide = pts.every((p) => typeof p.openInterestOneSideUsd === 'number')
  const field = oneSide ? 'openInterestOneSideUsd' : 'openInterestUsd'
  const values = pts.map((p) => p[field])
  const high = Math.max(...values)
  const low = Math.min(...values)
  const change = first[field] ? (last[field] - first[field]) / first[field] : null
  const usdt = pts.some((p) => p.openInterestUnit === 'USDT')
  const lines = [
    `${d.coin} open interest on ${d.venue}, ${d.tf} buckets from ${first.t} to ${last.t} (${pts.length}), ${oneSide ? 'every contract counted once' : 'in the exchange’s own counting'}: first ${usd(first[field])}, last ${usd(last[field])} (${signedPct(change)}), high ${usd(high)}, low ${usd(low)}.`,
    'Newest buckets (time, open interest):',
    ...pts.slice(-6).map((p) => `  ${p.t} ${usd(p[field])}${p.closed === false ? ' (forming)' : ''}`),
  ]
  if (usdt) lines.push('Buckets before our own collection are in USDT, the unit of the exchange history.')
  lines.push(footer(res.meta))
  const cut = cutInfo([['points', pts, 50]])
  return {
    text: cutText(lines, cut),
    structured: { ...cutField(cut), view: 'venue', coin: d.coin, venue: d.venue, tf: d.tf, from: first.t, to: last.t, first: first[field], last: last[field], change, high, low, points: pts.slice(-50).map((p) => ({ t: p.t, openInterestOneSideUsd: p.openInterestOneSideUsd ?? null, openInterestUsd: p.openInterestUsd, openInterestUnit: p.openInterestUnit ?? null })), meta: res.meta },
  }
}

// ---- Tools ----------------------------------------------------------------------------------------------------------

export const TOOLS = [
  {
    name: 'get_liquidation_heatmap',
    title: 'Liquidation heatmap',
    description:
      'Where liquidations WOULD happen for one coin: the liquidation heatmap over time built from real tracked Hyperliquid positions. Returns the largest clusters of liquidatable positions above the mark (shorts) and below it (longs) in the newest snapshot, with USD at risk and the distance from the mark. Use it for "where are the liquidation levels / magnets for BTC?". For liquidations that already happened use get_liquidations.',
    inputSchema: obj(
      {
        coin: COIN,
        hours: { type: 'integer', minimum: 1, maximum: HEATMAP_MAX_HOURS, description: `Look-back window in hours (default 24; capped by the plan's heatmap history: no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}; the answer says when it was cut).` },
        tf: withEnum({ type: 'string', description: 'Column interval (default: chosen from hours: 15m up to 7 days, 1h up to 30 days, then 4h, 12h and 1d). Every key opens 5m to 1d within its plan history; without a key 5m, 15m and 1h over 24 hours; 1m needs Desk or Business (plan_required).' }, paramEnum('/heatmap/{coin}', 'tf')),
        to: isoTime('End of the window (default now). Set it to look at the heatmap of an earlier time.'),
        top: { type: 'integer', minimum: 1, maximum: 20, description: 'Clusters per side (default 5).' },
        levels: { type: 'string', enum: ['near', 'all'], description: 'near (default): the rows within ±50% of the price. all: every stored level (longs down to 0, shorts without an upper cap) in equal rows, plus the USD beyond ±50%; needs 5m or coarser columns.' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const asked = clampInt(a.hours, 24, 1, HEATMAP_MAX_HOURS)
      const levels = a.levels === 'all' ? 'all' : undefined
      let tf = a.tf ?? heatmapTfFor(asked)
      let sent = asked
      let note = null
      let res
      // An interval this tool chose itself and the access does not open (keyless access opens 5m, 15m and 1h, so a window
      // over 30 days, which asks for 4h, 12h or 1d, would get 403): the window this access can read with an interval it
      // opens, cut the way the API cuts a window, and a Note says so. An interval the caller named stays an error.
      const switchTf = (access) => {
        const readable = Math.min(asked, Math.max(1, Math.round((access?.historyDays ?? 1) * 24)))
        const pick = heatmapTfWithin(readable, access?.heatmapTimeframes)
        if (!pick) return false
        sent = Math.min(readable, HEATMAP_TF_HOURS[pick])
        note = `Note: ${tf} columns are not open to this access, so ${pick} columns over the last ${sent} h were used instead of ${asked} h (the window this access can read; a free key or a paid plan reads more).`
        tf = pick
        return true
      }
      // Coarser than 1h: GET /me first (not counted against the limits), so the tool call stays one counted request
      // (a 403 is counted like any answer; asking after it made two). Without an answer from /me the 403 path below decides.
      if (a.tf === undefined && asked > HEATMAP_TF_HOURS['1h']) {
        const access = await api('/me', {}, signal).then((r) => r?.data?.access, () => null)
        if (Array.isArray(access?.heatmapTimeframes) && !access.heatmapTimeframes.includes(tf)) switchTf(access)
      }
      try {
        res = await api('/heatmap/{coin}', { tf, hours: sent, to: a.to, cells: 'sides', levels }, signal, { coin: a.coin })
      } catch (e) {
        // Safety net when /me gave no answer or the API disagrees with it: two counted requests.
        if (a.tf !== undefined || note || !(e instanceof ToolError) || e.details.code !== 'plan_required' || e.details.param !== 'tf') throw e
        if (!switchTf((await api('/me', {}, signal))?.data?.access)) throw e
        res = await api('/heatmap/{coin}', { tf, hours: sent, to: a.to, cells: 'sides', levels }, signal, { coin: a.coin })
      }
      // The window the API served (clamped to the plan's heatmap history; the footer says why).
      const hours = appliedValue(res.meta, 'hours', sent)
      const h = res.data
      const c = heatmapClusters(h, clampInt(a.top, 5, 1, 20))
      const tail = note ? `${note}\n${footer(res.meta)}` : footer(res.meta)
      if (!c) return { text: `No heatmap snapshots stored for ${h.coin} in this window. ${tail}`, structured: { coin: h.coin, tf, hours, columns: 0, meta: res.meta } }
      const lines = [
        `${h.coin} liquidation heatmap (last ${hours} h, ${h.times.length} columns of ${h.tf ?? tf}, bucket ${price(h.bucketSize)} USD). Newest snapshot ${c.time}, mark ${price(c.mark)}.`,
        `Liquidatable in the newest snapshot: longs ${usd(c.longUsd)} (below the mark), shorts ${usd(c.shortUsd)} (above).`,
      ]
      if (c.above.length) lines.push('Largest clusters above the mark:', ...c.above.map(clusterLine))
      if (c.below.length) lines.push('Largest clusters below the mark:', ...c.below.map(clusterLine))
      if (h.far) lines.push(`Beyond ±${Math.round(h.far.beyondPct * 100)}% of the price (snapshot ${h.far.at}): longs ${usd(h.far.longUsd)} below, shorts ${usd(h.far.shortUsd)} above${h.far.all ? '; the rows reach every stored level' : ''}.`)
      lines.push(tail)
      return {
        text: lines.join('\n'),
        structured: { coin: h.coin, tf: h.tf ?? tf, hours, columns: h.times.length, from: h.times[0], to: c.time, bucketSize: h.bucketSize, mark: c.mark, newest: { longUsd: c.longUsd, shortUsd: c.shortUsd }, clustersAbove: c.above, clustersBelow: c.below, ...(h.far ? { far: h.far } : {}), updatedAt: h.updatedAt, meta: res.meta },
      }
    },
  },
  {
    name: 'get_liquidation_map',
    title: 'Liquidation map (now)',
    description: 'Current liquidation levels of one coin from tracked Hyperliquid positions: USD of long and short positions per price bucket right now, with totals. A snapshot; for the history over time use get_liquidation_heatmap.',
    inputSchema: obj(
      {
        coin: COIN,
        top: { type: 'integer', minimum: 1, maximum: 20, description: 'Largest buckets per side (default 5).' },
        // API 1.77.0: the leverage filter of the website's heatmap (plans with the filter; the API answers plan_required otherwise)
        ...(supports('/liqmap/{coin}', 'leverage') ? { leverage: { type: 'array', items: { type: 'string', enum: ['1-5', '5-10', '10-25', '25+'] }, uniqueItems: true, minItems: 1, description: 'Only positions in these leverage bands (1-5, 5-10, 10-25, 25+), within ±50% of the mark; plans with the leverage filter.' } } : {}),
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/liqmap/{coin}', { leverage: a.leverage?.length ? a.leverage : undefined }, signal, { coin: a.coin })
      const m = res.data
      const top = clampInt(a.top, 5, 1, 20)
      const rows = m.buckets.map((b) => ({ price: b.px, longUsd: b.longUsd, shortUsd: b.shortUsd, usd: b.longUsd + b.shortUsd, positions: b.positions, distance: m.mark ? (b.px - m.mark) / m.mark : null }))
      const by = (xs) => [...xs].sort((x, y) => y.usd - x.usd).slice(0, top)
      const above = m.mark ? by(rows.filter((r) => r.price >= m.mark)) : []
      const below = m.mark ? by(rows.filter((r) => r.price < m.mark)) : by(rows)
      const lines = [`${m.coin} liquidation levels now${m.leverage ? ` at leverage ${m.leverage.bands.join(', ')}` : ''}: mark ${price(m.mark)}, longs ${usd(m.totals.longUsd)}, shorts ${usd(m.totals.shortUsd)} across ${m.totals.positions} tracked positions.`]
      if (m.leverage) lines.push(`Every leverage band within ±${Math.round(m.leverage.rangePct * 100)}% of the mark: longs ${usd(m.leverage.everyBand.longUsd)}, shorts ${usd(m.leverage.everyBand.shortUsd)} in ${m.leverage.everyBand.positions} positions.`)
      // API 1.93.0: long liquidations below against short liquidations above the mark per band (cumulative)
      if (m.pressure?.bands?.length) lines.push('Liquidation pressure (longs below vs shorts above the mark):', ...m.pressure.bands.map(pressureLine))
      if (above.length) lines.push('Largest levels above the mark:', ...above.map(clusterLine))
      if (below.length) lines.push('Largest levels below the mark:', ...below.map(clusterLine))
      if (!rows.length && !m.far?.buckets?.length) lines.push('No tracked positions with a liquidation price on this coin.')
      // every level beyond ±50 % of the mark (API 1.74.0, once recorded): same buckets, same snapshot
      const farTop = by((m.far?.buckets ?? []).map((b) => ({ price: b.px, longUsd: b.longUsd, shortUsd: b.shortUsd, usd: b.longUsd + b.shortUsd, positions: b.positions, distance: m.mark ? (b.px - m.mark) / m.mark : null })))
      if (m.far) lines.push(`Beyond ±${Math.round(m.far.beyondPct * 100)}% of the mark: longs ${usd(m.far.totals.longUsd)}, shorts ${usd(m.far.totals.shortUsd)} in ${m.far.totals.positions} positions.`, ...(m.totalsAll ? [`Every level: longs ${usd(m.totalsAll.longUsd)}, shorts ${usd(m.totalsAll.shortUsd)} in ${m.totalsAll.positions} positions.`] : []), ...(farTop.length ? ['Largest levels beyond:', ...farTop.map(clusterLine)] : []))
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coin: m.coin, mark: m.mark, bucketSize: m.bucketSize, totals: m.totals, above, below, ...(m.far ? { far: { beyondPct: m.far.beyondPct, totals: m.far.totals, largest: farTop } } : {}), ...(m.totalsAll ? { totalsAll: m.totalsAll } : {}), ...(m.leverage ? { leverage: m.leverage } : {}), ...(m.pressure ? { pressure: m.pressure } : {}), updatedAt: m.updatedAt, meta: res.meta } }
    },
  },
  {
    name: 'get_liquidation_pressure',
    title: 'Liquidation pressure (all coins)',
    description:
      'Long against short liquidations near the price, from tracked Hyperliquid positions: per coin the USD of long liquidations within 1, 2, 5 and 10 % below the mark and of short liquidations within the same distance above it (cumulative), their ratio and imbalance. Ranked across coins by the chosen band: sort total (most liquidations in reach), long (most long-heavy: a drop hits more) or short (most short-heavy: a rise hits more). Use it for "where do longs outweigh shorts within 5 %?" or "which coins have the most liquidations within 2 %?". With coin: that coin only.',
    inputSchema: obj({
      coin: { ...COIN, description: 'Only this coin, e.g. BTC.' },
      band: { type: 'string', enum: ['1', '2', '5', '10'], description: 'The band in % of the mark that sorts and filters (default 5). Every row carries all four bands.' },
      sort: { type: 'string', enum: ['total', 'long', 'short'], description: 'total (default), long (long-heavy first) or short (short-heavy first).' },
      minUsd: { type: 'number', minimum: 0, description: 'Minimum long plus short USD within the band (default 0).' },
      limit: limitProp(20, 100, 'coins'),
    }),
    async run(a, signal, api = httpApi) {
      const band = a.band ?? '5'
      const res = await api('/liquidation-pressure', { coin: a.coin, band, sort: a.sort, minUsd: a.minUsd, limit: clampInt(a.limit, 20, 1, 100) }, signal)
      const pick = (r) => r.bands.find((b) => Math.round(b.band * 100) === Number(band)) ?? r.bands.at(-1)
      const lines = res.data.length
        ? [`Liquidation pressure within ${band}% of the mark (longs below vs shorts above), ${a.sort ?? 'total'} first:`, ...res.data.map((r) => `  ${r.coin} (mark ${price(r.mark)}): ${pressureLine(pick(r)).trim()}`)]
        : ['No coin with tracked liquidation levels for this filter.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { rows: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_stress_test',
    title: 'Liquidation stress test',
    description:
      'What a price move of 1, 2, 5, 10 or 20 % each way would liquidate for one coin: the tracked Hyperliquid notional and positions whose liquidation price each move reaches, per band and cumulative, with the largest positions and (on paid plans) the resting order book in the same range. Use it for "how much gets liquidated if BTC drops 5 %?". move adds one custom move (paid plans).',
    inputSchema: obj(
      {
        coin: COIN,
        move: { type: 'number', minimum: -20, maximum: 20, description: 'A custom move in percent, e.g. -7.5 (a 7.5 % fall) or 3 (a 3 % rise), on a 0.5 % grid. Pro, Desk or Business; without a key or with a free key it answers plan_required.' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/markets/{coin}/stress', { move: a.move }, signal, { coin: a.coin })
      const d = res.data
      const lines = [`${d.coin} liquidation stress test: mark ${price(d.mark)}${d.markAt ? ` (${d.markAt})` : ''}; tracked ${usd(d.tracked?.usd)} in ${d.tracked?.positions ?? 0} positions (longs ${usd(d.tracked?.longUsd)}, shorts ${usd(d.tracked?.shortUsd)})${d.tracked?.coverage !== null && d.tracked?.coverage !== undefined ? `, ${pct(d.tracked.coverage, 0)} of the open interest` : ''}.`]
      if (d.state === 'none' || d.state === 'no_mark') lines.push(d.state === 'no_mark' ? 'No Hyperliquid mark for this coin right now.' : 'No tracked position has a liquidation price within 20 % of the mark.')
      else {
        if (d.state === 'few') lines.push('Few tracked positions with a liquidation price in reach: read the bands as indicative.')
        const band = (b) => `  ${signedPct(b.move, 0)} to ${price(b.price)} (${b.side}s): ${usd(b.cumulative.usd)} in ${b.cumulative.positions} positions cumulative${b.cumulative.share !== null ? ` (${pct(b.cumulative.share, 1)} of tracked)` : ''}${b.cumulative.depthUsd !== null && b.cumulative.depthUsd !== undefined ? `, resting orders ${usd(b.cumulative.depthUsd)}${b.cumulative.depthComplete === false ? ' (book ends before the move)' : ''}` : ''}`
        const falls = (d.bands ?? []).filter((b) => b.move < 0).sort((x, y) => y.move - x.move)
        const rises = (d.bands ?? []).filter((b) => b.move > 0).sort((x, y) => x.move - y.move)
        if (falls.length) lines.push('Falls (long liquidations):', ...falls.map(band))
        if (rises.length) lines.push('Rises (short liquidations):', ...rises.map(band))
      }
      if (d.custom) lines.push(`Custom move ${signedPct(d.custom.move, 1)} to ${price(d.custom.price)}: ${usd(d.custom.usd)} in ${d.custom.positions} ${d.custom.side} positions${d.custom.depthUsd !== null && d.custom.depthUsd !== undefined ? `, resting orders ${usd(d.custom.depthUsd)}` : ''}.`)
      if (!d.depthIncluded) lines.push('The order book depth per band is part of the paid plans.')
      lines.push(footer(res.meta))
      return {
        text: lines.join('\n'),
        structured: { coin: d.coin, mark: d.mark, markAt: d.markAt, state: d.state, tracked: d.tracked, mapped: d.mapped, bands: (d.bands ?? []).map((b) => ({ move: b.move, price: b.price, side: b.side, band: omit(b.band, 'largest'), cumulative: b.cumulative })), custom: d.custom, excluded: d.excluded, depthIncluded: d.depthIncluded, hitRates: d.hitRates, meta: res.meta },
      }
    },
  },
  {
    name: 'get_cluster_hit_rates',
    title: 'Liquidation cluster hit rates',
    description:
      'How often the price reached large liquidation clusters of the heatmap within 4, 24 and 72 hours, measured on our own recorded clusters (a past measurement, not a forecast). With a coin also its big clusters now and how often similar past clusters were reached. Use it for "do liquidation clusters act as magnets for ETH?".',
    inputSchema: obj({ coin: { ...COIN, description: 'One coin: its hit rates and its current big clusters (optional; default every coin).' }, limit: limitProp(10, 50, 'coins') }),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 10, 1, 50)
      const res = await api('/scoreboard', { coin: a.coin, limit }, signal)
      const d = res.data
      const coins = (d.coins ?? []).slice(0, limit)
      const hz = (h) => `${h.horizonHours} h ${h.hitRate === null ? 'n/a' : pct(h.hitRate, 0)} (${h.reached} of ${h.clusters})`
      const lines = coins.length ? ['Cluster hit rates (reached within the horizon, of the scored clusters):', ...coins.map((c) => `  ${c.coin}: ${c.horizons.map(hz).join(', ')}${c.since ? `; recorded since ${c.since.slice(0, 10)}` : ''}`)] : ['No scored clusters for this filter yet.']
      const cur = d.current
      if (cur?.clusters?.length) {
        lines.push(`${cur.coin} big clusters now (mark ${price(cur.mark)}):`)
        for (const c of cur.clusters.slice(0, 6)) {
          const h24 = c.horizons.find((h) => h.horizonHours === 24)
          lines.push(`  ${c.side}s ${price(c.bucketPx)} to ${price(c.bucketTop)} (${c.distancePct.toFixed(1)}% away): ${usd(c.usd)}${h24 ? `; similar past clusters reached within 24 h: ${h24.rate === null ? `n/a (${h24.n} scored)` : `${pct(h24.rate, 0)} of ${h24.n}${c.scope === 'all_coins' ? ', measured on every coin' : ''}${h24.small ? ', small sample' : ''}`}` : ''}`)
        }
      }
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coins, current: cur ?? null, rules: d.rules, meta: res.meta } }
    },
  },
  {
    name: 'get_liquidations',
    title: 'Liquidations',
    description:
      'Liquidations that HAPPENED: totals of a rolling window that ends now (`hours`, default the last 24 hours, not a calendar day; long/short USD, per venue, top coins, largest single liquidation) plus the latest individual liquidations the data licence allows (from $10k by default; min_usd 0 lists every size), optionally one side. Use it for "how much got liquidated in the last 24 hours?" or "latest big liquidations". Counts as two API requests (totals and the latest list).',
    inputSchema: obj({
      hours: { type: 'integer', minimum: 1, maximum: LIQUIDATIONS_MAX_HOURS, description: `Window in hours (default 24; capped by the plan history: no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}; the answer says when it was cut).` },
      coin: COIN,
      venue: { type: 'string', enum: paramEnum('/liquidations', 'venue') ?? VENUES, description: 'Only this venue for the latest liquidations list (venues with a liquidation feed).' },
      side: { type: 'string', enum: ['long', 'short'], description: 'Only liquidated longs or shorts in the latest list.' },
      min_usd: { type: 'integer', minimum: 0, maximum: 1000000000, description: 'Only liquidations of at least this many USD in the latest list (default 10000; 0 = every size). The totals always count every liquidation.' },
      limit: limitProp(5, 50, 'latest liquidations'),
      view: { type: 'string', enum: ['summary', 'context'], description: 'summary (default): totals and the latest liquidations. context: Hyperliquid mark, oracle, funding and open interest second by second from 10 minutes before to 10 minutes after each liquidation of $1M or more and other large events, newest window first (API 1.100.0; limit = windows, at most 20).' },
    }),
    async run(a, signal, api = httpApi) {
      if (a.view === 'context') {
        const res = await api('/hyperliquid/context-windows', { coin: a.coin, limit: clampInt(a.limit, 5, 1, 20) }, signal)
        const wins = res.data ?? []
        const lines = wins.length
          ? ['Market context around large events (newest first):', ...wins.map((w) => `  ${w.coin} ${w.from} to ${w.to}: ${w.triggers.map((t) => t.kind).join(', ')}, ${w.samples} seconds${w.complete ? '' : ' (with a gap)'}`)]
          : ['No context window in this window of the plan history.']
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { summary: null, latest: [], view: 'context', windows: wins, meta: res.meta } }
      }
      const hours = clampInt(a.hours, 24, 1, LIQUIDATIONS_MAX_HOURS)
      const limit = clampInt(a.limit, 5, 1, 50)
      // The latest list starts at $10k unless asked otherwise, so the list is not filled with tiny rows.
      a = { ...a, min_usd: a.min_usd ?? LATEST_LIQUIDATIONS_MIN_USD }
      const sum = await api('/liquidations/summary', { hours, coin: a.coin }, signal)
      // Filters the API knows are sent; the others are applied here on a larger page.
      const serverMin = a.min_usd && supports('/liquidations', 'minUsd')
      const serverSide = a.side && supports('/liquidations', 'side')
      const localFilter = (a.min_usd && !serverMin) || (a.side && !serverSide)
      const feed = await api('/liquidations', { sinceMinutes: hours * 60, coin: a.coin, venue: a.venue, minUsd: serverMin ? a.min_usd : undefined, side: serverSide ? a.side : undefined, limit: localFilter ? 500 : limit }, signal)
      const latest = feed.data.filter((l) => (!a.min_usd || (l.usd ?? 0) >= a.min_usd) && (!a.side || l.side === a.side)).slice(0, limit)
      const s = sum.data
      const venues = a.venue ? s.byVenue.filter((v) => v.venue === a.venue) : s.byVenue
      const lines = [
        `Liquidations, last ${s.hours} h${a.coin ? ` (${upper(a.coin)})` : ''}: ${usd(s.totalUsd)} in ${s.count} orders (longs ${usd(s.longUsd)}, shorts ${usd(s.shortUsd)}).`,
        venues.length ? `By venue: ${venues.map((v) => `${v.venue} ${usd(v.longUsd + v.shortUsd)}`).join(', ')}.` : 'No liquidations per venue in this window.',
      ]
      if (!a.coin && s.byCoin.length) lines.push(`Top coins: ${s.byCoin.slice(0, 5).map((c) => `${c.coin} ${usd(c.longUsd + c.shortUsd)}`).join(', ')}.`)
      if (s.largest) lines.push(`Largest: ${usdExact(s.largest.usd)} ${s.largest.side ?? ''} ${s.largest.coin} on ${s.largest.venue} at ${exact(s.largest.price)} (${s.largest.ts}).`)
      const filterText = [a.min_usd ? `≥ ${usd(a.min_usd)}` : null, a.side ? `${a.side}s` : null].filter(Boolean).join(', ')
      if (latest.length) lines.push(`Latest${filterText ? ` (${filterText})` : ''}:`, ...latest.map((l) => `  ${l.ts} ${l.venue} ${l.coin} ${l.side ?? ''} ${usdExact(l.usd)} at ${exact(l.price)}`))
      else lines.push(`No individual liquidations${filterText ? ` (${filterText})` : ''} in this window.`)
      if (s.coveredSince) lines.push(`All venues collected since ${s.coveredSince}; exchange totals are what the venues report (they undercount).`)
      lines.push(footer(sum.meta))
      const cut = cutInfo([['topCoins', s.byCoin, 10]])
      return {
        text: cutText(lines, cut),
        structured: {
          ...cutField(cut),
          summary: { hours: s.hours, totalUsd: s.totalUsd, longUsd: s.longUsd, shortUsd: s.shortUsd, count: s.count, byVenue: venues, topCoins: s.byCoin.slice(0, 10), largest: s.largest, coveredSince: s.coveredSince },
          latest,
          meta: sum.meta,
        },
      }
    },
  },
  {
    name: 'get_liquidations_by_price',
    title: 'Liquidations by price',
    description:
      'Where the liquidations of one coin HAPPENED, per price level: USD and count of liquidated longs and shorts per price step from the stored prints of every venue, the price now and the narrowest range holding half of the USD. Use it for "at which prices did BTC longs get liquidated this week?". Binance amounts are a lower bound.',
    inputSchema: obj(
      {
        coin: COIN,
        hours: { type: 'integer', minimum: 1, maximum: LIQ_BY_PRICE_MAX_HOURS, description: `Window in hours (default 24; capped by the plan history: no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}).` },
        venue: withEnum({ type: 'string', description: 'all (default) or one venue.' }, paramEnum('/liquidations/by-price', 'venue')),
        top: { type: 'integer', minimum: 1, maximum: 40, description: 'Price steps listed in the text, most USD first (default 8).' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/liquidations/by-price', { coin: a.coin, hours: clampInt(a.hours, 24, 1, LIQ_BY_PRICE_MAX_HOURS), venue: a.venue }, signal)
      const d = res.data
      const t = d.totals
      const sum = (r) => r.longUsd + r.shortUsd + (r.unknownUsd ?? 0)
      const lines = [`${d.coin} liquidations by price, last ${d.hours} h${d.venue && d.venue !== 'all' ? ` on ${d.venue}` : ''}: ${usd(sum(t))} in ${t.count} prints (longs ${usd(t.longUsd)}, shorts ${usd(t.shortUsd)})${d.priceNow ? `; price now ${price(d.priceNow)}` : ''}.`]
      if (d.halfBand) lines.push(`Half of it (${pct(d.halfBand.share, 0)}) hit between ${price(d.halfBand.low)} and ${price(d.halfBand.high)}: longs ${usd(d.halfBand.longUsd)}, shorts ${usd(d.halfBand.shortUsd)}.`)
      const top = d.rows.filter((r) => sum(r) > 0).sort((x, y) => sum(y) - sum(x)).slice(0, clampInt(a.top, 8, 1, 40))
      if (top.length) lines.push(`Largest price steps (${price(d.step)} each):`, ...top.map((r) => `  ${price(r.priceLow)} to ${price(r.priceHigh)}: longs ${usd(r.longUsd)} (${r.longCount}), shorts ${usd(r.shortUsd)} (${r.shortCount})`))
      else lines.push('No liquidation with a price is stored for this coin in the window.')
      if (t.outsideUsd > 0) lines.push(`${usd(t.outsideUsd)} in ${t.outsideCount} prints at the thin ends of the range are in the totals, not in the steps.`)
      if ((d.venue === 'all' || d.venue === 'binance') && d.venues.some((v) => v.venue === 'binance')) lines.push('On Binance at most the largest liquidation of a symbol per second is visible, so its amounts are a lower bound.')
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coin: d.coin, hours: d.hours, from: d.from, to: d.to, priceNow: d.priceNow, step: d.step, venue: d.venue, venues: d.venues, totals: t, halfBand: d.halfBand, rows: d.rows, meta: res.meta } }
    },
  },
  {
    name: 'get_whales',
    title: 'Whale leaderboard',
    description: 'Largest tracked Hyperliquid wallets with labels (and the label source), open notional, all-time PnL, largest position and its distance to liquidation. Use sort=near_liq for whales close to liquidation. venue=lighter, lighter_rh, dydx or gmx: the largest accounts of that venue (sort size; pnl on Lighter), each with its wallet; follow up with get_wallet and the same venue.',
    inputSchema: obj({
      sort: { type: 'string', enum: ['size', 'pnl', 'near_liq', 'liquidated'], description: 'size = open notional (default), pnl = all-time PnL, near_liq = closest to liquidation, liquidated = most liquidations.' },
      coin: COIN,
      labelled: { type: 'boolean', description: 'Only wallets with a label from a cited source.' },
      venue: { type: 'string', enum: WALLET_VENUES, description: 'hyperliquid (default), lighter, lighter_rh, dydx or gmx.' },
      limit: limitProp(10, 50, 'wallets'),
    }),
    async run(a, signal, api = httpApi) {
      const venue = a.venue && a.venue !== 'hyperliquid' ? a.venue : undefined
      const res = await api('/whales', { sort: a.sort ?? 'size', coin: a.coin, labelled: a.labelled ? 'true' : undefined, venue, limit: clampInt(a.limit, 10, 1, 50) }, signal)
      const rows = res.data
      const lines = rows.length
        ? [
            `${venue ? `${venue} accounts` : 'Whales'} sorted by ${a.sort ?? 'size'}${a.coin ? ` with ${upper(a.coin)} positions` : ''}:`,
            ...rows.map(
              (w, i) =>
                `  ${i + 1}. ${venue ? `${w.address}${w.wallet && w.wallet !== w.address ? ` (wallet ${short(w.wallet)})` : ''}` : short(w.address)}${w.label ? ` [${walletName(w.label, w.labelSource)}]` : ''}: open ${usd(w.positionsUsd)}${w.top ? `, largest ${w.top.side} ${w.top.coin} ${usd(w.top.usd)}${w.top.liqDistance !== null ? ` (${pct(w.top.liqDistance, 1)} to liquidation)` : ''}` : ''}, PnL all-time ${usd(w.pnlAllTime)}`,
            ),
          ]
        : ['No tracked wallets match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { whales: rows, meta: res.meta } }
    },
  },
  {
    name: 'get_whale_feed',
    title: 'Whale position changes',
    description:
      'The newest position changes of tracked Hyperliquid whales, newest first: opens, closes, increases, decreases, flips and liquidations with coin, side, USD change and price. Use it for "what did the whales just do on SOL?". For on-chain transfers use get_movements.',
    inputSchema: obj({
      coin: COIN,
      min_usd: { type: 'integer', minimum: 0, maximum: 1000000000, description: 'Only changes of at least this many USD (absolute).' },
      hours: { type: 'integer', minimum: 1, maximum: LIQUIDATIONS_MAX_HOURS, description: `Only changes of the last hours (optional; default the newest ones). Capped by the plan history (no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}); the answer says when it was cut.` },
      limit: limitProp(15, 50, 'changes'),
    }),
    async run(a, signal, api = httpApi) {
      const from = a.hours === undefined ? undefined : new Date(Date.now() - clampInt(a.hours, 24, 1, LIQUIDATIONS_MAX_HOURS) * 3_600_000).toISOString()
      const res = await api('/whales/feed', { coin: a.coin, minUsd: a.min_usd, from, limit: clampInt(a.limit, 15, 1, 50) }, signal)
      const rows = res.data
      const lines = rows.length
        ? [
            `Whale position changes (newest first)${a.coin ? ` on ${upper(a.coin)}` : ''}:`,
            ...rows.map((e) => `  ${e.ts} ${short(e.address)}${e.label ? ` [${quoted(e.label)}]` : ''} ${e.kind} ${e.side ?? ''} ${e.coin} ${usd(e.usdDelta)}${e.price !== null && e.price !== undefined ? ` at ${price(e.price)}` : ''}`),
          ]
        : ['No whale position changes match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { events: rows.map((e) => omit(e, 'data')), meta: res.meta } }
    },
  },
  {
    name: 'get_wallet',
    title: 'Wallet detail',
    description:
      'One tracked Hyperliquid wallet: account value, open positions with leverage and liquidation prices, totals and the latest position changes (also those before we tracked it, built from its fills, marked "from fills"). history=true adds its open book once a day from the daily snapshot of every position (since ' + DAILY_POSITIONS_SINCE + ') and, for a vault, its account value and all-time PnL over time, within the plan history. activity=true adds one time line of its position changes and on-chain transfers (Ethereum, Arbitrum, Base), its busiest weekday and UTC hour and its flows with exchange addresses. Use it for "what does wallet X hold?", "what did wallet X do before the crash?", "when does wallet X trade?", "did wallet X send funds to an exchange?" or "how did vault X perform?". venue=lighter, lighter_rh, dydx or gmx (a dydx1… address selects dydx): the wallet on that venue with its accounts, open positions and latest moves between two reads; history=true adds its open book once a day from that venue\'s daily snapshot.',
    inputSchema: obj(
      {
        address: { type: 'string', pattern: '^(0x[0-9a-fA-F]{40}|dydx1[02-9ac-hj-np-z]{38}|[0-9]{1,20})$', description: 'Hyperliquid and GMX: 0x address (40 hex characters). dYdX: the owner address dydx1…. Lighter: the account index.' },
        venue: { type: 'string', enum: WALLET_VENUES, description: 'hyperliquid (default), lighter, lighter_rh, dydx or gmx.' },
        history: { type: 'boolean', description: 'Also the daily positions (every venue) and, for a Hyperliquid vault, its account value over time (default false).' },
        activity: { type: 'boolean', description: 'Also its time line of position changes and on-chain transfers, when it acts (weekday × UTC hour) and its exchange flows (default false).' },
      },
      ['address'],
    ),
    async run(a, signal, api = httpApi) {
      const venue = a.venue && a.venue !== 'hyperliquid' ? a.venue : /^dydx1/i.test(a.address) ? 'dydx' : undefined
      // API 1.62.0: a wallet on Lighter, Lighter RH, dYdX or GMX (its accounts and their open positions); API 1.91.0: its
      // moves (events) and, with history=true, its open book once a day.
      if (venue) {
        const r = await api('/wallets/{address}', { venue, limit: 10 }, signal, { address: a.address.toLowerCase() })
        const v = r.data
        const vh = a.history === true ? (await api('/wallets/{address}/history', { venue }, signal, { address: a.address.toLowerCase() })).data : null
        const out = [`${venue} wallet ${v.wallet.address}: ${v.wallet.positionCount} open positions worth ${usd(v.wallet.positionsUsd)}${v.wallet.accountValue !== null ? `, account value ${usd(v.wallet.accountValue)}` : ''}, last read ${v.wallet.lastPolledAt ?? 'unknown'}.`]
        if (v.positions.length) out.push('Positions:', ...v.positions.slice(0, 10).map((p) => `  ${p.side} ${p.coin} ${usdExact(p.positionUsd)}${p.leverage ? ` ${p.leverage}x` : ''}, entry ${exact(p.entryPx)}, liquidation ${exact(p.liqPx)}${p.liqDistance !== null ? ` (${pct(p.liqDistance, 1)})` : ''} [${p.address}]`))
        else out.push('No open positions at the last read.')
        const events = v.events ?? []
        if (events.length) out.push('Latest changes (between two reads):', ...events.slice(0, 5).map((e) => `  ${e.ts} ${e.kind} ${e.side} ${e.coin} ${usd(e.usdDelta)} [${e.account}]`))
        if (vh) {
          if (vh.eod.length) out.push(`Daily open book (${vh.eod.length} snapshots, ${vh.eod[0].day} to ${vh.eod[vh.eod.length - 1].day}):`, ...vh.eod.slice(-10).map((x) => `  ${x.day} ${x.positions} positions, long ${usd(x.longUsd)}, short ${usd(x.shortUsd)}${x.accountValue !== null ? `, account ${usd(x.accountValue)}` : ''}`))
          else out.push('No daily snapshot of this wallet inside the plan history.')
        }
        out.push(`Page: ${v.wallet.url}`, footer(r.meta))
        const cut = cutInfo([['positions', v.positions, 10], ['events', events, 10]])
        return { text: cutText(out, cut), structured: { ...cutField(cut), venue, wallet: v.wallet, accounts: v.accounts.map((x) => omit(x, 'positions')), positions: v.positions.slice(0, 10), events: events.slice(0, 10), ...(vh ? { history: { eod: vh.eod, positions: vh.positions, coverage: vh.coverage } } : {}), meta: r.meta } }
      }
      const res = await api('/wallets/{address}', { limit: 10 }, signal, { address: a.address.toLowerCase() })
      const d = res.data
      // API 1.61.0: GET /wallets/{address}/history, only when asked (one more call against the limits).
      const hist = a.history === true ? (await api('/wallets/{address}/history', {}, signal, { address: a.address.toLowerCase() })).data : null
      // API 1.77.0: GET /wallets/{address}/activity, only when asked.
      const act = a.activity === true ? (await api('/wallets/{address}/activity', { limit: 10 }, signal, { address: a.address.toLowerCase() })).data : null
      const lines = [
        `${d.wallet.address}${d.wallet.label ? ` [${walletName(d.wallet.label, d.wallet.labelSource)}]` : ''}: account ${usd(d.wallet.accountValue)}, open ${usd(d.totals.positionUsd)} (long ${usd(d.totals.longUsd)}, short ${usd(d.totals.shortUsd)}), unrealised PnL ${usd(d.totals.unrealizedPnl)}.`,
      ]
      if (d.positions.length)
        lines.push(
          'Positions:',
          ...d.positions.slice(0, 10).map((p) => `  ${p.side} ${p.coin} ${usdExact(p.positionUsd)}${p.leverage ? ` ${p.leverage}x` : ''}, entry ${exact(p.entryPx)}, liquidation ${exact(p.liqPx)}${p.liqDistance !== null ? ` (${pct(p.liqDistance, 1)})` : ''}`),
        )
      else lines.push('No open positions.')
      if (d.events.length) lines.push('Latest changes:', ...d.events.slice(0, 5).map((e) => `  ${e.ts} ${e.kind} ${e.side ?? ''} ${e.coin} ${usd(e.usdDelta)}${e.data && e.data.origin === 'hl_archive' ? ' (from fills)' : ''}`))
      if (hist) {
        if (hist.eod.length) lines.push(`Daily open book (${hist.eod.length} snapshots, ${hist.eod[0].day} to ${hist.eod[hist.eod.length - 1].day}):`, ...hist.eod.slice(-10).map((x) => `  ${x.day} ${x.positions} positions, long ${usd(x.longUsd)}, short ${usd(x.shortUsd)}${x.accountValue !== null ? `, account ${usd(x.accountValue)}` : ''}`))
        else lines.push('No daily snapshot of this wallet inside the plan history.')
        if (hist.vault && hist.vault.points.length) {
          const pts = hist.vault.points
          const last = pts[pts.length - 1]
          lines.push(`Vault: account value ${usd(pts[0].accountValue)} on ${pts[0].ts.slice(0, 10)} to ${usd(last.accountValue)} on ${last.ts.slice(0, 10)}${last.pnl !== null ? `, all-time PnL ${usd(last.pnl)}` : ''}.`)
        }
      }
      if (act) {
        if (act.items.length)
          lines.push(
            'Activity (newest first):',
            ...act.items.slice(0, 10).map((x) =>
              x.position
                ? `  ${x.ts} hyperliquid ${x.position.change} ${x.position.side ?? ''} ${x.position.coin} ${usd(x.position.usdDelta)}${x.position.source === 'hl_archive' ? ' (from fills)' : ''}`
                : `  ${x.ts} ${x.network} ${x.transfer.direction} ${x.transfer.amount} ${x.transfer.asset}${x.transfer.usd !== null ? ` (${usd(x.transfer.usd)})` : ''}${x.transfer.counterparty?.label ? ` ${x.transfer.direction === 'in' ? 'from' : 'to'} ${x.transfer.counterparty.label}` : ''}`,
            ),
          )
        const h = act.heatmap
        if (h.total) {
          let best = { w: 0, h: 0, n: -1 }
          h.cells.forEach((row, w) => row.forEach((n, hr) => {
            if (n > best.n) best = { w, h: hr, n }
          }))
          lines.push(`When it acts: ${h.total} events since ${act.from.slice(0, 10)}, busiest ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][best.w]} ${String(best.h).padStart(2, '0')}:00 UTC (${best.n}).`)
        }
        const f = act.exchangeFlows
        if (f.rows.length) lines.push(`Exchange flows: sent ${usd(f.depositUsd)}, received ${usd(f.withdrawalUsd)}, net ${usd(f.netUsd)}`, ...f.rows.slice(0, 5).map((r) => `  ${r.exchange}: sent ${usd(r.depositUsd)} (${r.deposits}), received ${usd(r.withdrawalUsd)} (${r.withdrawals})`))
      }
      lines.push(footer(res.meta))
      const cut = cutInfo([['positions', d.positions, 10], ['events', d.events, 10]])
      return { text: cutText(lines, cut), structured: { ...cutField(cut), wallet: d.wallet, totals: d.totals, positions: d.positions.slice(0, 10), events: d.events.slice(0, 10), ...(hist ? { history: { eod: hist.eod, positions: hist.positions, vault: hist.vault, coverage: hist.coverage } } : {}), ...(act ? { activity: { from: act.from, items: act.items, heatmap: act.heatmap, exchangeFlows: act.exchangeFlows } } : {}), meta: res.meta } }
    },
  },
  {
    name: 'get_funding',
    title: 'Funding rates',
    description:
      'Funding of perpetual markets on Hyperliquid and the exchanges the data licence allows (rates as fractions, annualised = APR). view: current (default) = the rate now per coin and venue with the spread (dYdX with its one rate per market; GMX with open interest only, a pool venue pays one rate per side, both per side via get_dex_markets); predicted = the predicted next rate with each venue’s interval and next funding time; spreads = per coin the venues with the highest and lowest rate and the spread per year and day (not an executable return); heatmap = funding per UTC day of the largest coins of one venue with the cumulative funding (what a 1x long paid); predicted_history = how the predicted rate of one coin moved in 15-minute slots; interval_changes = when a venue changed the funding interval of a coin (old and new interval, the last reading with the old and the first with the new one). Use it for "what is BTC funding?", "where do funding rates differ most?" or "which coins paid the most funding this month?".',
    inputSchema: obj({
      view: { type: 'string', enum: Object.keys(FUNDING_VIEWS), description: 'current (default), predicted, spreads, heatmap, predicted_history or interval_changes.' },
      coin: { ...COIN, description: `${COIN.description} Required for predicted_history.` },
      venue: withEnum({ type: 'string', description: `heatmap: the venue (default hyperliquid). predicted_history: only this venue${paramEnum('/funding/predicted/{coin}/history', 'venue') ? ` (${paramEnum('/funding/predicted/{coin}/history', 'venue').join(', ')}; no next rate is stored for the other venues)` : ''}. interval_changes: only this venue (the same venues as predicted_history).` }, paramEnum('/funding/heatmap', 'venue')),
      basis: withEnum({ type: 'string', description: 'spreads: current (default) or predicted rates.' }, paramEnum('/funding/spreads', 'basis')),
      min_oi_usd: { type: 'integer', minimum: 0, description: 'spreads: only coins whose thinner leg has at least this open interest (USD).' },
      days: { type: 'integer', minimum: 1, maximum: LIQUIDATIONS_MAX_HOURS / 24, description: `heatmap: window in UTC days up to today; interval_changes: look-back in days (default 30 for both; capped by the plan history: no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}).` },
      hours: { type: 'integer', minimum: 1, maximum: 250, description: 'predicted_history: look-back window in hours (default 24, at most 250).' },
      limit: limitProp(10, 50, 'coins (heatmap at most 30)'),
    }),
    check(a) {
      const v = FUNDING_VIEWS[a.view ?? 'current']
      const extra = Object.keys(a).filter((k) => k !== 'view' && !v.args.includes(k))
      if (extra.length) return `${extra.map((k) => `"${k}"`).join(', ')} ${extra.length === 1 ? 'does' : 'do'} not apply to view ${a.view ?? 'current'} (it takes ${v.args.join(', ')})`
      for (const r of v.required ?? []) if (a[r] === undefined) return `view ${a.view} needs "${r}"`
      return null
    },
    async run(a, signal, api = httpApi) {
      return FUNDING_VIEWS[a.view ?? 'current'].run(a, signal, api)
    },
  },
  {
    name: 'get_long_short',
    title: 'Long/short positioning',
    description: 'Long/short positioning per coin: Hyperliquid from tracked positions (USD ratio) and the account ratios of the exchanges that are not withheld, with the change over 4h, 24h, 7d and 30d (90d and 1y on plans with that much history).',
    inputSchema: obj({ coin: COIN, limit: limitProp(10, 50, 'coins') }),
    async run(a, signal, api = httpApi) {
      const res = await api('/long-short', { coin: a.coin, limit: clampInt(a.limit, 10, 1, 50) }, signal)
      const lines = res.data.length
        ? [
            'Long/short ratios (>1 = more longs):',
            ...res.data.map(
              (r) =>
                `  ${r.coin}: Hyperliquid ${ratio(r.hl?.ratio)}${r.hl ? ` (longs ${usd(r.hl.longUsd)} / shorts ${usd(r.hl.shortUsd)})` : ''}${r.binance ? `, Binance accounts ${ratio(r.binance.accountRatio)}` : ''}${r.bybit ? `, Bybit ${ratio(r.bybit.accountRatio)}` : ''}${r.gate ? `, Gate accounts ${ratio(r.gate.accountRatio)}` : ''}${r.htx ? `, HTX top positions ${ratio(r.htx.topPositionRatio)}` : ''}${lsChangeText(r.changes)}`,
            ),
          ]
        : ['No long/short data for this filter.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { longShort: res.data, meta: res.meta } }
    },
  },
  {
    name: 'list_coins',
    title: 'Coin list',
    description:
      'The Hyperliquid coins with market data, largest open interest first: mark price, open interest and 24h volume in USD, funding (APR), maximum leverage and the number of tracked positions. Use it to find the exact coin name (BTC, kPEPE, xyz:TSLA) before calling another tool, or for the largest markets.',
    inputSchema: obj({ coin: { ...COIN, description: 'Only this coin (case-insensitive), e.g. to check that a name exists.' }, limit: limitProp(25, 200, 'coins, by open interest') }),
    async run(a, signal, api = httpApi) {
      // GET /markets (Hyperliquid, the default venue) carries trackedPositions and hasLiqMap since API 1.56.0 (K8).
      const res = await api('/markets', { venue: 'hyperliquid', coin: a.coin, limit: clampInt(a.limit, 25, 1, 200) }, signal)
      const lines = res.data.length
        ? [
            'Coins by open interest (USD):',
            ...res.data.map(
              (c) =>
                `  ${c.coin}: mark ${price(c.mark)}, OI ${oiText(c)}, volume 24h ${usd(c.volume24hUsd)}, funding ${pct(c.fundingApr, 1)} APR${c.maxLeverage ? `, max ${c.maxLeverage}x` : ''}${c.trackedPositions !== undefined ? `, ${c.trackedPositions} tracked positions` : ''}${c.hasLiqMap === false ? ', no liquidation map' : ''}`,
            ),
          ]
        : [a.coin ? `No coin named ${a.coin}.` : 'No coins.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coins: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_open_interest',
    title: 'Open interest',
    description:
      'Open interest of one coin in USD on Hyperliquid, the position DEXs we read and the exchanges the data licence allows. openInterestOneSideUsd counts every contract once on every venue: use it to compare venues and for totals; openInterestUsd is the figure in the venue’s own counting, on some of them long plus short. The value now per venue with its share and the total, plus the history per hourly or daily bucket (default the last 24 hours) with the change per venue. With venue: that one venue in 5-minute, hourly or daily buckets (first, last, change, high, low). Use it for "is open interest rising on BTC?" or "on which exchange is it growing?". ' + OI_HISTORY_EXCHANGES + ' reach back before our own collection with each exchange’s own history.',
    inputSchema: obj(
      {
        coin: COIN,
        hours: { type: 'integer', minimum: 1, maximum: LIQUIDATIONS_MAX_HOURS, description: `History window in hours (default 24). Capped by the plan history (no key ${PUBLIC_HISTORY_LABEL}, a free key ${FREE_KEY_HISTORY_LABEL}); the answer says when it was cut.` },
        venue: withEnum({ type: 'string', description: 'Only this venue, in finer buckets (5m up to 48 hours, else 1h).' }, paramEnum('/markets/{coin}/history', 'venue')),
        tf: { type: 'string', enum: ['5m', '1h', '1d'], description: 'Bucket size: across venues 1h (default) or 1d; with venue 5m, 1h or 1d.' },
      },
      ['coin'],
    ),
    check(a) {
      if (a.tf === '5m' && !a.venue) return '"tf" 5m needs a venue (one venue in 5-minute buckets); across venues use 1h or 1d'
      return null
    },
    async run(a, signal, api = httpApi) {
      return a.venue ? openInterestVenue(a, signal, api) : openInterestVenues(a, signal, api)
    },
  },
  {
    name: 'get_live_prices',
    title: 'Live prices',
    description:
      'The live price of Hyperliquid markets: the price of the latest trade with its time and age in seconds, for the main markets and builder-deployed ones such as xyz:TSLA, refreshed every second. Use it for "what is BTC trading at right now?". Funding, open interest and volume: list_coins or get_screener.',
    inputSchema: obj({
      coin: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9:._-]{0,39}(\\s*,\\s*[A-Za-z0-9][A-Za-z0-9:._-]{0,39}){0,49}$', description: 'One coin or up to 50 separated by commas (BTC,ETH,xyz:TSLA); default the largest markets.' },
      limit: limitProp(20, 200, 'markets, largest open interest first'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/prices', { coin: a.coin }, signal)
      const rows = (res.data ?? []).slice(0, clampInt(a.limit, 20, 1, 200))
      const age = (s) => (s < 60 ? `${Math.round(s)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`)
      const lines = rows.length
        ? ['Live prices (latest trade):', ...rows.map((p) => `  ${p.coin}: ${price(p.price)} at ${p.ts} (${age(p.ageSec)} ago)${p.stale ? ', stale' : ''}`)]
        : [a.coin ? `No live price for ${a.coin}.` : 'No live prices right now.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { prices: rows, meta: res.meta } }
    },
  },
  {
    name: 'get_price_spreads',
    title: 'Price spreads between exchanges',
    description:
      'Perp price differences between venues (API 1.72.0): per coin the venue with the highest and the lowest price, the gap in % and basis points, the resting size within 1% on the two facing sides where the book is stored, the funding difference and the age of each price; plus the stablecoin board (USDT, USDC, USDe and others against 1). Stale prices and thin markets are never compared; gaps of 20% or more are flagged, not ranked. A gap is a price difference, not an executable return.',
    inputSchema: obj({
      coin: { type: 'string', pattern: '^[A-Za-z0-9][A-Za-z0-9:._-]{0,39}$', description: 'Only this coin (optional).' },
      venue: { type: 'string', description: 'Only rows with this venue on either side, e.g. binance or hyperliquid.' },
      min_gap_bps: { type: 'number', minimum: 0, description: 'Minimum gap in basis points.' },
      same_quote: { type: 'boolean', description: 'Only pairs quoted in the same currency (USDT vs USDT), without the USDT / USD difference.' },
      stablecoins: { type: 'boolean', description: 'Also list the stablecoin board (default true).' },
      limit: limitProp(10, 100, 'coins, widest gap first'),
      // API 1.77.0: the gap of one venue pair over time (GET /spreads/{coin}/history)
      ...(supports('/spreads/{coin}/history', 'hours')
        ? {
            history_hours: { type: 'integer', minimum: 1, maximum: 2160, description: 'With coin: the gap of one venue pair over the last N hours instead of the board (clamped to the plan history; the answer says when it was cut).' },
            venue_a: { type: 'string', description: 'With history_hours: first venue of the pair (default the highest price now).' },
            venue_b: { type: 'string', description: 'With history_hours: second venue of the pair (default the lowest price now).' },
          }
        : {}),
    }),
    async run(a, signal, api = httpApi) {
      if (a.history_hours !== undefined) {
        if (!a.coin) throw new ToolError('history_hours needs a coin.')
        const res = await api('/spreads/{coin}/history', { hours: a.history_hours, a: a.venue_a, b: a.venue_b }, signal, { coin: a.coin })
        const d = res.data
        const st = d.stats
        const lines = [`${d.coin} price gap ${d.a.venue} (${d.a.quote}) minus ${d.b.venue} (${d.b.quote}), ${d.from} to ${d.to}:`]
        if (st) lines.push(`  ${st.buckets} points, last ${pct(st.last, 3)}, median ${pct(st.median, 3)}, range ${pct(st.min, 3)} to ${pct(st.max, 3)}${d.sameQuote ? '' : ' (mixed quote currencies)'}.`)
        else lines.push('  No stored prices of both venues in this window.')
        const pts = d.points ?? []
        const step = Math.max(1, Math.ceil(pts.length / 24))
        const shown = pts.filter((_, i) => i % step === 0 || i === pts.length - 1)
        if (shown.length) lines.push('Points (time, gap, price a, price b):', ...shown.map((x) => `  ${x.t} ${pct(x.gapPct, 3)} ${price(x.priceA)} ${price(x.priceB)}`))
        lines.push('A gap is a difference between venue prices, not an executable return.', footer(res.meta))
        return { text: lines.join('\n'), structured: { coin: d.coin, a: d.a, b: d.b, from: d.from, to: d.to, stats: st, points: pts, meta: res.meta } }
      }
      const res = await api('/spreads', { coin: a.coin, venue: a.venue, minGapBps: a.min_gap_bps, quote: a.same_quote ? 'same' : undefined, limit: clampInt(a.limit, 10, 1, 100) }, signal)
      const d = res.data ?? {}
      const rows = d.rows ?? []
      const leg = (l) => `${l.venue} ${price(l.price)} ${l.quote} (${l.ageSec} s old)`
      const lines = rows.length
        ? ['Perp price gaps, widest first:', ...rows.map((r) => `  ${r.coin}: ${pct(r.gapPct, 3)} (${r.gapBps} bps), high ${leg(r.high)}, low ${leg(r.low)}${r.sizeUsd !== null ? `, size within 1% ${usd(r.sizeUsd)}` : ', no book on one side'}${r.fundingDiffApr !== null ? `, funding diff ${pct(r.fundingDiffApr, 1)} a year` : ''}${r.sameQuote ? '' : ', mixed quote currencies'}`)]
        : ['No price gap matches this filter right now.']
      if (d.total > rows.length) lines.push(`${d.total} coins match; showing ${rows.length}.`)
      const stables = a.stablecoins === false ? [] : (d.stablecoins ?? [])
      if (stables.length) lines.push('Stablecoins (price; on-chain readings in USD, exchange pairs against their quote):', ...stables.map((s) => `  ${s.coin}: ${s.cells.filter((c) => !c.stale).map((c) => `${c.where} ${exact(c.price)} ${c.quote}`).join(', ') || 'no fresh reading'}`))
      lines.push('A gap is a difference between venue prices stored seconds apart, not an executable return (fees, size, transfer time and quote currency).', footer(res.meta))
      return { text: lines.join('\n'), structured: { spreads: rows, total: d.total ?? rows.length, stablecoins: stables, meta: res.meta } }
    },
  },
  // Sentiment, basis, whale stops, whales vs crowd.
  {
    name: 'get_sentiment',
    title: 'Market sentiment index',
    description:
      'Blockmetric Sentiment: a 0 to 100 market sentiment index (0 extreme fear, 100 extreme greed) built from data we collect: BTC momentum and volatility, BTC and ETH funding, BTC open interest change, the long/short account ratio, the liquidation imbalance and the positioning of tracked whales. Returns the value now with the score and weight of every input, and the daily value at 00:00 UTC. Use it for "what is the crypto fear and greed reading?" or "how did sentiment move this month?".',
    inputSchema: obj({ days: { type: 'integer', minimum: 1, maximum: 1095, description: 'Days of daily history (default 30; the plan history applies).' } }),
    async run(a, signal, api = httpApi) {
      const days = clampInt(a.days, 30, 1, 1095)
      const res = await api('/sentiment', { days }, signal)
      const d = res.data ?? {}
      const c = d.current
      const history = [...(d.history ?? [])].sort((x, y) => String(y.day).localeCompare(String(x.day)))
      const lines = c ? [`${d.name ?? 'Blockmetric Sentiment'}: ${c.score} of 100, ${c.label} (at ${c.at}${c.daily ? ', the 00:00 UTC value' : ''}; 0 = extreme fear, 100 = extreme greed).`] : ['No sentiment value is stored yet.']
      if (c?.components?.length) lines.push('Inputs (score 0 to 100, weight):', ...c.components.map((x) => `  ${x.name}: ${x.status === 'ok' ? `${x.score} (weight ${x.weight}%)` : x.status}`))
      if (history.length) lines.push(`Daily at 00:00 UTC, newest first (${history.length} days):`, ...history.slice(0, 14).map((h) => `  ${h.day}: ${h.score} ${h.label}`))
      if (history.length > 14) lines.push(`  … ${history.length - 14} older days in the structured result.`)
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { name: d.name ?? null, current: c ?? null, history, firstDay: d.firstDay ?? null, meta: res.meta } }
    },
  },
  {
    name: 'get_basis',
    title: 'Basis (perp vs index and spot)',
    description:
      'How far the perpetual of one coin trades above or below its reference price: now per venue (mark against the venue’s index or oracle price) and over a window (Hyperliquid perp vs oracle, exchange perp vs index, and perp vs spot where spot trades are recorded) with mean, lowest, highest and last basis. Positive = the perp trades above its reference. Use it for "is BTC perp trading at a premium?".',
    inputSchema: obj(
      {
        coin: COIN,
        hours: { type: 'integer', minimum: 1, maximum: WINDOW_MAX_HOURS, description: 'Window in hours (default 24; the plan history applies).' },
        to: isoTime('Window end (default now), for a past window of hours before it.'),
        tf: { type: 'string', enum: ['5m', '1h'], description: 'Bucket of the series (default 5m up to 7 days, 1h beyond and for older windows).' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/markets/{coin}/basis', { hours: a.hours, to: a.to, tf: a.tf }, signal, { coin: a.coin })
      const d = res.data
      const bps = (f) => (f === null || f === undefined || !Number.isFinite(f) ? 'n/a' : `${f > 0 ? '+' : ''}${(f * 1e4).toFixed(1)} bps`)
      const lines = [`${d.coin} basis (perp against its reference price; + = perp above):`]
      if (d.now?.length) lines.push('Now:', ...d.now.map((x) => `  ${x.venue}: mark ${exact(x.mark)} vs ${exact(x.index)}, ${bps(x.basis)} (${signedPct(x.basis, 3)}), at ${x.updatedAt}`))
      else lines.push('No fresh reading of a venue right now.')
      const series = (d.series ?? []).filter((s) => s.stats)
      if (series.length) lines.push(`Over ${d.hours} h (${d.tf} buckets, ${d.from} to ${d.to}):`, ...series.map((s) => `  ${s.venue} vs ${s.kind}: mean ${bps(s.stats.mean)}, low ${bps(s.stats.min)}, high ${bps(s.stats.max)}, last ${bps(s.stats.last)}`))
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coin: d.coin, hours: d.hours, tf: d.tf, from: d.from, to: d.to, now: d.now ?? [], series: (d.series ?? []).map((s) => ({ ...s, points: (s.points ?? []).slice(-50), ...((s.points?.length ?? 0) > 50 ? { shortened: { points: { shown: 50, total: s.points.length } } } : {}) })), meta: res.meta } }
    },
  },
  {
    name: 'get_events',
    title: 'Risk radar events',
    description: 'Risk radar events, newest first: whale moves, whales near liquidation, big liquidations, cascades, funding extremes and flips, open interest spikes, records, exploits/hacks, stablecoin depegs, TVL drops, exchange outflows, unusual outflows from tracked protocols (scored, with a confidence; later changes arrive as updates of the same case). Use it for "what just happened?".',
    inputSchema: obj({
      kinds: { type: 'array', items: { type: 'string', enum: RADAR_KINDS }, uniqueItems: true, description: 'Only these event kinds (default all).' },
      min_severity: { type: 'integer', minimum: 1, maximum: 4, description: '1 info, 2 notable, 3 major, 4 critical (default 1).' },
      coin: COIN,
      limit: limitProp(10, 50, 'events'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/radar/events', { kinds: a.kinds?.length ? a.kinds : undefined, minSeverity: a.min_severity, coin: a.coin, limit: clampInt(a.limit, 10, 1, 50) }, signal)
      const lines = res.data.length ? ['Radar events (newest first):', ...res.data.map((e) => `  ${e.ts} [sev ${e.severity}] ${e.kind}${e.coin ? ` ${e.coin}` : ''}: ${quoted(e.title)}`)] : ['No radar events match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { events: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_candles',
    title: 'Price candles',
    description: 'OHLC price candles of one coin (UTC-aligned) with volume: the price change, high and low over the window plus the newest candles. Each candle also carries volumeAllUsd, the volume of every perpetual venue that covers the whole bucket, summed (volume venues adds the split per venue). Use it for price context next to positioning or liquidation data. Optional: price oracle for the Hyperliquid oracle reference price (not a trade price), market spot for the trade candles of a Hyperliquid USDC spot pair.',
    inputSchema: obj(
      {
        coin: { ...COIN, pattern: '^(@[0-9]{1,6}|[A-Za-z0-9][A-Za-z0-9:._-]{0,39})$', description: `${COIN.description} With market spot also a spot token name (UBTC, PURR) or a spot pair key (@142).` },
        tf: withEnum({ type: 'string', description: 'Candle interval (default 1h).' }, paramEnum('/candles/{coin}', 'tf')),
        price: withEnum({ type: 'string', description: 'oracle = Hyperliquid oracle price candles of the perp market instead of the default series: a reference price, not a trade price, without volume. Not combinable with market spot.' }, paramEnum('/candles/{coin}', 'price')),
        market: withEnum({ type: 'string', description: 'perp (default) or spot = trade candles of the Hyperliquid spot pair quoted in USDC. A coin without such a pair answers not_found.' }, paramEnum('/candles/{coin}', 'market')),
        volume: withEnum({ type: 'string', description: 'venues = each candle also lists volumeByVenue, the parts of volumeAllUsd per venue.' }, paramEnum('/candles/{coin}', 'volume')),
        limit: limitProp(24, 200, 'candles'),
        from: isoTime('Start (default: `limit` candles before `to`).'),
        to: isoTime('End, exclusive (default now).'),
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 24, 1, 200)
      const res = await api('/candles/{coin}', { tf: a.tf ?? '1h', limit, from: a.from, to: a.to, price: a.price, market: a.market, volume: a.volume }, signal, { coin: a.coin })
      const d = res.data
      const k = d.candles
      // The series the candles are: said in the text, so an oracle reference price is never read as a trade price.
      const series = a.price === 'oracle' ? ' oracle price (reference price, not a trade price)' : a.market === 'spot' ? ' spot' : ''
      // data.oracle (who sets the oracle) and data.spot (the pair traded) come only with these options.
      const extra = { ...(d.oracle ? { oracle: d.oracle } : {}), ...(d.spot ? { spot: d.spot } : {}) }
      if (!k.length) return { text: `No ${d.tf}${series} candles for ${d.coin} in this window. ${footer(res.meta)}`, structured: { coin: d.coin, tf: d.tf, ...extra, candles: [], meta: res.meta } }
      const first = k[0]
      const last = k[k.length - 1]
      const high = Math.max(...k.map((c) => c.high))
      const low = Math.min(...k.map((c) => c.low))
      const vol = k.reduce((s, c) => s + (c.volumeUsd ?? 0), 0)
      // API 1.70.0: the volume of all venues per candle (null where no venue covers the bucket).
      const all = k.filter((c) => typeof c.volumeAllUsd === 'number')
      const volAll = all.reduce((s, c) => s + c.volumeAllUsd, 0)
      const lines = [
        `${d.coin} ${d.tf}${series} candles from ${first.t} to ${last.t} (${k.length}): open ${price(first.open)}, last close ${price(last.close)} (${signedPct((last.close - first.open) / first.open)}), high ${price(high)}, low ${price(low)}${vol ? `, volume ${usd(vol)}` : ''}${volAll ? `, volume of all venues ${usd(volAll)} (${all.length} of ${k.length} candles covered)` : ''}.`,
        'Newest candles (time, open, high, low, close):',
        ...k.slice(-8).map((c) => `  ${c.t} ${exact(c.open)} ${exact(c.high)} ${exact(c.low)} ${exact(c.close)}${c.complete ? '' : ' (partial)'}`),
        footer(res.meta),
      ]
      return { text: lines.join('\n'), structured: { coin: d.coin, tf: d.tf, ...extra, candles: k, meta: res.meta } }
    },
  },
  {
    name: 'get_screener',
    title: 'Market screener',
    description: 'Every coin in one table: price and open-interest change, funding now and predicted, long/short, liquidations in 24 h, nearest liquidation cluster, RSI and volatility. openInterestOneSideUsd counts every contract once on every exchange, oiUsd adds up the exchanges in their own counting. Sort to find movers, crowded trades or extreme funding.',
    inputSchema: obj({
      sort: withEnum({ type: 'string', description: 'Sort column (default oi = open interest).' }, paramEnum('/screener', 'sort')),
      dir: { type: 'string', enum: ['desc', 'asc'], description: 'desc (default) or asc.' },
      coin: COIN,
      min_oi_usd: { type: 'integer', minimum: 0, description: 'Only coins with at least this open interest (USD).' },
      limit: limitProp(15, 50, 'coins'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/screener', { sort: a.sort, dir: a.dir, coin: a.coin, minOiUsd: a.min_oi_usd, limit: clampInt(a.limit, 15, 1, 50) }, signal)
      const lines = res.data.length
        ? [
            `Screener sorted by ${a.sort ?? 'oi'} ${a.dir ?? 'desc'}:`,
            ...res.data.map(
              (r) =>
                `  ${r.coin}: ${price(r.mark)} (${signedPct(r.change24h)} 24h), OI ${usd(r.openInterestOneSideUsd ?? r.oiUsd)} (${signedPct(r.oiChange24h)}), funding ${pct(r.fundingApr, 1)} APR, L/S ${ratio(r.lsHl)}, liquidations 24h ${usd(r.liq24hUsd)}${r.clusterDistance !== null ? `, nearest cluster ${signedPct(r.clusterDistance)} (${usd(r.clusterUsd)} ${r.clusterSide ?? ''})` : ''}${r.rsi1h !== null ? `, RSI 1h ${r.rsi1h.toFixed(0)}` : ''}`,
            ),
          ]
        : ['No coins match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { rows: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_orderbook',
    title: 'Order book and walls',
    description: 'Order book liquidity of one coin: depth within bands around the mid (bids vs asks, imbalance), the largest walls with their status (active, pulled before the price arrived, filled) and, where the venues give them, the best bid and offer with size per venue. Use it for support / resistance from resting orders. view depth: how the depth changed over a window, per venue the bid and ask USD within 0.5 %, 1 % and 2 % of the mid from the stored books.',
    inputSchema: obj(
      {
        coin: COIN,
        venue: withEnum({ type: 'string', description: 'Only this venue (default every venue the licence allows).' }, [...new Set([...(paramEnum('/orderbook/{coin}', 'venue') ?? []), ...(paramEnum('/orderbook/{coin}/depth', 'venue') ?? [])])]),
        walls: { type: 'integer', minimum: 1, maximum: 20, description: 'Walls to list (default 8).' },
        view: { type: 'string', enum: ['now', 'depth'], description: 'now (default): the current book and walls; depth: the depth bands over a window, at most 48 points per venue.' },
        hours: { type: 'integer', minimum: 1, maximum: BOOK_MAX_HOURS, description: 'view depth: window in hours (default 24; clamped to the book history of the plan: no key 24, free keys 2,160 (90 days), Pro 8,760 (1 year), Desk and Business everything stored; the answer says when it was cut).' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      if (a.view === 'depth') return orderbookDepthView(a, signal, api)
      const res = await api('/orderbook/{coin}', { venue: a.venue }, signal, { coin: a.coin })
      const d = res.data
      const walls = d.walls.slice(0, clampInt(a.walls, 8, 1, 20))
      if (!d.venues.length && !walls.length)
        return { text: `No current order book for ${d.coin}: no fresh snapshot of a venue the API serves (books are kept fresh for the most active coins only). ${footer(res.meta)}`, structured: { coin: d.coin, mid: d.mid, updatedAt: d.updatedAt, venues: [], depth: d.depth, walls: [], meta: res.meta } }
      const lines = [`${d.coin} order book: mid ${price(d.mid)}, venues ${[...new Set(d.venues.map((v) => v.venue))].join(', ') || 'none'}, updated ${d.updatedAt ?? 'n/a'}.`]
      if (d.depth.length) lines.push('Depth around the mid:', ...d.depth.map((x) => `  ±${pct(x.pct, 1)}: bids ${usd(x.bidUsd)}, asks ${usd(x.askUsd)}${x.imbalance !== null ? `, imbalance ${signedPct(x.imbalance, 0)}` : ''}`))
      // depth1pctPartial (API 1.54.0): the venue's book ends before 1 % on a side, so its 1 % depth is a lower bound.
      const partial = [...new Set(d.venues.filter((v) => v.depth1pctPartial).map((v) => v.venue))]
      if (partial.length) lines.push(`The book of ${partial.join(', ')} does not reach 1% from the mid on a side: its depth there is a lower bound.`)
      // data.bbo (API 1.73.0, absent while the feed is paused): the exact best bid and offer with size per venue.
      const bbo = d.bbo ?? []
      if (bbo.length) lines.push('Best bid / offer per venue:', ...bbo.map((q) => `  ${q.venue}: bid ${price(q.bidPx)} (${usd(q.bidUsd)}), ask ${price(q.askPx)} (${usd(q.askUsd)}), spread ${q.spreadBps.toFixed(2)} bps, ${Math.round(q.ageMs / 1000)} s old`))
      if (walls.length) lines.push('Walls (largest first):', ...walls.map((w) => `  ${w.side} ${price(w.px)} on ${w.venue}: ${usd(w.usd)} (max ${usd(w.maxUsd)}), ${w.status}${w.endedAt ? ` at ${w.endedAt}` : ''}`))
      else lines.push('No walls right now.')
      lines.push(footer(res.meta))
      const venues = d.venues.map((v) => omit(v, 'bids', 'asks'))
      return { text: lines.join('\n'), structured: { coin: d.coin, mid: d.mid, updatedAt: d.updatedAt, venues, depth: d.depth, walls: walls.map((w) => omit(w, 'history')), bbo, meta: res.meta } }
    },
  },
  {
    name: 'get_order_flow',
    title: 'Order flow (CVD)',
    description: 'Taker flow of one coin over a window: buy vs sell volume, delta and cumulative volume delta in total, per venue, by print size and for tracked whales, plus the volume profile (point of control, value area). Use it for "who is buying BTC?".',
    inputSchema: obj(
      {
        coin: COIN,
        hours: { type: 'integer', minimum: 1, maximum: FLOW_MAX_HOURS, description: 'Window in hours (default 24; clamped to the order-flow history of the plan: no key 24, free keys 2,160 (90 days), Pro 8,760 (1 year), Desk and Business everything stored; the answer says when it was cut).' },
        venue: withEnum({ type: 'string', description: 'Only this venue.' }, paramEnum('/flow/{coin}', 'venue')),
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const hours = clampInt(a.hours, 24, 1, FLOW_MAX_HOURS)
      const res = await api('/flow/{coin}', { hours, venue: a.venue }, signal, { coin: a.coin })
      const d = res.data
      const t = d.totals
      const lines = [
        `${d.coin} taker flow ${d.from} → ${d.to} (${d.stepMinutes}-minute bars): buys ${usd(t.buyUsd)}, sells ${usd(t.sellUsd)}, delta ${usd(t.delta)} in ${t.trades} prints.`,
      ]
      if (d.byVenue.length) lines.push(`By venue: ${d.byVenue.map((v) => `${v.venue} ${v.market} ${usd(v.buyUsd - v.sellUsd)}`).join(', ')}.`)
      // data.resolution (API 1.68.0): a venue whose line is its own hourly taker volume (no trade recording) is said so.
      const hourly = Object.entries(d.resolution ?? {}).filter(([, r]) => r === 'hour').map(([v]) => v)
      if (hourly.length) lines.push(`Hourly taker volume as the venue reports it (no split by print size): ${hourly.join(', ')}.`)
      if (d.bySize.length) lines.push(`By print size (delta): ${d.bySize.map((s) => `${s.label} ${usd(s.buyUsd - s.sellUsd)}`).join(', ')}.`)
      if (d.whales) lines.push(`Tracked whales: bought ${usd(d.whales.buyUsd)}, sold ${usd(d.whales.sellUsd)}.`)
      if (d.profile?.poc !== null && d.profile?.poc !== undefined) lines.push(`Volume profile: point of control ${price(d.profile.poc)}${d.profile.valueArea ? `, value area ${price(d.profile.valueArea.lo)}–${price(d.profile.valueArea.hi)}` : ''}.`)
      lines.push(footer(res.meta))
      return {
        text: lines.join('\n'),
        structured: {
          coin: d.coin,
          from: d.from,
          to: d.to,
          stepMinutes: d.stepMinutes,
          resolution: d.resolution ?? {},
          totals: t,
          byVenue: d.byVenue.map((v) => omit(v, 'points')),
          bySize: d.bySize.map((s) => omit(s, 'points')),
          whales: d.whales ? { buyUsd: d.whales.buyUsd, sellUsd: d.whales.sellUsd } : null,
          profile: d.profile ? { poc: d.profile.poc, valueArea: d.profile.valueArea, totalUsd: d.profile.totalUsd } : null,
          meta: res.meta,
        },
      }
    },
  },
  {
    name: 'get_large_trades',
    title: 'Large-trade tape',
    description: 'The newest large taker prints (trades above the tape threshold) with side, price, size and whether a tracked whale was the taker.',
    inputSchema: obj({
      coin: COIN,
      venue: withEnum({ type: 'string', description: 'Only this venue.' }, paramEnum('/tape', 'venue')),
      side: { type: 'string', enum: ['buy', 'sell'], description: 'Side of the taker.' },
      min_usd: { type: 'integer', minimum: 0, description: 'Only prints of at least this many USD.' },
      minutes: { type: 'integer', minimum: 1, maximum: TAPE_MAX_MINUTES, description: 'Look-back window in minutes (default 60; clamped to the order-flow history of the plan, the answer says when it was cut).' },
      limit: limitProp(20, 50, 'prints'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/tape', { coin: a.coin, venue: a.venue, side: a.side, minUsd: a.min_usd, sinceMinutes: clampInt(a.minutes, 60, 1, TAPE_MAX_MINUTES), limit: clampInt(a.limit, 20, 1, 50) }, signal)
      const lines = res.data.length ? ['Large trades (newest first):', ...res.data.map((p) => `  ${p.ts} ${p.venue} ${p.coin} ${p.side} ${usdExact(p.usd)} at ${exact(p.px)}${p.whale ? ' (tracked whale)' : ''}`)] : ['No large trades match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { prints: res.data, meta: res.meta } }
    },
  },
  // Every Hyperliquid trade of one market, the tick tape.
  {
    name: 'get_trades',
    title: 'Tick trades',
    description: 'Every trade of one Hyperliquid market, newest first: exchange time, taker side, exact price and size, USD, trade id and both wallets (buyer and seller). Perpetuals, HIP-3 markets (xyz:TSLA) and spot pairs. venue lighter: every trade of one Lighter market (BTC, 1000PEPE, spot ETH-USDC) with trade type, no wallets. Filter by side, minimum USD or one address; window clamped to the plan history. view candles: second candles from the same trades (tf 1s to 1m) with exact OHLC, volume, VWAP and taker buy volume, oldest first. For large prints on every venue use get_large_trades.',
    inputSchema: obj(
      {
        coin: COIN,
        venue: { type: 'string', enum: ['hyperliquid', 'lighter'], description: 'hyperliquid (default) or lighter (view trades only).' },
        side: { type: 'string', enum: ['buy', 'sell'], description: 'Side of the taker.' },
        min_usd: { type: 'number', minimum: 0, description: 'Only trades of at least this many USD.' },
        address: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$', description: 'Only trades of this Hyperliquid address on either side (Hyperliquid only).' },
        from: isoTime('Window start (default the last 60 minutes).'),
        to: isoTime('Window end (default now).'),
        limit: limitProp(25, 200, 'trades (view candles: intervals, up to 1000)'),
        view: { type: 'string', enum: ['trades', 'candles'], description: 'trades (default) or candles: OHLC, volume and VWAP per interval from the same trades (side, min_usd and address do not apply).' },
        tf: { type: 'string', enum: ['1s', '5s', '15s', '30s', '1m'], description: 'view candles: candle width (default 1s); one call covers at most an hour.' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      if (a.view === 'candles') {
        const res = await api('/trades/{coin}/candles', { tf: a.tf, from: a.from, to: a.to, limit: clampInt(a.limit, 60, 1, 1000) }, signal, { coin: a.coin })
        const d = res.data ?? {}
        const rows = d.candles ?? []
        const lines = rows.length
          ? [`${d.coin} ${d.tf} candles (oldest first):`, ...rows.map((c) => `  ${c.t} O ${c.open} H ${c.high} L ${c.low} C ${c.close}, volume ${c.volume} (${usd(c.quoteVolume)}), VWAP ${c.vwap}, ${c.trades} trades, taker buys ${c.buyVolume}`)]
          : ['No trades in this window.']
        if (res.meta?.nextCursor) lines.push('The read stopped early in a busy window: ask again with a later from.')
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { tf: d.tf, candles: rows, meta: res.meta } }
      }
      const res = await api('/trades/{coin}', { venue: a.venue, side: a.side, minUsd: a.min_usd, address: a.address, from: a.from, to: a.to, limit: clampInt(a.limit, 25, 1, 200) }, signal, { coin: a.coin })
      const rows = res.data ?? []
      const lines = rows.length
        ? [`${rows[0].coin} trades (newest first):`, ...rows.map((t) => `  ${t.ts} ${t.side} ${exact(t.sz)} at ${exact(t.px)} (${usdExact(t.usd)})${t.venue === 'lighter' ? `, ${t.type}` : `, buyer ${short(t.buyer)}, seller ${short(t.seller)}${t.liquidation ? ', liquidation' : ''}`}`)]
        : ['No trades match.']
      if (res.meta?.nextCursor) lines.push('More trades are in the window (narrow it with from / to or raise limit).')
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { trades: rows, meta: res.meta } }
    },
  },
  {
    name: 'get_movements',
    title: 'Whale movements',
    description: 'Large on-chain transfers and whale moves, newest first: exchange in/outflows, transfers between wallets, stablecoin mints and burns, bridges, DEX swaps and large Hyperliquid positions and trades, with labels where a source names the wallet.',
    inputSchema: obj({
      types: { type: 'array', items: { type: 'string', enum: MOVEMENT_TYPES }, uniqueItems: true, description: 'Only these movement types (default all).' },
      chain: withEnum({ type: 'string', description: 'Only this chain.' }, paramEnum('/movements', 'chain')),
      asset: { type: 'string', pattern: '^[A-Za-z0-9.]{1,20}$', description: 'Asset symbol, e.g. BTC, ETH, USDT.' },
      min_usd: { type: 'integer', minimum: 0, description: 'Only movements of at least this many USD.' },
      labelled: { type: 'boolean', description: 'Only movements with a labelled sender or receiver.' },
      limit: limitProp(15, 50, 'movements'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/movements', { type: a.types?.length ? a.types : undefined, chain: a.chain, asset: a.asset, minUsd: a.min_usd, labelled: a.labelled ? 'true' : undefined, limit: clampInt(a.limit, 15, 1, 50) }, signal)
      const lines = res.data.length ? ['Movements (newest first):', ...res.data.map((m) => `  ${m.ts} ${m.type} ${m.chain}: ${quoted(m.title)}${m.context ? ` (${quoted(m.context)})` : ''}`)] : ['No movements match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { movements: res.data.map((m) => omit(m, 'details')), meta: res.meta } }
    },
  },
  {
    name: 'get_traders',
    title: 'Trader leaderboard',
    description: 'Hyperliquid trader leaderboard: PnL and ROI per window, account value, observed win rate, drawdown, Sharpe and style tags. Use it to find consistently profitable wallets; follow up with get_wallet.',
    inputSchema: obj({
      sort: withEnum({ type: 'string', description: 'Sort (default pnl_month).' }, paramEnum('/traders', 'sort')),
      style: withEnum({ type: 'string', description: 'Only traders with this style tag (paid plans).' }, paramEnum('/traders', 'style')),
      address: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$', description: 'One trader instead of the board: account value, PnL, volume and rank per UTC day on which it was among the 1,000 largest (API 1.100.0).' },
      from: isoTime('With address: window start (default the start of the plan history).'),
      to: isoTime('With address: window end (default now).'),
      limit: limitProp(10, 50, 'traders, or days with address'),
    }),
    async run(a, signal, api = httpApi) {
      if (a.address) {
        const res = await api('/traders/{address}/history', { from: a.from, to: a.to }, signal, { address: a.address })
        const days = res.data.days ?? []
        const shown = days.slice(-clampInt(a.limit, 10, 1, 50))
        const lines = days.length
          ? [`${short(res.data.address)} on the leaderboard, ${days.length} days (newest ${shown.length}):`, ...shown.map((d) => `  ${d.day}: account ${usd(d.accountValue)}, PnL day ${usd(d.pnl.day)}, month ${usd(d.pnl.month)}, rank month ${d.rank.month ?? 'n/a'}`)]
          : ['This wallet was not among the 1,000 largest traders on any day of this window.']
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { traders: [], total: 0, full: true, address: res.data.address, days, meta: res.meta } }
      }
      const res = await api('/traders', { sort: a.sort, style: a.style, limit: clampInt(a.limit, 10, 1, 50) }, signal)
      const rows = res.data.rows
      const lines = rows.length
        ? [
            `Traders sorted by ${a.sort ?? 'pnl_month'} (${res.data.total} match):`,
            ...rows.map((t) => `  ${t.rank}. ${short(t.address)}${t.label ? ` [${walletName(t.label, t.labelSource)}]` : ''}: PnL month ${usd(t.pnl.month)}, all-time ${usd(t.pnl.allTime)}, ROI month ${pct(t.roi.month, 1)}, account ${usd(t.accountValue)}${t.observed.winRate !== null ? `, win rate ${pct(t.observed.winRate, 0)}` : ''}${t.styles.length ? ` [${t.styles.join(', ')}]` : ''}`),
          ]
        : ['No traders match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { traders: rows, total: res.data.total, full: res.data.full, meta: res.meta } }
    },
  },
  {
    name: 'get_smart_money',
    title: 'Smart money',
    description: 'What the most profitable tracked wallets do: convergence events (several top wallets opening the same side of a coin within a short window) and their current net positioning per coin.',
    inputSchema: obj({ coin: COIN, limit: limitProp(10, 50, 'events and coins') }),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 10, 1, 50)
      const res = await api('/smart-money', { coin: a.coin, limit }, signal)
      const d = res.data
      const lines = [`Smart money: ${d.wallets} wallets out of the top ${d.candidates} by all-time PnL.`]
      if (d.events.length) lines.push('Convergence events (newest first):', ...d.events.slice(0, limit).map((e) => `  ${e.ts} ${e.coin ?? ''} ${e.side ?? ''}: ${quoted(e.title)}`))
      else lines.push('No convergence events in the window.')
      if (d.positioning.length) lines.push('Positioning:', ...d.positioning.slice(0, limit).map((p) => `  ${p.coin}: longs ${usd(p.longUsd)} (${p.longWallets} wallets), shorts ${usd(p.shortUsd)} (${p.shortWallets})`))
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { events: d.events.slice(0, limit), positioning: d.positioning.slice(0, limit), wallets: d.wallets, candidates: d.candidates, meta: res.meta } }
    },
  },
  {
    name: 'get_whale_stops',
    title: 'Whale stop and take-profit map',
    description:
      'Resting stop-loss and take-profit orders of the largest tracked Hyperliquid wallets: with a coin, the orders per price bucket (sell stops and buy take-profits below the price, buy stops and sell take-profits above) with totals; without a coin, one row per coin with its largest stop cluster below and above the price. Only these wallets on the main dex, not the whole market. Use it for "where are whale stops on BTC?".',
    inputSchema: obj({
      coin: { ...COIN, description: 'Coin for the bucket map (optional; without it: one row per coin; required for view history and orders).' },
      view: { type: 'string', enum: ['map', 'history', 'orders'], description: 'map (default): the map now. history: the stored map of the coin every 15 minutes, newest first (API 1.100.0). orders: the life of every large stop, take-profit and limit order of these wallets on the coin, newest first (API 1.100.0).' },
      from: isoTime('history / orders: window start (default the start of the plan history).'),
      to: isoTime('history / orders: window end (default now).'),
      address: { type: 'string', pattern: '^0x[0-9a-fA-F]{40}$', description: 'orders: only this wallet (0x address), with its open orders now.' },
      kind: { type: 'string', enum: ['stop', 'take_profit', 'limit'], description: 'orders: only this kind.' },
      limit: limitProp(10, 50, 'buckets per side, coins, snapshots or orders'),
    }),
    check: (a) => ((a.view === 'history' || a.view === 'orders') && !a.coin ? `view ${a.view} needs "coin".` : null),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 10, 1, 50)
      if (a.view === 'history') {
        const res = await api('/whales/stops/history', { coin: a.coin, from: a.from, to: a.to, limit }, signal)
        const snaps = res.data ?? []
        const lines = snaps.length
          ? [`${a.coin} whale stop / take-profit map, ${snaps.length} snapshots (newest first):`, ...snaps.map((m) => `  ${m.ts} mark ${price(m.mark)}: sell stops ${usd(m.totals.stopSellUsd)}, buy stops ${usd(m.totals.stopBuyUsd)}, sell TPs ${usd(m.totals.tpSellUsd)}, buy TPs ${usd(m.totals.tpBuyUsd)} (${m.orders} orders, ${m.wallets} wallets)`)]
          : [`No stored stop map of ${a.coin} in this window.`]
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { coin: a.coin, view: 'history', snapshots: snaps, meta: res.meta } }
      }
      if (a.view === 'orders') {
        const res = await api('/whales/orders/history', { coin: a.coin, address: a.address, kind: a.kind, from: a.from, to: a.to, limit }, signal)
        const d = res.data
        const lines = d.orders.length
          ? [`${d.coin} whale orders (newest first):`, ...d.orders.map((o) => `  ${o.firstSeen} ${short(o.address)} ${o.kind} ${o.side} ${o.size} at ${price(o.price)} (${usd(o.usd)}), ${o.endReason ? `${o.endReason} ${o.goneAt ?? `after ${o.lastSeen}`}` : `open at ${o.lastSeen}`}`)]
          : [`No large whale order of ${d.coin} in this window.`]
        if (d.open) lines.push(`Open now (read ${d.open.fetchedAt}): ${d.open.orders.length} orders.`)
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { coin: d.coin, view: 'orders', orders: d.orders, open: d.open ?? null, meta: res.meta } }
      }
      const res = await api('/whales/stops', { coin: a.coin }, signal)
      const d = res.data
      const cov = d.coverage ? `Read from ${d.coverage.walletsFresh} wallets, ${d.coverage.walletsWithOrders} with orders; oldest read ${d.coverage.oldestFetch ?? 'n/a'}.` : ''
      const parts = (b) => [['sell stops', b.stopSellUsd], ['buy stops', b.stopBuyUsd], ['sell TPs', b.tpSellUsd], ['buy TPs', b.tpBuyUsd]].filter(([, v]) => v > 0).map(([k, v]) => `${k} ${usd(v)}`).join(', ')
      if (d.map) {
        const m = d.map
        const sum = (b) => b.stopSellUsd + b.stopBuyUsd + b.tpSellUsd + b.tpBuyUsd
        const side = (below) => m.buckets.filter((b) => (below ? b.top <= m.mark : b.px >= m.mark)).sort((x, y) => sum(y) - sum(x)).slice(0, limit)
        const fmt = (b) => `  ${price(b.px)} to ${price(b.top)}: ${parts(b)} (${b.orders} orders, ${b.wallets} wallets, ${signedPct((b.px - m.mark) / m.mark, 1)})`
        const below = side(true)
        const above = side(false)
        const t = m.totals
        const lines = [`${m.coin} whale stop / take-profit map, mark ${price(m.mark)}, buckets of ${price(m.bucketSize)}: sell stops ${usd(t.stopSellUsd)}, buy stops ${usd(t.stopBuyUsd)}, sell TPs ${usd(t.tpSellUsd)}, buy TPs ${usd(t.tpBuyUsd)} (${t.orders} orders, ${t.wallets} wallets).`]
        if (below.length) lines.push('Largest buckets below the price:', ...below.map(fmt))
        if (above.length) lines.push('Largest buckets above the price:', ...above.map(fmt))
        if (!below.length && !above.length) lines.push('No resting stop or take-profit orders of these wallets in this coin.')
        lines.push(cov, footer(res.meta))
        return { text: lines.filter(Boolean).join('\n'), structured: { coin: m.coin, mark: m.mark, bucketSize: m.bucketSize, totals: t, below, above, table: [], limited: d.limited, coverage: d.coverage ?? null, meta: res.meta } }
      }
      const rows = (d.table ?? []).slice(0, limit)
      const near = (n, word) => (n ? `largest ${word} ${price(n.px)} (${usd(n.usd)}, ${signedPct(n.distance, 1)})` : `none ${word}`)
      const lines = rows.length ? ['Whale stops per coin (largest first):', ...rows.map((r) => `  ${r.coin}: ${parts(r) || 'no orders'}; ${near(r.nearestBelow, 'below')}, ${near(r.nearestAbove, 'above')}`)] : ['No resting stop or take-profit orders of the tracked wallets right now.']
      if (d.limited) lines.push('Your plan shows the top rows of this table; ask for a coin to see its full map.')
      lines.push(cov, footer(res.meta))
      return { text: lines.filter(Boolean).join('\n'), structured: { coin: null, mark: null, bucketSize: null, totals: null, below: [], above: [], table: rows, limited: d.limited, coverage: d.coverage ?? null, meta: res.meta } }
    },
  },
  {
    name: 'get_whales_vs_crowd',
    title: 'Whales vs crowd positioning',
    description:
      'Do the large accounts lean the other way from the crowd? For one coin (or ALL), the long share of tracked Hyperliquid accounts worth $10M or more (by USD) against the crowd below $10M (by accounts), now and over a window, with the gap and how often the two groups leaned opposite ways. Use it for "are whales long or short BTC compared with retail?".',
    inputSchema: obj(
      {
        coin: { ...COIN, description: 'Coin name, e.g. BTC, or ALL for every position.' },
        hours: { type: 'integer', minimum: 1, maximum: WINDOW_MAX_HOURS, description: 'Window in hours (default 168; the plan history applies).' },
      },
      ['coin'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/cohorts/{coin}/whales-vs-crowd', { hours: a.hours }, signal, { coin: a.coin })
      const d = res.data
      const pts = (f) => (f === null || f === undefined || !Number.isFinite(f) ? 'n/a' : `${f > 0 ? '+' : ''}${(f * 100).toFixed(0)} points`)
      const lines = [`${d.coin} whales (accounts of $10M or more, by USD) vs crowd (below $10M, by accounts):`]
      const n = d.now
      if (d.summary) lines.push(d.summary)
      if (n) lines.push(`Now (${n.t}): whales ${pct(n.whaleShare, 0)} long (${usd(n.whaleLongUsd)} long, ${usd(n.whaleShortUsd)} short, ${n.whaleAccounts} accounts), crowd ${pct(n.crowdShare, 0)} long (${n.crowdLongAccounts} long, ${n.crowdShortAccounts} short accounts), gap ${pts(n.gap)}${n.opposite ? ', leaning opposite ways' : ''}.`)
      if (d.points?.length) lines.push(`Over ${d.hours} h (${d.points.length} readings, every ${d.stepMinutes} min): opposite leans in ${pct(d.oppositeShare, 0)} of readings, gap from ${pts(d.gapMin)} to ${pts(d.gapMax)}.`)
      if (!n && !d.points?.length) lines.push(`No counted cohort reading for ${d.coin} in this window.`)
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coin: d.coin, hours: d.hours, stepMinutes: d.stepMinutes, now: n ?? null, summary: d.summary ?? null, oppositeShare: d.oppositeShare ?? null, gapMin: d.gapMin ?? null, gapMax: d.gapMax ?? null, points: (d.points ?? []).slice(-50), ...cutField(cutInfo([['points', d.points, 50]])), meta: res.meta } }
    },
  },
  // Positions, cohorts, new wallets and insurance funds.
  {
    name: 'get_top_positions',
    title: 'Largest open positions',
    description:
      'The largest open positions right now, by USD: coin, side, size, entry, mark, liquidation price and its distance, leverage, unrealised PnL and the wallet (address and label). One coin or all coins, Hyperliquid by default or another perp DEX whose accounts we store. Use it for "who holds the biggest BTC shorts?" or "which large positions are close to liquidation?".',
    inputSchema: obj({
      coin: { ...COIN, description: 'Only this coin (default every coin).' },
      side: { type: 'string', enum: ['long', 'short'], description: 'Only longs or only shorts.' },
      min_usd: { type: 'number', minimum: 0, description: 'Only positions of at least this many USD.' },
      venue: withEnum({ type: 'string', description: 'hyperliquid (default) or another perp DEX whose accounts are stored.' }, paramEnum('/positions/top', 'venue')),
      limit: limitProp(20, 100, 'positions'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/positions/top', { coin: a.coin, side: a.side, minUsd: a.min_usd, venue: a.venue, limit: clampInt(a.limit, 20, 1, 100) }, signal)
      const rows = res.data ?? []
      const head = `Largest open positions${a.coin ? ` in ${upper(a.coin)}` : ''}${a.side ? ` (${a.side}s)` : ''}${a.venue ? ` on ${a.venue}` : ''}, by USD:`
      const line = (p, i) => {
        const lev = p.leverage ? `, ${p.leverage}x${p.leverageType ? ` ${p.leverageType}` : ''}` : ''
        const name = p.label ? `, label: ${quoted(p.label)}` : ''
        return `  ${i + 1}. ${p.coin} ${p.side} ${usdExact(p.positionUsd)}${lev}, entry ${exact(p.entryPx)}, mark ${exact(p.mark)}, liq ${exact(p.liqPx)} (${signedPct(p.liqDistance)} from mark), uPnL ${usdExact(p.unrealizedPnl)}, ${short(p.address)}${name}`
      }
      const lines = rows.length ? [head, ...rows.map(line)] : ['No open position matches.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { positions: rows, meta: res.meta } }
    },
  },
  {
    name: 'get_cohorts',
    title: 'Cohort positioning',
    description:
      'How wallet cohorts are positioned on one coin or on every position (ALL): by account size (shrimp to whale) and by all-time PnL (profitable, flat, losing, rekt), each with long and short USD, wallets and long share, the change of the long share over 1 h to 7 d, and the recent position changes of $50k or more with the cohorts of the wallet. Use it for "are profitable traders long ETH?" or "what are whales doing on HYPE?".',
    inputSchema: obj({
      coin: { ...COIN, description: 'Coin name, e.g. BTC, or ALL for every position (default ALL).' },
      dim: withEnum({ type: 'string', description: 'size (account value) or pnl (all-time PnL): only the rows of that dimension.' }, paramEnum('/cohorts', 'dim')),
      cohort: withEnum({ type: 'string', description: 'With dim: only the position changes of this cohort.' }, paramEnum('/cohorts', 'cohort')),
      limit: limitProp(10, 50, 'position changes'),
    }),
    check: (a) => (a.cohort && !a.dim ? 'cohort needs "dim" (size or pnl)' : null),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 10, 1, 50)
      const res = await api('/cohorts', { coin: a.coin, dim: a.dim, cohort: a.cohort, limit }, signal)
      const d = res.data
      const pts = (f) => (f === null || f === undefined || !Number.isFinite(f) ? 'n/a' : `${f > 0 ? '+' : ''}${(f * 100).toFixed(1)} points`)
      const lines = [`${d.coin} cohorts (snapshot ${d.snapshotAt ?? 'n/a'}):`]
      for (const r of d.rows ?? []) lines.push(`  ${r.label ?? r.cohort} (${r.dim}): ${pct(r.longShare, 0)} long, ${usd(r.longUsd)} long / ${usd(r.shortUsd)} short, ${r.longWallets} / ${r.shortWallets} wallets, long share 24h ${pts(r.change?.['24h'])}`)
      if (!d.rows?.length) lines.push('  No cohort snapshot stored for this coin.')
      const changes = (d.changes ?? []).slice(0, limit)
      if (changes.length) lines.push('Recent position changes of $50k or more:', ...changes.map((c) => `  ${c.ts} ${c.coin} ${c.kind} ${c.side ?? ''} ${usd(c.usdDelta)} at ${price(c.price)}, ${short(c.address)} (${c.sizeCohort ?? 'n/a'}, ${c.pnlCohort ?? 'n/a'})`))
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { coin: d.coin, snapshotAt: d.snapshotAt ?? null, rows: d.rows ?? [], changes, netFlow1h: d.netFlow1h ?? [], since: d.since ?? null, meta: res.meta } }
    },
  },
  {
    name: 'get_fresh_wallets',
    title: 'Freshly funded accounts',
    description:
      'Accounts that deposited into Hyperliquid and opened a position soon after: per deposit the time, address, USD amount, asset and route, the earliest position after it (coin, side, USD, minutes after the deposit) and what is open now, with how many of all recorded deposits led to such an opening. Use it for "are new wallets funding and going long right now?" or to spot newly funded accounts that trade at once.',
    inputSchema: obj({
      hours: { type: 'integer', minimum: 1, maximum: 26280, description: 'Window of the deposits in hours (default 168; the plan history applies).' },
      within_hours: { type: 'integer', minimum: 1, maximum: 72, description: 'The opening must follow the deposit within this many hours (default 24).' },
      min_usd: { type: 'number', minimum: 0, description: 'Smallest deposit in USD.' },
      limit: limitProp(10, 100, 'accounts'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/wallets/fresh', { hours: a.hours, withinHours: a.within_hours, minUsd: a.min_usd, limit: clampInt(a.limit, 10, 1, 100) }, signal)
      const d = res.data
      const lines = [`Freshly funded accounts ${d.from} to ${d.to}: ${d.freshDeposits} of ${d.deposits} recorded deposits (from ${usd(d.depositFloorUsd)}) opened a position within ${d.withinHours} h.`]
      for (const e of d.events ?? []) {
        const fp = e.firstPosition
        lines.push(`  ${e.depositAt} ${short(e.address)} deposited ${usd(e.depositUsd)} ${e.asset ?? ''}${e.route ? ` via ${e.route}` : ''}${e.sourceChain ? ` from ${e.sourceChain}` : ''}${fp ? `, first position ${fp.coin} ${fp.side ?? ''} ${usd(fp.usd)} after ${e.minutes ?? 'n/a'} min` : ''}, open now ${usd(e.openUsdNow)}`)
      }
      if (!d.events?.length) lines.push('  No freshly funded account in this window.')
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { hours: d.hours, withinHours: d.withinHours, from: d.from, to: d.to, deposits: d.deposits, freshDeposits: d.freshDeposits, depositFloorUsd: d.depositFloorUsd, events: d.events ?? [], meta: res.meta } }
    },
  },
  {
    name: 'get_insurance_fund',
    title: 'Exchange insurance fund',
    description:
      'The insurance fund of an exchange: the newest balance per asset with its USD value, the pools (venue-wide or per symbol) and the total of one asset over a window, oldest to newest. A falling fund means liquidations were closed below their bankruptcy price. Use it for "how big is the Binance insurance fund and did it drop this week?".',
    inputSchema: obj(
      {
        venue: withEnum({ type: 'string', description: 'The exchange whose fund to read.' }, PATH_PARAMS['/insurance-fund/{venue}']?.venue?.enum),
        asset: { type: 'string', pattern: '^[A-Za-z0-9]{1,20}$', description: 'Asset of the history, e.g. USDT, USDC or BTC (default the largest stablecoin of the fund).' },
        from: isoTime('Start of the history (default 30 days back).'),
        to: isoTime('End of the history (default now).'),
      },
      ['venue'],
    ),
    async run(a, signal, api = httpApi) {
      const res = await api('/insurance-fund/{venue}', { asset: a.asset, from: a.from, to: a.to, limit: 1000 }, signal, { venue: a.venue })
      const d = res.data
      if (!d) return { text: [`No insurance fund balance of ${a.venue} is stored yet.`, footer(res.meta)].join('\n'), structured: { venue: a.venue, at: null, totalUsd: null, assets: [], pools: [], history: null, meta: res.meta } }
      const lines = [`${d.venue} insurance fund at ${d.at}: total ${d.totalUsd === null || d.totalUsd === undefined ? 'n/a (the exchange gives no USD value for every asset)' : usd(d.totalUsd)}.`]
      for (const x of (d.assets ?? []).slice(0, 10)) lines.push(`  ${x.asset}: ${x.balance}${x.valueUsd === null || x.valueUsd === undefined ? '' : ` (${usd(x.valueUsd)})`}`)
      const pts = d.history?.points ?? []
      if (pts.length) {
        const first = pts[0]
        const last = pts[pts.length - 1]
        const ch = first.balance ? (last.balance - first.balance) / first.balance : null
        lines.push(`${d.history.asset} from ${first.t} to ${last.t}: ${first.balance} to ${last.balance} (${signedPct(ch, 2)}), ${pts.length} stored changes.`)
      }
      lines.push(`${(d.pools ?? []).length} pool(s).`, footer(res.meta))
      const cut = cutInfo([['pools', d.pools, 50], ['history points', d.history ? pts : [], 200]])
      return { text: cutText(lines, cut), structured: { venue: d.venue, at: d.at, totalUsd: d.totalUsd ?? null, assets: d.assets ?? [], pools: (d.pools ?? []).slice(0, 50), history: d.history ? { asset: d.history.asset, points: pts.slice(-200) } : null, ...cutField(cut), meta: res.meta } }
    },
  },
  {
    name: 'get_adl',
    title: 'Auto-deleveraging (ADL)',
    description:
      'Auto-deleveraging, kept apart from liquidations: the fills the venues themselves flag as ADL (venue, coin, side where the venue gives it, exact price, size, USD and time, newest first) and the ADL state of every exchange market now (a risk rating LOW / MEDIUM / HIGH, or the 8-hour PnL drawdown ratio against the trigger ratio and the insurance pool balance), riskiest first. Use it for "was anyone auto-deleveraged on ETH today?" or "which markets are at high ADL risk right now?".',
    inputSchema: obj({
      venue: withEnum({ type: 'string', description: 'One venue: an ADL fill venue (lighter, dydx) or a venue with an ADL state per market (binance, bybit). Default all.' }, [...(paramEnum('/adl', 'venue') ?? []), ...(paramEnum('/adl/risk', 'venue') ?? [])]),
      coin: { ...COIN, description: 'Only this coin, e.g. BTC.' },
      from: isoTime('Start of the fills (default the start of the plan history).'),
      to: isoTime('End of the fills (default now).'),
      limit: limitProp(20, 200, 'fills'),
    }),
    async run(a, signal, api = httpApi) {
      const fillVenues = paramEnum('/adl', 'venue') ?? ['lighter', 'dydx']
      const riskVenues = paramEnum('/adl/risk', 'venue') ?? ['binance', 'bybit']
      const wantFills = !a.venue || fillVenues.includes(a.venue)
      const wantRisk = !a.venue || riskVenues.includes(a.venue)
      const lines = []
      const structured = { fills: [], markets: [], meta: null }
      if (wantFills) {
        const res = await api('/adl', { venue: a.venue, coin: a.coin, from: a.from, to: a.to, limit: clampInt(a.limit, 20, 1, 200) }, signal)
        structured.fills = res.data
        structured.meta = res.meta
        lines.push(res.data.length ? `ADL fills, newest first${res.meta?.nextCursor ? ' (more before these)' : ''}:` : 'No ADL fill in this window.')
        for (const e of res.data) lines.push(`  ${e.ts} ${e.venue} ${e.coin}${e.side ? ` ${e.side} closed` : ''}: ${e.size ?? 'n/a'} @ ${e.price ?? 'n/a'} = ${usd(e.usd)}`)
      }
      if (wantRisk) {
        const res = await api('/adl/risk', { venue: a.venue, coin: a.coin, limit: 200 }, signal)
        const m = res.data?.markets ?? []
        structured.markets = m.slice(0, 50)
        if (m.length > 50) structured.shortened = { ...structured.shortened, markets: { shown: 50, total: m.length } }
        structured.meta = structured.meta ?? res.meta
        if (m.length) lines.push('Published ADL state, riskiest first:')
        else lines.push('No published ADL state stored for this selection.')
        for (const r of m.slice(0, 15)) lines.push(r.venue === 'binance' ? `  binance ${r.symbol}: ${r.rating} since ${r.since}` : `  ${r.venue} ${r.symbol}: drawdown ratio ${r.pnlRatio} (trigger ${r.triggerRatio}, stop ${r.stopRatio}), pool ${r.poolBalance} ${r.quote ?? ''} since ${r.since}`)
        if (!wantFills) lines.push(footer(res.meta))
      }
      if (wantFills) lines.push(footer(structured.meta))
      return { text: lines.join('\n'), structured }
    },
  },
  {
    name: 'get_security_incidents',
    title: 'Security incidents',
    description: 'Hacks, exploits, depegs and other security incidents, newest first: detector events and curated incidents with the confirmed loss and primary-source links. A loss figure that a named party states and that could not be confirmed is marked "reported, not confirmed" (amountStatus "reported", amountReported with each source) and is never a confirmed amount.',
    inputSchema: obj({
      origin: withEnum({ type: 'string', description: 'all (default), detector or curated.' }, paramEnum('/security/incidents', 'origin')),
      chain: withEnum({ type: 'string', description: 'Only this chain.' }, paramEnum('/security/incidents', 'chain')),
      min_severity: { type: 'integer', minimum: 1, maximum: 4, description: '1 info, 2 notable, 3 major, 4 critical (default 1).' },
      limit: limitProp(10, 50, 'incidents'),
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/security/incidents', { origin: a.origin, chain: a.chain, minSeverity: a.min_severity, limit: clampInt(a.limit, 10, 1, 50) }, signal)
      const lines = res.data.length
        ? ['Security incidents (newest first):', ...res.data.map((i) => `  ${i.date} [sev ${i.severity}] ${i.type}${i.chains.length ? ` (${i.chains.join(', ')})` : ''}: ${quoted(i.title)}${i.amountUsd !== null ? ` (${usd(i.amountUsd)})` : i.amountStatus === 'reported' && i.amountReportedText ? ` (reported, not confirmed: ${i.amountReportedText})` : ''}${i.status ? `, ${i.status}` : ''}`)]
        : ['No incidents match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { incidents: res.data.map((i) => omit(i, 'data')), meta: res.meta } }
    },
  },
  {
    name: 'get_listed_wallets',
    title: 'Listed wallets',
    description: 'Wallets a cited listing names (OFAC SDN list, FBI / IC3 announcements, incident post-mortems of the affected protocol), each as "Listed as <category> by <source>, <date>" with a link. With an address: its listings, balances and tracked on-chain movements (404 when it is not listed). The other side of a movement is never labelled by us.',
    inputSchema: obj({
      address: { type: 'string', pattern: '^(0x[0-9a-fA-F]{40}|[A-Za-z0-9:]{20,120})$', description: 'One address (EVM, Bitcoin, Tron …): its listings and movements.' },
      category: withEnum({ type: 'string', description: 'Only this category (sanctioned, stolen_funds, exploit …).' }, paramEnum('/security/wallets', 'category')),
      source: withEnum({ type: 'string', description: 'Only this source: ofac_sdn, fbi_ic3 or incident.' }, paramEnum('/security/wallets', 'source')),
      network: withEnum({ type: 'string', description: 'Only this address family (evm, bitcoin, tron …).' }, paramEnum('/security/wallets', 'network')),
      limit: limitProp(10, 50, 'wallets or movements'),
    }),
    async run(a, signal, api = httpApi) {
      const limit = clampInt(a.limit, 10, 1, 50)
      if (a.address) {
        const res = await api('/security/wallets/{address}', { limit }, signal, { address: /^0x/i.test(a.address) ? a.address.toLowerCase() : a.address })
        const d = res.data
        const lines = [`${d.address} (${d.network}${d.tracked ? ', tracked' : ', not tracked on this network'}):`, ...d.listings.map((l) => `  ${l.listing} (${l.sourceUrl})`)]
        if (d.movements.length) lines.push('Movements (newest first):', ...d.movements.map((m) => `  ${m.ts} ${quoted(m.title)}${m.txUrl ? ` ${m.txUrl}` : ''}`))
        else lines.push('No tracked movements in the window.')
        lines.push(footer(res.meta))
        return { text: lines.join('\n'), structured: { wallet: d, meta: res.meta } }
      }
      const res = await api('/security/wallets', { category: a.category, source: a.source, network: a.network, limit }, signal)
      const lines = res.data.length ? ['Listed wallets (newest activity first):', ...res.data.map((w) => `  ${w.address} [${w.network}]: ${w.listing}${w.lastMoveTs ? `, last move ${w.lastMoveTs}` : ''}`)] : ['No listed wallets match.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { wallets: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_daily_report',
    title: 'Daily market report',
    description:
      'The daily market reports of Blockmetric Research, one per UTC day, written from stored figures of that day: liquidations by coin and venue, the largest orders, clusters, whales, funding and open interest. With date: the report of that day with its full text, section by section. Without date: the newest reports with headline, summary, coins and link. Use it for "what happened in crypto yesterday?", "summarise the market on 1 December" or "which days had the largest liquidations lately?". A day without a report answers 404 (the day is not over or its data was incomplete).',
    inputSchema: obj({
      date: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$', description: 'A UTC day as YYYY-MM-DD: the report of that day with its text.' },
      coin: { ...COIN, description: 'Without date: only reports that name this coin among the coins of the day, e.g. BTC.' },
      from: { ...ISO_TIME, description: 'Without date: only reports of days from this time on (ISO 8601 or a plain date).' },
      to: { ...ISO_TIME, description: 'Without date: only reports of days before this time (ISO 8601 or a plain date).' },
      limit: limitProp(5, 30, 'reports'),
    }),
    async run(a, signal, api = httpApi) {
      if (a.date) {
        const res = await api('/reports/{date}', {}, signal, { date: a.date })
        const d = res.data
        const lines = [`${d.title} (${d.date} UTC)`, d.url, '', d.intro]
        for (const s of d.sections) lines.push('', `## ${s.title}`, s.text)
        lines.push('', footer(res.meta))
        return { text: lines.join('\n'), structured: { report: d, meta: res.meta } }
      }
      const res = await api('/reports', { coin: a.coin, from: a.from, to: a.to, limit: clampInt(a.limit, 5, 1, 30) }, signal)
      const lines = res.data.length
        ? [`Daily reports (newest first${res.meta?.nextCursor ? ', more before these' : ''}):`, ...res.data.map((r) => `  ${r.date}: ${r.title}. ${r.summary} ${r.url}`)]
        : ['No daily report matches.']
      lines.push(footer(res.meta))
      return { text: lines.join('\n'), structured: { reports: res.data, meta: res.meta } }
    },
  },
  {
    name: 'get_exchange_flows',
    title: 'Exchange flows',
    description: 'On-chain flows into and out of exchange wallets over a window: inflow, outflow and net per exchange and asset (stablecoins, BTC, ETH). Net outflows often mean coins moving to self-custody, inflows coins ready to sell.',
    inputSchema: obj({
      hours: { type: 'integer', minimum: 1, maximum: WINDOW_MAX_HOURS, description: 'Window in hours (default 24; the plan history applies).' },
      exchange: { type: 'string', pattern: '^[A-Za-z0-9 ._-]{1,40}$', description: 'Only this exchange, e.g. Binance.' },
      asset: { type: 'string', pattern: '^[A-Za-z0-9.]{1,20}$', description: 'Only this asset family, e.g. USDT, BTC.' },
    }),
    async run(a, signal, api = httpApi) {
      const res = await api('/exchange-flows', { hours: clampInt(a.hours, 24, 1, WINDOW_MAX_HOURS), exchange: a.exchange, asset: a.asset }, signal)
      const d = res.data
      const lines = [`Exchange flows, last ${d.windowHours} h (since ${d.since}):`]
      if (d.byExchange.length) lines.push(...d.byExchange.slice(0, 15).map((x) => `  ${x.exchange}: in ${usd(x.inUsd)}, out ${usd(x.outUsd)}, net ${usd(x.netUsd)}`))
      else lines.push('  No flows in this window.')
      lines.push(footer(res.meta))
      const cut = cutInfo([['rows', d.rows, 50]])
      return { text: cutText(lines, cut), structured: { windowHours: d.windowHours, since: d.since, byExchange: d.byExchange, rows: d.rows.slice(0, 50), ...cutField(cut), coverageFrom: d.coverageFrom, updatedAt: d.updatedAt, meta: res.meta } }
    },
  },
  {
    name: 'get_my_limits',
    title: 'Plan, limits and usage',
    description:
      "The plan behind this server's key (or keyless access): requests per minute and per day and how many are left, the history window, heatmap intervals and whether commercial use is allowed. Use it before a large research task or when a tool reports a rate limit. Not counted against the limits.",
    inputSchema: obj({}),
    async run(_a, signal, api = httpApi) {
      const res = await api('/me', {}, signal)
      const d = res.data
      const left = (w) => (w ? `${w.remaining} of ${w.limit} left (resets ${w.resetsAt})` : 'n/a')
      const lines = [
        `${d.keyless ? 'Keyless access' : `Key ${d.key?.masked ?? ''}`} on plan ${d.plan}${d.key?.expiresAt ? `, key expires ${d.key.expiresAt}` : ''}.`,
        `Requests: ${d.limits.perMinute} per minute, ${left(d.usage.minute)}; ${d.limits.perDay} per day, ${left(d.usage.day)}.`,
        `Data: ${d.access.historyDays} days of history, heatmap intervals ${d.access.heatmapTimeframes.join(', ')}, ${d.access.commercial ? 'commercial use allowed' : 'non-commercial use'}.`,
      ]
      if (d.overage?.available) lines.push(`Overage beyond the daily limit: ${d.overage.enabled ? 'on' : 'off'}.`)
      if (d.restrictedVenues?.length) lines.push(`Raw rows of ${d.restrictedVenues.join(', ')} are not served through the API (aggregates are).`)
      return { text: lines.join('\n'), structured: { ...d, key: d.key ? { masked: d.key.masked, expiresAt: d.key.expiresAt } : null } }
    },
  },
  {
    name: 'get_api_status',
    title: 'API status',
    description: 'Whether the Blockmetric API and its data feeds are healthy right now: overall status, API version, feeds that are delayed or down, and open incidents. Use it when data looks stale or a tool fails.',
    inputSchema: obj({}),
    async run(_a, signal, api = httpApi) {
      const res = await api('/status', {}, signal)
      const d = res.data
      const notOk = (d.feeds ?? []).filter((f) => f.state === 'warn' || f.state === 'bad')
      const lines = [`Blockmetric API ${d.apiVersion}: ${d.status} (server time ${d.time}).`]
      lines.push(notOk.length ? `Feeds delayed or down: ${notOk.map((f) => `${f.label} (${f.state}, last update ${f.lastUpdate ?? 'never'})`).join('; ')}.` : 'All data feeds are up to date.')
      const open = (d.incidents ?? []).filter((i) => !i.resolvedAt)
      if (open.length) lines.push(`Open incidents: ${open.map((i) => `${i.title} (${i.impact}, since ${i.startedAt})`).join('; ')}.`)
      return { text: lines.join('\n'), structured: { status: d.status, apiVersion: d.apiVersion, time: d.time, feeds: d.feeds, incidents: d.incidents } }
    },
  },
  // One named tool per remaining endpoint. /coins is answered by
  // list_coins (GET /markets, the same coins), the deprecated /stats by get_api_status (GET /status).
  ...ENDPOINT_TOOLS,
  // Every read endpoint of the API through one tool, for the measures no
  // other tool covers. Only the paths of the generated OpenAPI table (OPERATION_PARAMS), only their known parameters,
  // path values checked against the spec; the call runs through the same API client (and on the remote server through the
  // same route handler) as every other tool, so key, plan, history and limits apply unchanged.
  // 0.9.0: deprecated and no longer listed in tools/list (hidden); tools/call still answers it for one more version so
  // configurations written against 0.8.1 keep working. Removed in 0.10.0.
  {
    name: 'query_api',
    hidden: true,
    title: 'Any API endpoint (read-only)',
    description:
      'Calls one read-only Blockmetric API endpoint by its path and returns its JSON answer (data and meta). Use it only when no other tool covers the question, for example /dex-markets/{venue} (dYdX and GMX market history), /heatmap/{coin}/open-interest, /heatmap/{coin}/wallets, /markets/{coin}/concentration, /positions/daily, /correlation, /vaults, /hyperliquid/protocol, /flow/{coin}/spot-perp, /long-short/{coin}/history, /candles/spot-pairs or /stats. params holds the path values (coin, venue, address) and the query parameters by their API names (camelCase, e.g. minUsd); every endpoint and parameter is described at https://blockmetric.io/docs/api. Long lists are shortened to fit (truncated says so); fields= keeps only the named row fields.',
    inputSchema: obj(
      {
        path: { type: 'string', enum: QUERY_API_PATHS, description: 'API path template, e.g. /dex-markets/{venue}.' },
        params: { type: 'object', additionalProperties: { type: ['string', 'number', 'boolean'] }, description: 'Path values and query parameters, e.g. { "venue": "dydx", "coin": "BTC", "hours": 24 }.' },
      },
      ['path'],
    ),
    check: (a) => queryApiProblem(a.path, a.params ?? {}),
    async run(a, signal, api = httpApi) {
      const { pathValues, query } = splitQueryApiParams(a.path, a.params ?? {})
      const r = await runEndpoint(a.path, pathValues, query, signal, api, 'params.cursor')
      return { text: r.text, structured: { path: a.path, query, ...r.structured } }
    },
  },
]

/** The tools tools/list shows (and tools.json lists): every tool except the hidden, deprecated ones. */
export const LISTED_TOOLS = TOOLS.filter((t) => !t.hidden)

// ---- Earlier names (0.6.x), one more version -------------------------------------------------------------------------

/**
 * Tool names of 0.6.x that 0.7.0 merged: tools/call still answers them for one version (mapped onto the merged tool and
 * its arguments); tools/list shows only the merged tools. Removed in 0.8.0.
 */
export const TOOL_ALIASES = {
  get_open_interest_by_exchange: {
    tool: 'get_open_interest',
    args: ({ limit, ...a }) => {
      const tf = a.tf ?? '1h'
      return { ...a, tf, hours: (limit ?? (tf === '1d' ? 30 : 24)) * (tf === '1d' ? 24 : 1) }
    },
  },
  get_funding_heatmap: { tool: 'get_funding', args: (a) => ({ ...a, view: 'heatmap' }) },
  get_predicted_funding: { tool: 'get_funding', args: (a) => ({ ...a, view: 'predicted' }) },
  get_predicted_funding_history: { tool: 'get_funding', args: (a) => ({ ...a, view: 'predicted_history' }) },
  get_funding_spreads: { tool: 'get_funding', args: (a) => ({ ...a, view: 'spreads' }) },
}

/** Argument names of 0.6.x per tool, renamed before the arguments are checked (0.7.0: one time vocabulary, `to`). */
export const ARG_ALIASES = { get_liquidation_heatmap: { end: 'to' } }

/** The tool and arguments a tools/call means: merged names and earlier argument names resolved. */
export function resolveCall(name, args) {
  const alias = typeof name === 'string' && Object.hasOwn(TOOL_ALIASES, name) ? TOOL_ALIASES[name] : null
  const tool = TOOLS.find((t) => t.name === (alias ? alias.tool : name))
  if (!tool || !args || typeof args !== 'object' || Array.isArray(args)) return { tool, args }
  let out = args
  const renames = Object.hasOwn(ARG_ALIASES, tool.name) ? ARG_ALIASES[tool.name] : null
  if (renames) {
    out = { ...args }
    for (const [old, now] of Object.entries(renames)) if (Object.hasOwn(out, old) && out[now] === undefined) {
      out[now] = out[old]
      delete out[old]
    }
  }
  return { tool, args: alias ? alias.args(out) : out }
}

// ---- Output schemas (MCP 2025-06-18 outputSchema) ---------------------------------------------------------------------

/**
 * The shape of each tool's structuredContent. Top-level fields with
 * their types; nested objects and rows stay open (the API may add fields, clients ignore unknown ones). No field is
 * required and `error` is listed on every tool: a failed call (isError: true) carries { error } as structuredContent,
 * and a client that validates every structuredContent against the schema must accept it too.
 */
// The top-level field names with their types and nothing below them, to keep tools/list small; the tool descriptions say what the fields hold. Rows and nested objects stay open (the API adds fields).
const S = {
  str: { type: ['string', 'null'] },
  num: { type: ['number', 'null'] },
  bool: { type: 'boolean' },
  obj: { type: ['object', 'null'] },
  rows: { type: 'array', items: { type: 'object' } },
  list: { type: 'array' },
}
const META_OUT = { type: 'object' }
const ERROR_OUT = { type: 'object' }
/** Fields of one tool's structuredContent: a list of names per type. `meta` and `error` (a failed call) on every tool. */
const out = (fields, meta = true) => {
  const properties = {}
  for (const [type, names] of Object.entries(fields)) for (const n of names.split(' ')) properties[n] = S[type]
  return { type: 'object', properties: { ...properties, ...(meta ? { meta: META_OUT } : {}), error: ERROR_OUT }, additionalProperties: true }
}

export const OUTPUT_SCHEMAS = {
  get_liquidation_heatmap: out({ str: 'coin tf from to updatedAt', num: 'hours columns bucketSize mark', obj: 'newest', rows: 'clustersAbove clustersBelow' }),
  get_liquidation_map: out({ str: 'coin updatedAt', num: 'mark bucketSize', obj: 'totals leverage pressure', rows: 'above below' }),
  get_liquidation_pressure: out({ rows: 'rows' }),
  get_liquidations: out({ str: 'view', obj: 'summary', rows: 'latest windows' }),
  get_liquidations_by_price: out({ str: 'coin from to venue', num: 'hours priceNow step', obj: 'totals halfBand', rows: 'venues rows' }),
  get_whales: out({ rows: 'whales' }),
  get_wallet: out({ obj: 'wallet totals history activity', rows: 'positions events' }),
  get_funding: out({ str: 'view venue step from to coin', num: 'days slots', obj: 'byVenue', rows: 'funding predicted spreads coins points', list: 'preparing' }),
  get_long_short: out({ rows: 'longShort' }),
  list_coins: out({ rows: 'coins' }),
  get_open_interest: out({ str: 'view coin venue tf from to', num: 'first last change high low', obj: 'now', rows: 'points' }),
  get_live_prices: out({ rows: 'prices' }),
  get_price_spreads: out({ str: 'coin from to', rows: 'spreads stablecoins points', obj: 'a b stats', num: 'total' }),
  get_events: out({ rows: 'events' }),
  get_candles: out({ str: 'coin tf', obj: 'oracle spot', rows: 'candles' }),
  get_screener: out({ rows: 'rows' }),
  get_orderbook: out({ str: 'view coin updatedAt from to', num: 'mid stepMinutes', list: 'venues bands', rows: 'depth walls bbo points' }),
  get_order_flow: out({ str: 'coin from to', num: 'stepMinutes', obj: 'totals whales profile', rows: 'byVenue bySize' }),
  get_large_trades: out({ rows: 'prints' }),
  get_trades: out({ str: 'tf', rows: 'trades candles' }),
  get_movements: out({ rows: 'movements' }),
  get_traders: out({ str: 'address', num: 'total', bool: 'full', rows: 'traders days' }),
  get_smart_money: out({ num: 'wallets candidates', rows: 'events positioning' }),
  get_security_incidents: out({ rows: 'incidents' }),
  get_listed_wallets: out({ obj: 'wallet', rows: 'wallets' }),
  get_daily_report: out({ obj: 'report', rows: 'reports' }),
  get_exchange_flows: out({ str: 'since coverageFrom updatedAt', num: 'windowHours', rows: 'byExchange rows' }),
  get_my_limits: out({ str: 'plan', bool: 'keyless', obj: 'key limits usage access' }, false),
  get_api_status: out({ str: 'status apiVersion time', rows: 'feeds incidents' }, false),
  get_stress_test: out({ str: 'coin markAt state', num: 'mark', bool: 'depthIncluded', obj: 'tracked mapped custom excluded', rows: 'bands hitRates' }),
  get_cluster_hit_rates: out({ obj: 'current rules', rows: 'coins' }),
  get_whale_feed: out({ rows: 'events' }),
  get_sentiment: out({ str: 'name firstDay', obj: 'current', rows: 'history' }),
  get_basis: out({ str: 'coin tf from to', num: 'hours', rows: 'now series' }),
  get_whale_stops: out({ str: 'coin view', num: 'mark bucketSize', bool: 'limited', obj: 'totals coverage open', rows: 'below above table snapshots orders' }),
  get_top_positions: out({ rows: 'positions' }),
  get_cohorts: out({ str: 'coin snapshotAt since', rows: 'rows changes netFlow1h' }),
  get_fresh_wallets: out({ str: 'from to', num: 'hours withinHours deposits freshDeposits depositFloorUsd', rows: 'events' }),
  get_insurance_fund: out({ str: 'venue at', num: 'totalUsd', obj: 'history', rows: 'assets pools' }),
  get_adl: out({ rows: 'fills markets' }),
  query_api: (() => {
    const o = out({ str: 'path', obj: 'query', bool: 'truncated' })
    // data: the endpoint's own data (an object or a list).
    o.properties.data = {}
    return o
  })(),
  get_whales_vs_crowd: out({ str: 'coin summary', num: 'hours stepMinutes oppositeShare gapMin gapMax', obj: 'now', rows: 'points' }),
  // The endpoint tools (0.9.0): data = the endpoint's own data (an object or a list), truncated when lists were cut.
  ...Object.fromEntries(
    ENDPOINT_TOOLS.map((t) => {
      const o = out({ bool: 'truncated' })
      o.properties.data = {}
      return [t.name, o]
    }),
  ),
}

const toolList = () => LISTED_TOOLS.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema, ...(OUTPUT_SCHEMAS[t.name] ? { outputSchema: OUTPUT_SCHEMAS[t.name] } : {}), annotations: READ_ONLY }))

// ---- Argument validation (the subset of JSON Schema the tools use) ----------------------------------------------------

export function validateArgs(schema, args) {
  if (args === undefined || args === null) args = {}
  if (typeof args !== 'object' || Array.isArray(args)) return 'arguments must be an object'
  for (const r of schema.required ?? []) if (args[r] === undefined) return `missing required argument "${r}"`
  for (const [k, v] of Object.entries(args)) {
    // Own keys only: inherited names such as constructor or __proto__ are unknown arguments.
    const s = Object.hasOwn(schema.properties ?? {}, k) ? schema.properties[k] : undefined
    if (!s) return `unknown argument "${k}"${Object.keys(schema.properties ?? {}).length ? ` (known: ${Object.keys(schema.properties).join(', ')})` : ' (this tool takes no arguments)'}`
    const err = checkValue(s, v, k)
    if (err) return err
  }
  return null
}

function checkValue(s, v, name) {
  switch (s.type) {
    case 'string':
      if (typeof v !== 'string') return `"${name}" must be a string`
      if (s.pattern && !new RegExp(s.pattern).test(v)) return `"${name}" has an invalid format${s.description ? ` (${s.description})` : ''}`
      if (s.enum && !s.enum.includes(v)) return `"${name}" must be one of: ${s.enum.join(', ')}`
      return null
    case 'integer':
      if (typeof v !== 'number' || !Number.isInteger(v)) return `"${name}" must be an integer`
      if (s.minimum !== undefined && v < s.minimum) return `"${name}" must be >= ${s.minimum}`
      if (s.maximum !== undefined && v > s.maximum) return `"${name}" must be <= ${s.maximum}`
      return null
    case 'number':
      if (typeof v !== 'number' || !Number.isFinite(v)) return `"${name}" must be a number`
      if (s.minimum !== undefined && v < s.minimum) return `"${name}" must be >= ${s.minimum}`
      if (s.maximum !== undefined && v > s.maximum) return `"${name}" must be <= ${s.maximum}`
      return null
    case 'boolean':
      return typeof v === 'boolean' ? null : `"${name}" must be a boolean`
    case 'array':
      if (!Array.isArray(v)) return `"${name}" must be an array`
      if (s.uniqueItems && new Set(v).size !== v.length) return `"${name}" must not repeat items`
      for (const x of v) {
        const e = checkValue(s.items, x, `${name}[]`)
        if (e) return e
      }
      return null
    default:
      return null
  }
}

// ---- JSON-RPC ---------------------------------------------------------------------------------------------------------

export class RpcError extends Error {
  constructor(code, message, data) {
    super(message)
    this.code = code
    this.data = data
  }
}

/**
 * One server instance per stdio process. `send` writes one JSON-RPC message. `options.api` replaces the HTTP client of
 * the tools (same signature as httpApi): the remote endpoint runs the API in-process with it.
 */
export function createServer(send, log = (m) => process.stderr.write(`[${SERVER_NAME}] ${m}\n`), options = {}) {
  let legacyVersion = null
  const inflight = new Map()

  const serverInfo = { name: SERVER_NAME, title: 'Blockmetric', version: SERVER_VERSION }

  async function callTool(params, signal) {
    const name = params?.name
    // Earlier tool and argument names (0.6.x) resolve to the merged tool (TOOL_ALIASES, ARG_ALIASES).
    const { tool, args } = resolveCall(name, params?.arguments)
    if (!tool) throw new RpcError(-32602, `Unknown tool: ${name}. Available: ${LISTED_TOOLS.map((t) => t.name).join(', ')}`)
    // Input errors are tool results (isError), not protocol errors, so the model sees them and can fix the call.
    const bad = validateArgs(tool.inputSchema, args) ?? tool.check?.(args ?? {}) ?? null
    if (bad) return { content: [{ type: 'text', text: `Invalid arguments for ${name}: ${bad}.` }], structuredContent: { error: { code: 'invalid_arguments', message: bad } }, isError: true }
    try {
      const r = await tool.run(args ?? {}, signal, options.api)
      return { content: [{ type: 'text', text: r.text }], structuredContent: r.structured, isError: false }
    } catch (e) {
      if (signal?.aborted) throw e
      if (e instanceof ToolError) {
        const d = e.details
        const text = [`Blockmetric API error${d.status ? ` ${d.status}` : ''}${d.code ? ` ${d.code}` : ''}: ${e.message}`, d.doc_url ? `Docs: ${d.doc_url}` : null, d.request_id ? `Request id: ${d.request_id}` : null].filter(Boolean).join('\n')
        return { content: [{ type: 'text', text }], structuredContent: { error: { code: d.code ?? null, message: e.message, status: d.status ?? null, param: d.param ?? null, doc_url: d.doc_url ?? null, request_id: d.request_id ?? null } }, isError: true }
      }
      log(`tool ${name} failed: ${e?.stack ?? e}`)
      // The detail stays in the log (above); the client gets no internal error text.
      return { content: [{ type: 'text', text: `Tool ${name} failed (internal error). Try again, or report it with the time of the call.` }], isError: true }
    }
  }

  async function dispatch(msg, modern, signal) {
    const { method, params } = msg
    switch (method) {
      case 'initialize': {
        const requested = params?.protocolVersion
        const version = LEGACY_VERSIONS.includes(requested) ? requested : LEGACY_VERSIONS[0]
        legacyVersion = version
        return { protocolVersion: version, capabilities: { tools: { listChanged: false } }, serverInfo, instructions: INSTRUCTIONS }
      }
      case 'server/discover':
        return { supportedVersions: SUPPORTED_VERSIONS, capabilities: { tools: {} }, _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo }, instructions: INSTRUCTIONS, ttlMs: 3_600_000, cacheScope: 'public' }
      case 'ping':
        // Removed by 2026-07-28 (changelog "Remove ping", SEP-2575): only the handshake revisions know it.
        if (modern) throw new RpcError(-32601, `Method not found: ${method}`)
        return {}
      case 'tools/list':
        return modern ? { tools: toolList(), ttlMs: 3_600_000, cacheScope: 'public' } : { tools: toolList() }
      case 'tools/call':
        return callTool(params, signal)
      default:
        throw new RpcError(-32601, `Method not found: ${method}`)
    }
  }

  async function handle(msg) {
    if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return send({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } })
    const isRequest = 'id' in msg && msg.id !== null && (typeof msg.id === 'string' || typeof msg.id === 'number')
    if (msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') {
      // A response sent to us (we never send requests) is ignored; anything else is invalid.
      if (msg.jsonrpc === '2.0' && ('result' in msg || 'error' in msg)) return
      return send({ jsonrpc: '2.0', id: isRequest ? msg.id : null, error: { code: -32600, message: 'Invalid Request' } })
    }
    if (!isRequest) {
      if (msg.method === 'notifications/cancelled') inflight.get(msg.params?.requestId)?.abort(new Error('cancelled'))
      return // notifications/initialized and unknown notifications need no answer
    }
    const meta = msg.params?._meta
    const version = meta && typeof meta === 'object' ? meta[META_VERSION] : undefined
    const modern = version !== undefined && msg.method !== 'initialize'
    if (modern && !MODERN_VERSIONS.includes(version)) {
      return send({ jsonrpc: '2.0', id: msg.id, error: { code: -32022, message: 'Unsupported protocol version', data: { supported: SUPPORTED_VERSIONS, requested: typeof version === 'string' ? version.slice(0, 40) : null } } })
    }
    const ctrl = new AbortController()
    inflight.set(msg.id, ctrl)
    try {
      const result = await dispatch(msg, modern, ctrl.signal)
      if (ctrl.signal.aborted) return
      // 2026-07-28 (basic/index "_meta"): resultType on every result, the server's identity in every result's _meta.
      send({ jsonrpc: '2.0', id: msg.id, result: modern ? { resultType: 'complete', ...result, _meta: { ...(result?._meta ?? {}), [META_SERVER_INFO]: serverInfo } } : result })
    } catch (e) {
      if (ctrl.signal.aborted) return // cancelled: no further messages for this request
      if (e instanceof RpcError) send({ jsonrpc: '2.0', id: msg.id, error: { code: e.code, message: e.message, ...(e.data !== undefined ? { data: e.data } : {}) } })
      else {
        log(`internal error: ${e?.stack ?? e}`)
        send({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: 'Internal error' } })
      }
    } finally {
      inflight.delete(msg.id)
    }
  }

  function line(text) {
    const t = text.trim()
    if (!t) return Promise.resolve()
    let msg
    try {
      msg = JSON.parse(t)
    } catch {
      send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })
      return Promise.resolve()
    }
    return handle(msg)
  }

  return { line, handle, get legacyVersion() { return legacyVersion } }
}

// ---- stdio ------------------------------------------------------------------------------------------------------------

function main() {
  const send = (m) => process.stdout.write(`${JSON.stringify(m)}\n`)
  const server = createServer(send)
  const pending = new Set()
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity, terminal: false })
  rl.on('line', (l) => {
    const p = server.line(l).catch((e) => process.stderr.write(`[${SERVER_NAME}] ${e?.stack ?? e}\n`))
    pending.add(p)
    p.finally(() => pending.delete(p))
  })
  rl.on('close', async () => {
    // stdin closed: the client is shutting us down. Give in-flight calls a moment, then exit.
    await Promise.race([Promise.allSettled([...pending]), new Promise((r) => setTimeout(r, 2000))])
    process.exit(0)
  })
  const { apiKey, baseUrl } = config()
  process.stderr.write(`[${SERVER_NAME}] ${SERVER_VERSION} ready (protocol ${SUPPORTED_VERSIONS.join(', ')}); ${TOOLS.length} tools; base URL ${baseUrl ?? 'NOT SET (BLOCKMETRIC_BASE_URL)'}; key ${apiKey ? `set (…${apiKey.slice(-4)})` : `NOT SET (BLOCKMETRIC_API_KEY), keyless access: free tier, ${PUBLIC_HISTORY_LABEL} history, per-IP limits`}\n`)
}

/** Run only when executed (node server.mjs, the npm bin symlink or shim), not when imported by tests. */
function isMain() {
  if (!process.argv[1]) return false
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
}

if (isMain()) main()
