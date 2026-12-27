// Liquidation alert bot: posts every big liquidation to Telegram as it happens.
// Node 18+, no dependencies. Polls GET /liquidations forward with ?after= (oldest first, nothing missed, nothing twice)
// and adapts its interval to the daily quota of your key (GET /me is free and never rate-limited).
//
//   export BLOCKMETRIC_API_KEY=bm_live_...            # needed for polling: keyless access is a trial of 25 requests a day
//   export BLOCKMETRIC_BASE_URL=https://api.blockmetric.io/v1
//   export TELEGRAM_BOT_TOKEN=123456:ABC...  TELEGRAM_CHAT_ID=-1001234567890   # optional
//   node alert-bot.mjs
//
// Options (environment): MIN_USD (250000), COINS (all, e.g. BTC,ETH), POLL_SECONDS (auto from your quota),
// SINCE_MINUTES (0 = only new liquidations; 60 = start with the last hour), ONCE=1 (one poll, then exit).
// Licence: Free, Pro and Desk keys are for personal use (your own chat). A bot that posts to a public channel shows the
// data to others and needs Business (with the credit line from meta.attribution).

const BASE = (process.env.BLOCKMETRIC_BASE_URL ?? '').replace(/\/+$/, '')
const KEY = process.env.BLOCKMETRIC_API_KEY
if (!BASE) throw new Error('Set BLOCKMETRIC_BASE_URL, e.g. https://api.blockmetric.io/v1')

const MIN_USD = Number(process.env.MIN_USD ?? 250_000)
const COINS = new Set((process.env.COINS ?? '').split(',').map((c) => c.trim().toUpperCase()).filter(Boolean))
const SINCE_MINUTES = Number(process.env.SINCE_MINUTES ?? 0)
const ONCE = process.env.ONCE === '1'
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
/** origin values of GET /liquidations for rows that were not received live. */
const STORED_LATER = new Set(['backfill', 'history'])

/** GET an API path; retries 429 and 5xx with the server's Retry-After. */
async function api(path, params = {}) {
  const url = new URL(BASE + path)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v))
  const headers = KEY ? { Authorization: `Bearer ${KEY}` } : { 'X-Blockmetric-Access': 'public' }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) })
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await sleep(Number(res.headers.get('Retry-After') ?? 2 ** attempt) * 1000)
      continue
    }
    const body = await res.json()
    if (!res.ok) throw new Error(`${res.status} ${body.error?.code}: ${body.error?.message}`)
    return body
  }
}

const usd = (n) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${(n / 1e3).toFixed(1)}K`)
const px = (p) => p.toLocaleString('en-US', { maximumFractionDigits: p >= 100 ? 1 : 5 })
const VENUE = { hyperliquid: 'Hyperliquid', lighter: 'Lighter', binance: 'Binance', bybit: 'Bybit' }

/** One message per liquidation. `side` is the side of the liquidated position. */
export const message = (l) => `${l.coin} ${l.side} liquidated: ${usd(l.usd)} at ${px(l.price)} on ${VENUE[l.venue] ?? l.venue} (${l.ts.slice(11, 16)} UTC)`

async function post(url, body) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) })
    if (res.status !== 429) return res.ok
    const j = await res.json().catch(() => ({}))
    await sleep(((j.parameters?.retry_after ?? j.retry_after ?? 2) + 0.5) * 1000) // Telegram says how long
  }
  return false
}

async function deliver(text) {
  console.log(text)
  const { TELEGRAM_BOT_TOKEN: tg, TELEGRAM_CHAT_ID: chat } = process.env
  if (tg && chat) await post(`https://api.telegram.org/bot${tg}/sendMessage`, { chat_id: chat, text, disable_web_page_preview: true })
}

/** Poll interval that keeps a 20 % reserve of the daily quota for everything else you run. */
async function pollSeconds() {
  if (process.env.POLL_SECONDS) return Number(process.env.POLL_SECONDS)
  const { data } = await api('/me')
  // Without limits in the answer: the free key's 1,000 a day, keyless access 25.
  const perDay = data.limits?.perDay ?? (KEY ? 1000 : 25)
  return Math.max(10, Math.ceil(86_400 / (perDay * 0.8)))
}

async function main() {
  const every = ONCE ? 0 : await pollSeconds()
  const from = new Date(Date.now() - SINCE_MINUTES * 60_000).toISOString()
  let after = 0
  console.log(`Watching liquidations of at least ${usd(MIN_USD)}${COINS.size ? ` on ${[...COINS].join(', ')}` : ''}${every ? `, every ${every} s` : ''}.`)
  for (;;) {
    const { data, meta } = await api('/liquidations', { after, from, minUsd: MIN_USD, limit: 200 })
    // A row stored later (origin backfill: a gap repair; history: a venue's own history or an import) is no live alert.
    for (const l of data) if (!STORED_LATER.has(l.origin) && (!COINS.size || COINS.has(l.coin.toUpperCase()))) await deliver(message(l))
    after = meta.nextAfter ?? after
    if (ONCE) break
    if (data.length < 200) await sleep(every * 1000) // a full page: fetch the rest right away
  }
}

main().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
