/**
 * blockmetric: command line client for the Blockmetric API (Node 18+). Human-readable tables by default, --json for piping.
 * The key comes from BLOCKMETRIC_API_KEY or `blockmetric login` (stored in ~/.config/blockmetric/config.json, mode 0600; the key
 * is never printed).
 */
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Blockmetric, SDK_VERSION } from './client.js'
import { PUBLIC_LIMITS } from './config.gen.js'
import { BlockmetricError } from './errors.js'
import { heatmapClusters } from './helpers.js'
import { OPERATIONS, type EventEnvelope, type Me, type OperationName, type RadarEvent, type RadarEventKind } from './types.gen.js'
import { sign } from './webhooks.js'

// ---- Args -------------------------------------------------------------------------------------------------------------

interface Args {
  _: string[]
  flags: Record<string, string | true>
}

const BOOLEAN = new Set(['json', 'help', 'labelled', 'key-stdin', 'version', 'no-reconnect', 'follow'])

/** Whether the API version this SDK was generated from knows a query parameter (newer servers may know more). */
export const supports = (name: OperationName, param: string): boolean => (OPERATIONS[name].query as readonly string[]).includes(param)

export function parseArgs(argv: string[]): Args {
  const out: Args = { _: [], flags: {} }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === '--') {
      out._.push(...argv.slice(i + 1))
      break
    }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=')
      const name = (eq > 0 ? a.slice(2, eq) : a.slice(2)).toLowerCase()
      if (eq > 0) out.flags[name] = a.slice(eq + 1)
      else if (BOOLEAN.has(name) || i + 1 >= argv.length || argv[i + 1]!.startsWith('--')) out.flags[name] = true
      else out.flags[name] = argv[++i]!
    } else if (a === '-h') out.flags.help = true
    else out._.push(a)
  }
  return out
}

const flag = (a: Args, name: string): string | undefined => (typeof a.flags[name] === 'string' ? (a.flags[name] as string) : undefined)
const intFlag = (a: Args, name: string): number | undefined => {
  const v = flag(a, name)
  if (v === undefined) return undefined
  if (!/^\d+$/.test(v)) throw new CliError(`--${name} must be a whole number.`)
  return Number(v)
}

class CliError extends Error {}

// ---- Config -----------------------------------------------------------------------------------------------------------

interface Config {
  apiKey?: string
  baseUrl?: string
}

export function configFile(env: NodeJS.ProcessEnv = process.env): string {
  const dir = env.BLOCKMETRIC_CONFIG_DIR || path.join(env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'blockmetric')
  return path.join(dir, 'config.json')
}

function readConfig(): Config {
  try {
    return JSON.parse(fs.readFileSync(configFile(), 'utf8')) as Config
  } catch {
    return {}
  }
}

function writeConfig(c: Config): string {
  const file = configFile()
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  fs.writeFileSync(file, `${JSON.stringify(c, null, 2)}\n`, { mode: 0o600 })
  try {
    fs.chmodSync(file, 0o600)
  } catch {
    /* Windows: ACLs of the user profile apply */
  }
  return file
}

/** Keys: prefix + 44 random + 6 checksum characters (base58, CRC32 checksum). */
const KEY_RE = /^bm_live_[1-9A-HJ-NP-Za-km-z]{50}$/
const keyPrefix = (k: string) => `${k.slice(0, 12)}…`

function client(a: Args): Blockmetric {
  const cfg = readConfig()
  const baseUrl = flag(a, 'base-url') || process.env.BLOCKMETRIC_BASE_URL || cfg.baseUrl
  return new Blockmetric({ apiKey: process.env.BLOCKMETRIC_API_KEY || cfg.apiKey, ...(baseUrl ? { baseUrl } : {}) })
}

// ---- Output -----------------------------------------------------------------------------------------------------------

const out = (s = ''): void => void process.stdout.write(`${s}\n`)
const err = (s: string): void => void process.stderr.write(`${s}\n`)
const json = (v: unknown) => out(JSON.stringify(v, null, 2))

/** Every digit of a stored number with thousands separators, 15 significant digits, never an exponent ("67,123.45"). */
export function exactNum(n: number, minFraction = 0): string {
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
  const frac = f && minFraction && f.length < minFraction ? f.padEnd(minFraction, '0') : f
  return `${a !== 0 && n < 0 ? '-' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac ? `.${frac}` : ''}`
}

/**
 * USD of a sum, difference or average to the cent with thousands separators ("$1,234,567.89"); under $1 every digit.
 * The MCP server follows the same rule.
 */
export function usd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–'
  const a = Math.abs(n)
  if (a < 1) return `${n < 0 ? '-' : ''}$${exactNum(a, 2)}`
  const clean = Number(a.toPrecision(12))
  const cents = Number(`${Math.round(Number(`${clean}e2`))}e-2`)
  return `${n < 0 ? '-' : ''}$${exactNum(cents, 2)}`
}
const pct = (f: number | null | undefined, digits = 2) => (f === null || f === undefined || !Number.isFinite(f) ? '–' : `${(f * 100).toFixed(digits)}%`)
const price = (p: number | null | undefined) => (p === null || p === undefined || !Number.isFinite(p) ? '–' : exactNum(p))
const short = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`
const hhmm = (iso: string) => iso.slice(11, 19)

/** Plain text table: right-aligns numeric-looking columns. */
export function table(rows: (string | number)[][], header: string[]): string {
  const cells = [header, ...rows.map((r) => r.map(String))]
  const widths = header.map((_, i) => Math.max(...cells.map((r) => (r[i] ?? '').length)))
  const numeric = header.map((_, i) => rows.length > 0 && rows.every((r) => /^-?\$?[\d.,]+[kMB%x]?$|^–$/.test(String(r[i] ?? ''))))
  const line = (r: string[]) => r.map((c, i) => (numeric[i] ? c.padStart(widths[i]!) : c.padEnd(widths[i]!))).join('  ').trimEnd()
  return [line(cells[0]!), line(widths.map((w) => '─'.repeat(w))), ...cells.slice(1).map(line)].join('\n')
}

// ---- Commands ---------------------------------------------------------------------------------------------------------

async function readSecret(prompt: string): Promise<string> {
  const stdin = process.stdin
  if (!stdin.isTTY) {
    const chunks: Buffer[] = []
    for await (const c of stdin) chunks.push(c as Buffer)
    return Buffer.concat(chunks).toString('utf8').trim()
  }
  process.stderr.write(prompt)
  return new Promise((resolve, reject) => {
    let value = ''
    stdin.setRawMode(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    const onData = (ch: string) => {
      for (const c of ch) {
        if (c === '\r' || c === '\n') {
          done()
          return resolve(value.trim())
        }
        if (c === '\u0003') {
          done()
          return reject(new CliError('Cancelled.'))
        }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1)
        else value += c
      }
    }
    const done = () => {
      stdin.removeListener('data', onData)
      stdin.setRawMode(false)
      stdin.pause()
      process.stderr.write('\n')
    }
    stdin.on('data', onData)
  })
}

async function login(a: Args) {
  const key = await readSecret('Paste your API key (input hidden): ')
  if (!KEY_RE.test(key)) throw new CliError('That does not look like a Blockmetric key (bm_live_ + 50 characters). Create one on /account/api.')
  const cfg = readConfig()
  const baseUrl = flag(a, 'base-url') ?? cfg.baseUrl
  const c = new Blockmetric({ apiKey: key, ...(baseUrl ? { baseUrl } : {}) })
  // GET /me is not counted against the limits: checking the key costs nothing.
  const me = (await c.me()).data
  const file = writeConfig({ ...cfg, apiKey: key, ...(baseUrl ? { baseUrl } : {}) })
  out(`Logged in with ${me.key?.masked ?? keyPrefix(key)} (plan ${me.plan}, ${me.limits.perMinute} requests/min, ${me.limits.perDay.toLocaleString('en-US')}/day), saved to ${file}`)
}

function logout() {
  const cfg = readConfig()
  delete cfg.apiKey
  out(`Key removed from ${writeConfig(cfg)}`)
}

/** The whoami lines for GET /me (exported for tests). */
export function whoamiText(me: Me, o: { keySource: string; baseUrl: string; apiVersion: string | null }): string {
  const days = (n: number) => (n === 1 ? '24 h' : n % 365 === 0 ? `${n / 365} year${n === 365 ? '' : 's'}` : `${n} days`)
  const m = me.usage.minute
  const d = me.usage.day
  const lines = [
    `key        ${me.key?.masked ?? 'none (public access)'} (${o.keySource})${me.key?.expiresAt ? ` · expires ${me.key.expiresAt}` : ''}`,
    `base URL   ${o.baseUrl}${o.apiVersion ? ` (API ${o.apiVersion})` : ''}`,
    `plan       ${me.plan} · ${me.limits.perMinute}/min (${m ? `${m.remaining} left` : '?'}) · ${me.limits.perDay.toLocaleString('en-US')}/day (${d ? `${d.remaining.toLocaleString('en-US')} left, resets ${d.resetsAt}` : '?'})`,
    `data       ${days(me.access.historyDays)} of history · heatmap ${me.access.heatmapTimeframes.join(' ')} · ${me.access.commercial ? 'commercial use' : 'non-commercial'}`,
  ]
  if (me.overage.available) lines.push(`overage    ${me.overage.enabled ? `on, cap $${me.overage.capUsd ?? '–'} · ${me.overage.monthCalls.toLocaleString('en-US')} calls this month ($${me.overage.monthCostUsd})` : 'off'}`)
  if (me.limits.webhookEndpoints || me.limits.streams) lines.push(`realtime   ${me.limits.webhookEndpoints} webhook endpoints · ${me.limits.streams} streams`)
  if (me.restrictedVenues.length) lines.push(`licence    raw rows of ${me.restrictedVenues.join(', ')} are not served by the API (aggregates are)`)
  return lines.join('\n')
}

async function whoami(a: Args) {
  const c = client(a)
  const res = await c.me()
  const keySource = process.env.BLOCKMETRIC_API_KEY ? 'BLOCKMETRIC_API_KEY' : c.keyless ? 'no key set: blockmetric login' : configFile()
  if (a.flags.json) return json({ ...res.data, baseUrl: c.baseUrl, keySource, apiVersion: res.lastResponse.apiVersion })
  out(whoamiText(res.data, { keySource, baseUrl: c.baseUrl, apiVersion: res.lastResponse.apiVersion }))
}

async function markets(a: Args) {
  const res = await client(a).markets({ venue: (flag(a, 'venue') as 'hyperliquid') ?? undefined })
  if (a.flags.json) return json(res)
  const limit = intFlag(a, 'limit') ?? 25
  out(table(res.data.slice(0, limit).map((m) => [m.coin, price(m.mark), pct(m.fundingApr), usd(m.openInterestUsd), usd(m.volume24hUsd), m.maxLeverage ? `${m.maxLeverage}x` : '–']), ['coin', 'mark', 'funding APR', 'open interest', '24h volume', 'max lev']))
  out(`\n${res.meta.source} · updated ${res.meta.updatedAt ?? '–'} · ${res.data.length} markets`)
}

async function funding(a: Args) {
  const res = await client(a).funding({ coin: flag(a, 'coin'), limit: intFlag(a, 'limit') ?? 25 })
  if (a.flags.json) return json(res)
  // Columns: the venues present in the answer (switched-off or restricted venues are simply missing).
  const venues = (['hyperliquid', 'binance', 'bybit'] as const).filter((v) => res.data.some((r) => r.byVenue[v]))
  out(table(res.data.map((r) => [r.coin, ...venues.map((v) => pct(r.byVenue[v]?.fundingApr)), pct(r.aprSpread)]), ['coin', ...venues, 'spread']))
}

/** Heatmap column interval for a window: the finest one whose column cap covers it (15m ≤ 7 days, 1h ≤ 30 days, …). */
export function heatmapTfFor(hours: number): '15m' | '1h' | '4h' | '12h' {
  return hours <= 168 ? '15m' : hours <= 720 ? '1h' : hours <= 2160 ? '4h' : '12h'
}

async function heatmap(a: Args) {
  const coin = a._[1]
  if (!coin) throw new CliError('Usage: blockmetric heatmap <coin> [--tf 15m] [--hours 24] [--to ISO]')
  const hours = intFlag(a, 'hours') ?? 24
  const tf = (flag(a, 'tf') ?? heatmapTfFor(hours)) as '15m'
  // The long / short grids only (cells: 'sides', API 1.57.0): every value the clusters need, about half the payload.
  // --end is the earlier name of --to and still works.
  const res = await client(a).heatmap(coin, { tf, hours, to: flag(a, 'to') ?? flag(a, 'end'), cells: 'sides' })
  if (a.flags.json) return json(res)
  const h = res.data
  const c = heatmapClusters(h, { top: intFlag(a, 'limit') ?? 12 })
  if (!c) return out(`No heatmap snapshots for ${h.coin} yet.`)
  const top = [...c.above, ...c.below].sort((x, y) => y.price - x.price)
  const max = Math.max(1, ...top.map((x) => x.usd))
  out(`${h.coin} liquidation heatmap · ${tf} columns from ${h.times[0]} to ${c.time} · mark ${price(c.mark)} · bucket ${price(h.bucketSize)}\n`)
  out(table(top.map((x) => [price(x.price), x.side === 'short' ? 'shorts' : 'longs', usd(x.usd), pct(x.distance, 1), '█'.repeat(Math.max(1, Math.round((24 * x.usd) / max)))]), ['price', 'side', 'liquidatable', 'vs mark', '']))
  out(`\nLargest clusters above and below the mark in the newest column. Data: tracked Hyperliquid positions, ${h.updatedAt ?? '–'}.`)
}

async function candles(a: Args) {
  const coin = a._[1]
  if (!coin) throw new CliError('Usage: blockmetric candles <coin> [--tf 1h] [--limit 24] [--price oracle] [--market spot]')
  const res = await client(a).candles(coin, { tf: (flag(a, 'tf') as '1h') ?? '1h', limit: intFlag(a, 'limit') ?? 24, from: flag(a, 'from'), to: flag(a, 'to'), price: flag(a, 'price') as 'oracle' | undefined, market: flag(a, 'market') as 'perp' | 'spot' | undefined })
  if (a.flags.json) return json(res)
  out(table(res.data.candles.map((k) => [k.t.slice(0, 16).replace('T', ' '), price(k.open), price(k.high), price(k.low), price(k.close), usd(k.volumeUsd), k.complete ? '' : 'partial']), ['time (UTC)', 'open', 'high', 'low', 'close', 'volume', '']))
}

async function screener(a: Args) {
  const res = await client(a).screener({ sort: (flag(a, 'sort') as 'oi') ?? 'oi', dir: flag(a, 'dir') as 'desc' | undefined, coin: flag(a, 'coin'), limit: intFlag(a, 'limit') ?? 20 })
  if (a.flags.json) return json(res)
  out(table(res.data.map((r) => [r.coin, price(r.mark), pct(r.change24h, 1), usd(r.oiUsd), pct(r.fundingApr, 1), r.lsHl === null ? '–' : r.lsHl.toFixed(2), usd(r.liq24hUsd), r.rsi1h === null ? '–' : r.rsi1h.toFixed(0)]), ['coin', 'mark', '24h', 'open interest', 'funding APR', 'L/S', 'liq 24h', 'RSI 1h']))
}

async function liqmap(a: Args) {
  const coin = a._[1]
  if (!coin) throw new CliError('Usage: blockmetric liqmap <coin>')
  const res = await client(a).liqmap(coin)
  if (a.flags.json) return json(res)
  const m = res.data
  const top = [...m.buckets].sort((x, y) => y.longUsd + y.shortUsd - (x.longUsd + x.shortUsd)).slice(0, intFlag(a, 'limit') ?? 12).sort((x, y) => y.px - x.px)
  out(`${m.coin} · mark ${price(m.mark)} · longs ${usd(m.totals.longUsd)} · shorts ${usd(m.totals.shortUsd)} · ${m.totals.positions} positions\n`)
  out(table(top.map((b) => [price(b.px), usd(b.longUsd), usd(b.shortUsd), b.positions, m.mark ? pct((b.px - m.mark) / m.mark, 1) : '–']), ['price', 'longs', 'shorts', 'positions', 'vs mark']))
}

/** origin values of GET /liquidations for rows that were not received live: `--follow` passes over them. */
export const STORED_LATER_ORIGINS: ReadonlySet<string> = new Set(['backfill', 'history'])

async function liquidations(a: Args, signal: AbortSignal) {
  const c = client(a)
  const hours = intFlag(a, 'hours') ?? 24
  const coin = flag(a, 'coin')
  if (a.flags.follow === true) {
    // New liquidations as they arrive (polling, works with every key), optionally only the large ones.
    const minUsd = intFlag(a, 'min-usd') ?? 0
    const params = { coin, venue: flag(a, 'venue') as 'hyperliquid' | undefined, limit: 200, ...(minUsd && supports('liquidations', 'minUsd') ? { minUsd } : {}) }
    err(`following liquidations${coin ? ` of ${coin}` : ''}${minUsd ? ` ≥ ${usd(minUsd)}` : ''} (Ctrl+C to stop)`)
    for await (const l of c.follow('liquidations', params, { signal, intervalMs: (intFlag(a, 'interval') ?? 15) * 1000, onError: (e) => err(`poll failed: ${e.message}`) })) {
      // A row stored later (origin backfill: a gap repair; history: a venue's own history or an import)
      // is not a new liquidation; the stream never sends one. Rows of an API without the field are followed as before.
      if (STORED_LATER_ORIGINS.has((l as { origin?: string | null }).origin ?? '')) continue
      if (minUsd && (l.usd ?? 0) < minUsd) continue
      if (a.flags.json) out(JSON.stringify(l))
      else out(`${hhmm(l.ts)}  ${l.venue.padEnd(11)} ${l.coin.padEnd(8)} ${(l.side ?? '–').padEnd(5)} ${usd(l.usd).padStart(8)} at ${price(l.price)}`)
    }
    return
  }
  const [sum, feed] = await Promise.all([c.liquidationSummary({ hours, coin }), c.liquidations({ sinceMinutes: hours * 60, coin, venue: flag(a, 'venue') as 'binance' | undefined, limit: intFlag(a, 'limit') ?? 15 })])
  if (a.flags.json) return json({ summary: sum, latest: feed })
  const s = sum.data
  out(`Liquidations, last ${s.hours} h${coin ? ` · ${coin}` : ''}: ${usd(s.totalUsd)} (longs ${usd(s.longUsd)} · shorts ${usd(s.shortUsd)}) · ${s.count} orders${s.coveredSince ? ` · all venues covered since ${s.coveredSince}` : ''}\n`)
  out(table(s.byVenue.map((v) => [v.venue, usd(v.longUsd), usd(v.shortUsd), v.count]), ['venue', 'longs', 'shorts', 'count']))
  out('')
  out(table(s.byCoin.slice(0, 10).map((v) => [v.coin, usd(v.longUsd), usd(v.shortUsd), v.count]), ['coin', 'longs', 'shorts', 'count']))
  if (s.largest) out(`\nLargest: ${usd(s.largest.usd)} ${s.largest.side ?? ''} ${s.largest.coin} on ${s.largest.venue} at ${price(s.largest.price)} (${s.largest.ts})`)
  if (feed.data.length) {
    out('\nLatest:')
    out(table(feed.data.map((l) => [hhmm(l.ts), l.venue, l.coin, l.side ?? '–', price(l.price), usd(l.usd)]), ['time', 'venue', 'coin', 'side', 'price', 'usd']))
  }
}

async function whales(a: Args) {
  const res = await client(a).whales({ sort: (flag(a, 'sort') as 'size') ?? 'size', coin: flag(a, 'coin'), labelled: a.flags.labelled === true ? true : undefined, limit: intFlag(a, 'limit') ?? 20 })
  if (a.flags.json) return json(res)
  out(
    table(
      res.data.map((w) => [w.label ? w.label.slice(0, 28) : short(w.address), usd(w.positionsUsd), w.top ? `${w.top.side} ${w.top.coin} ${usd(w.top.usd)}` : '–', pct(w.top?.liqDistance, 1), usd(w.pnlAllTime), w.liquidations ?? '-']),
      ['wallet', 'open', 'largest position', 'to liq', 'pnl all-time', 'liqs'],
    ),
  )
}

async function wallet(a: Args) {
  const addr = a._[1]
  if (!addr) throw new CliError('Usage: blockmetric wallet <0x address | dydx1… | account index> [--venue lighter|lighter_rh|dydx|gmx]')
  const venue = flag(a, 'venue') as 'hyperliquid' | 'lighter' | 'lighter_rh' | 'dydx' | 'gmx' | undefined
  const res = await client(a).wallet(addr, { limit: intFlag(a, 'limit') ?? 10, ...(venue ? { venue } : {}) })
  if (a.flags.json) return json(res)
  const d = res.data
  // API 1.62.0: a wallet on Lighter, Lighter RH, dYdX or GMX (no totals); API 1.91.0: its moves between two reads.
  if (!('totals' in d)) {
    out(`${d.venue} wallet ${d.wallet.address} · open ${usd(d.wallet.positionsUsd)} in ${d.wallet.positionCount} positions · ${d.wallet.url}\n`)
    out(table(d.positions.map((p) => [p.coin, p.side, usd(p.positionUsd), p.leverage ? `${p.leverage}x` : '–', price(p.entryPx), price(p.liqPx), pct(p.liqDistance, 1), p.address]), ['coin', 'side', 'size', 'lev', 'entry', 'liq', 'to liq', 'account']))
    if (d.events.length) {
      out('\nRecent changes:')
      out(table(d.events.map((e) => [e.ts.slice(0, 19).replace('T', ' '), e.kind, e.coin, e.side, usd(e.usdDelta), e.account]), ['time', 'kind', 'coin', 'side', 'usd', 'account']))
    }
    return
  }
  out(`${d.wallet.address}${d.wallet.label ? ` (${d.wallet.label})` : ''}\naccount ${usd(d.wallet.accountValue)} · open ${usd(d.totals.positionUsd)} (long ${usd(d.totals.longUsd)} / short ${usd(d.totals.shortUsd)}) · uPnL ${usd(d.totals.unrealizedPnl)}\n`)
  out(table(d.positions.map((p) => [p.coin, p.side, usd(p.positionUsd), p.leverage ? `${p.leverage}x` : '–', price(p.entryPx), price(p.liqPx), pct(p.liqDistance, 1), usd(p.unrealizedPnl)]), ['coin', 'side', 'size', 'lev', 'entry', 'liq', 'to liq', 'uPnL']))
  if (d.events.length) {
    out('\nRecent changes:')
    out(table(d.events.map((e) => [e.ts.slice(0, 19).replace('T', ' '), e.kind, e.coin, e.side ?? '–', usd(e.usdDelta)]), ['time', 'kind', 'coin', 'side', 'usd']))
  }
}

async function positions(a: Args) {
  const res = await client(a).topPositions({ coin: flag(a, 'coin'), side: flag(a, 'side') as 'long' | undefined, limit: intFlag(a, 'limit') ?? 20 })
  if (a.flags.json) return json(res)
  out(table(res.data.map((p) => [p.label ? p.label.slice(0, 24) : short(p.address), p.coin, p.side, usd(p.positionUsd), p.leverage ? `${p.leverage}x` : '–', price(p.liqPx), pct(p.liqDistance, 1)]), ['wallet', 'coin', 'side', 'size', 'lev', 'liq', 'to liq']))
}

async function longShort(a: Args) {
  const res = await client(a).longShort({ coin: flag(a, 'coin'), limit: intFlag(a, 'limit') ?? 20 })
  if (a.flags.json) return json(res)
  const r = (x: number | null | undefined) => (x === null || x === undefined ? '–' : x.toFixed(2))
  // Exchange columns only when the answer carries them (switched-off or restricted venues are null / missing).
  const cols: { head: string; get: (x: (typeof res.data)[number]) => number | null | undefined }[] = [{ head: 'hl (usd)', get: (x) => x.hl?.ratio }]
  if (res.data.some((x) => x.binance)) cols.push({ head: 'binance', get: (x) => x.binance?.accountRatio }, { head: 'bin top pos', get: (x) => x.binance?.topPositionRatio })
  if (res.data.some((x) => x.bybit)) cols.push({ head: 'bybit', get: (x) => x.bybit?.accountRatio })
  // Gate and HTX (API 1.59.0, while the venue is switched on); HTX publishes the top traders' ratios only.
  type Row = (typeof res.data)[number] & { gate?: { accountRatio: number | null } | null; htx?: { topPositionRatio: number | null } | null }
  if (res.data.some((x) => (x as Row).gate)) cols.push({ head: 'gate', get: (x) => (x as Row).gate?.accountRatio })
  if (res.data.some((x) => (x as Row).htx)) cols.push({ head: 'htx top pos', get: (x) => (x as Row).htx?.topPositionRatio })
  out(table(res.data.map((x) => [x.coin, ...cols.map((col) => r(col.get(x)))]), ['coin', ...cols.map((col) => col.head)]))
}

async function events(a: Args) {
  const res = await client(a).radarEvents({ kinds: flag(a, 'kinds'), minSeverity: intFlag(a, 'min-severity'), coin: flag(a, 'coin'), limit: intFlag(a, 'limit') ?? 20 })
  if (a.flags.json) return json(res)
  out(table(res.data.map((e) => [e.ts.slice(0, 16).replace('T', ' '), e.severity, e.kind, e.coin ?? '–', e.title.slice(0, 70)]), ['time', 'sev', 'kind', 'coin', 'title']))
}

async function status(a: Args) {
  const res = await client(a).status()
  if (a.flags.json) return json(res)
  out(`API ${res.data.apiVersion} · ${res.data.status}\n`)
  out(table(res.data.sources.map((s) => [s.source, s.health, s.lastRun ?? '–', s.ageSec === null ? '–' : `${s.ageSec}s`]), ['source', 'health', 'last run', 'age']))
}

const streamParams = (a: Args) => ({ kinds: flag(a, 'kinds'), minSeverity: intFlag(a, 'min-severity'), coin: flag(a, 'coin') })

function printEvent(ev: EventEnvelope, asJson: boolean) {
  if (asJson) return out(JSON.stringify(ev))
  out(`${hhmm(ev.data.ts)}  sev ${ev.data.severity}  ${ev.type.padEnd(16)} ${(ev.data.coin ?? '').padEnd(8)} ${ev.data.title}`)
}

async function stream(a: Args, signal: AbortSignal) {
  const c = client(a)
  for await (const ev of c.stream(streamParams(a), {
    signal,
    reconnect: a.flags['no-reconnect'] !== true,
    onReady: () => err('connected, waiting for events (Ctrl+C to stop)'),
    onGap: (g) => err(`gap: ${g.message}`),
    onReconnect: (r) => err(`reconnecting in ${Math.round(r.delayMs / 1000)}s (${r.reason})`),
  }))
    printEvent(ev, a.flags.json === true)
}

const B62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
/** Local signing secret in the same format as real ones (whsec_ + 43 base62 characters). */
export function localSecret(): string {
  let s = ''
  while (s.length < 43) for (const b of randomBytes(64)) if (b < 248 && s.length < 43) s += B62[b % 62] // no modulo bias
  return `whsec_${s}`
}

export async function forward(url: string, body: string, secret: string, ev: Pick<EventEnvelope, 'id' | 'type'>, fetchImpl: typeof fetch = fetch): Promise<{ status: number | null; ms: number; error?: string }> {
  const t0 = Date.now()
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Blockmetric-Signature': await sign(body, secret),
        'Blockmetric-Event-Id': ev.id,
        'Blockmetric-Event-Type': ev.type,
        'Blockmetric-Delivery-Attempt': '1',
        'User-Agent': `blockmetric-cli/${SDK_VERSION}`,
      },
      body,
      signal: AbortSignal.timeout(10_000),
    })
    await res.arrayBuffer().catch(() => null)
    return { status: res.status, ms: Date.now() - t0 }
  } catch (e) {
    return { status: null, ms: Date.now() - t0, error: (e as Error).message }
  }
}

const envelopeOf = (e: RadarEvent): EventEnvelope => ({ id: `evt_${e.id}`, type: e.kind, created: Math.floor(Date.parse(e.ts) / 1000), data: e })

function forwardTarget(a: Args): { url: string; secret: string } {
  const url = flag(a, 'forward-to')
  if (!url || !/^https?:\/\//.test(url)) throw new CliError('--forward-to <http(s) URL> is required, e.g. --forward-to http://localhost:3000/hook')
  return { url, secret: flag(a, 'secret') ?? process.env.BLOCKMETRIC_WEBHOOK_SECRET ?? localSecret() }
}

async function listen(a: Args, signal: AbortSignal) {
  const { url, secret } = forwardTarget(a)
  const c = client(a)
  err(`Forwarding events to ${url}\nWebhook signing secret (local, for this session): ${secret}\nSet it as BLOCKMETRIC_WEBHOOK_SECRET in your app; deliveries are signed exactly like real webhooks.\n`)
  const deliver = async (body: string, ev: EventEnvelope) => {
    const r = await forward(url, body, secret, ev)
    err(`${new Date().toISOString().slice(11, 19)}  --> ${ev.type} ${ev.id}  ${r.status === null ? `failed (${r.error})` : `[${r.status}]`} ${r.ms} ms`)
  }
  try {
    for await (const ev of c.stream(streamParams(a), { signal, onReady: () => err('Ready: connected to the live stream.'), onReconnect: (r) => err(`reconnecting in ${Math.round(r.delayMs / 1000)}s (${r.reason})`) })) await deliver(JSON.stringify(ev), ev)
    return
  } catch (e) {
    if (!(e instanceof BlockmetricError) || e.code !== 'plan_required') throw e
  }
  // Without a stream plan (Desk or Business): poll /radar/events and forward new events (same envelope, same signature).
  const every = (intFlag(a, 'interval') ?? 15) * 1000
  err(`The live stream needs Desk or Business: polling GET /radar/events every ${every / 1000}s instead.`)
  let lastId = (await c.radarEvents({ ...streamParams(a), limit: 1 })).data[0]?.id ?? 0
  err('Ready: new events will be forwarded.')
  while (!signal.aborted) {
    await new Promise((r) => setTimeout(r, every))
    if (signal.aborted) return
    try {
      const res = await c.radarEvents({ ...streamParams(a), limit: 100 })
      const fresh = res.data.filter((e) => e.id > lastId).reverse()
      for (const e of fresh) {
        lastId = Math.max(lastId, e.id)
        const ev = envelopeOf(e)
        await deliver(JSON.stringify(ev), ev)
      }
    } catch (e) {
      err(`poll failed: ${(e as Error).message}`)
    }
  }
}

async function webhooksCmd(a: Args) {
  if (a._[1] !== 'trigger') throw new CliError('Usage: blockmetric webhooks trigger <event type> --forward-to <url> [--secret whsec_…]')
  const type = a._[2] as RadarEventKind | 'test' | undefined
  if (!type) throw new CliError('Usage: blockmetric webhooks trigger <event type> --forward-to <url>   (types: test, big_liquidation, whale_open, …)')
  const { url, secret } = forwardTarget(a)
  let ev: EventEnvelope | null = null
  // A real recent event of that type when a key is configured; otherwise a payload clearly marked as a test.
  if (type !== 'test' && (process.env.BLOCKMETRIC_API_KEY || readConfig().apiKey)) {
    try {
      const e = (await client(a).radarEvents({ kinds: type, limit: 1 })).data[0]
      if (e) ev = envelopeOf(e)
    } catch (e) {
      err(`(could not load a real ${type} event: ${(e as Error).message})`)
    }
  }
  if (!ev) {
    const now = new Date()
    ev = {
      id: `evt_test_${randomBytes(8).toString('hex')}`,
      type,
      created: Math.floor(now.getTime() / 1000),
      data: { id: 0, ts: now.toISOString(), kind: type, severity: 1, coin: null, title: `Test ${type} event from the blockmetric CLI`, body: 'Not real market data: sent by "blockmetric webhooks trigger".', data: null, source: 'test' },
    }
  }
  const body = JSON.stringify(ev)
  const r = await forward(url, body, secret, ev)
  if (a.flags.json) return json({ event: ev, status: r.status, ms: r.ms, error: r.error ?? null, secret })
  out(`Sent ${ev.type} ${ev.id} to ${url}: ${r.status === null ? `failed (${r.error})` : `HTTP ${r.status}`} in ${r.ms} ms\nSigning secret: ${secret}`)
  if (r.status === null || r.status >= 300) process.exitCode = 1
}

const HELP = `blockmetric ${SDK_VERSION}: Blockmetric API from the terminal

Usage: blockmetric <command> [options]   (--json for machine-readable output)

Setup
  login [--base-url URL]        store your API key (asked hidden, or piped on stdin)
  logout                        remove the stored key
  whoami                        key, plan, limits per minute and day, usage today (free: not counted)
  status                        public API status and data freshness

Data
  markets [--venue hyperliquid] market state of a venue
  funding [--coin BTC]          funding across venues
  heatmap <coin> [--tf 15m] [--hours 24] [--to ISO]
                                largest liquidation clusters above / below the mark
  liqmap <coin>                 current liquidation map
  candles <coin> [--tf 1h] [--limit 24] [--price oracle] [--market spot]
                                price candles; --price oracle = Hyperliquid oracle price, --market spot = Hyperliquid spot pair
  screener [--sort oi|change24h|funding|liq24h|rsi1h] [--limit 20]
  liquidations [--hours 24]     totals per venue / coin plus the latest liquidations
  liquidations --follow [--min-usd 100000] [--coin BTC]
                                print new liquidations as they arrive (polling, every key)
  whales [--sort size|pnl|near_liq|liquidated] [--labelled]
  positions [--coin BTC]        largest positions
  wallet <0x…>                  one wallet
  long-short [--coin BTC]       long/short ratios
  events [--kinds hack,depeg] [--min-severity 2]

Realtime
  stream [--kinds big_liquidation] [--coin BTC] [--min-severity 2] [--json]
  listen --forward-to http://localhost:3000/hook [--kinds …] [--secret whsec_…]
                                forward live events to a local URL, signed like real webhooks
  webhooks trigger <type> --forward-to URL
                                send one signed sample event

Environment: BLOCKMETRIC_API_KEY, BLOCKMETRIC_BASE_URL, BLOCKMETRIC_WEBHOOK_SECRET
Without a key the data commands use keyless access: ${PUBLIC_LIMITS.perMinute} requests per minute and ${PUBLIC_LIMITS.perDay} per day per IP address,
${PUBLIC_LIMITS.historyDays === 1 ? '24 h' : `${PUBLIC_LIMITS.historyDays} days`} of history. A free key (blockmetric login) raises that; stream and listen need Desk or Business.`

const COMMANDS: Record<string, (a: Args, signal: AbortSignal) => Promise<void> | void> = {
  login,
  logout,
  whoami,
  status,
  markets,
  funding,
  heatmap,
  liqmap,
  candles,
  screener,
  liquidations,
  whales,
  wallet,
  positions,
  'long-short': longShort,
  events,
  stream,
  listen,
  webhooks: webhooksCmd,
}

export async function main(argv = process.argv.slice(2)): Promise<number> {
  const a = parseArgs(argv)
  if (a.flags.version) {
    out(SDK_VERSION)
    return 0
  }
  const cmd = a._[0]
  if (!cmd || a.flags.help || cmd === 'help') {
    out(HELP)
    return cmd || a.flags.help ? 0 : 1
  }
  const fn = COMMANDS[cmd]
  if (!fn) {
    err(`Unknown command "${cmd}". Run blockmetric --help.`)
    return 1
  }
  const ctrl = new AbortController()
  const onSig = () => ctrl.abort()
  process.once('SIGINT', onSig)
  try {
    await fn(a, ctrl.signal)
    return typeof process.exitCode === 'number' ? process.exitCode : 0
  } catch (e) {
    if (ctrl.signal.aborted) return 0
    if (e instanceof BlockmetricError) {
      err(`Error ${e.status ? `${e.status} ` : ''}${e.code}: ${e.message}${e.requestId ? ` (request ${e.requestId})` : ''}${e.docUrl ? `\n  → ${e.docUrl}` : ''}`)
      if (e.code === 'unauthorized' || e.keyless) err('  Run "blockmetric login" or set BLOCKMETRIC_API_KEY.')
      if (e.code === 'config') err('  Use --base-url https://api.blockmetric.io/v1 (stored by "blockmetric login --base-url …").')
      return 1
    }
    if (e instanceof CliError) {
      err(e.message)
      return 1
    }
    throw e
  } finally {
    process.removeListener('SIGINT', onSig)
  }
}
