import { BlockmetricError } from './errors.js'
import type { EventEnvelope } from './types.gen.js'

/**
 * Webhook signatures: header `Blockmetric-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, "<t>.<raw body>")>`.
 * During a secret rotation a second v1 (old secret) follows; any match is accepted. Uses Web Crypto, so it runs in
 * Node 18+, Deno, Bun, browsers and edge runtimes.
 */

export const SIGNATURE_HEADER = 'Blockmetric-Signature'
export const DEFAULT_TOLERANCE_SEC = 300

export type Body = string | Uint8Array | ArrayBuffer
/** The header as frameworks hand it over: Node's `req.headers[...]` may be an array, Fetch's `headers.get()` null. */
export type SignatureHeaderValue = string | readonly string[] | null | undefined

const headerText = (h: SignatureHeaderValue): string | null => (h === null || h === undefined ? null : typeof h === 'string' ? h : h.join(','))

export interface VerifyOptions {
  /** Maximum age (and clock skew) of the signature timestamp in seconds, default 300. */
  tolerance?: number
  /** Current time in unix seconds (tests). */
  now?: number
}

const enc = new TextEncoder()

const bytes = (b: Body): Uint8Array => (typeof b === 'string' ? enc.encode(b) : b instanceof Uint8Array ? b : new Uint8Array(b))

async function subtle(): Promise<SubtleCrypto> {
  const g = (globalThis as { crypto?: Crypto }).crypto
  if (g?.subtle) return g.subtle
  // Node 18 without the global: node:crypto's webcrypto (a variable specifier keeps bundlers from resolving it).
  const spec = 'node:crypto'
  const m = (await import(/* @vite-ignore */ spec)) as { webcrypto: Crypto }
  return m.webcrypto.subtle
}

async function hmacHex(secret: string, t: number, body: Body): Promise<string> {
  const s = await subtle()
  const key = await s.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const prefix = enc.encode(`${t}.`)
  const b = bytes(body)
  const msg = new Uint8Array(prefix.length + b.length)
  msg.set(prefix)
  msg.set(b, prefix.length)
  const sig = new Uint8Array(await s.sign('HMAC', key, msg))
  return Array.from(sig, (x) => x.toString(16).padStart(2, '0')).join('')
}

/** Constant-time comparison of two equally long lowercase hex strings. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export function parseSignatureHeader(header: string): { t: number | null; v1: string[] } {
  let t: number | null = null
  const v1: string[] = []
  for (const part of header.split(',')) {
    const i = part.indexOf('=')
    if (i <= 0) continue
    const k = part.slice(0, i).trim()
    const v = part.slice(i + 1).trim()
    if (k === 't' && /^\d{1,12}$/.test(v)) t = Number(v)
    else if (k === 'v1' && /^[0-9a-f]{64}$/i.test(v)) v1.push(v.toLowerCase())
  }
  return { t, v1 }
}

/**
 * True when `header` is a valid signature of the raw `body` (exactly the bytes received, never re-serialised JSON)
 * for `secret` and its timestamp is within the tolerance.
 */
export async function verify(body: Body, header: SignatureHeaderValue, secret: string, o: VerifyOptions = {}): Promise<boolean> {
  const text = headerText(header)
  if (!text || !secret) return false
  const { t, v1 } = parseSignatureHeader(text)
  const now = o.now ?? Math.floor(Date.now() / 1000)
  if (t === null || !v1.length || Math.abs(now - t) > (o.tolerance ?? DEFAULT_TOLERANCE_SEC)) return false
  const expected = await hmacHex(secret, t, body)
  let ok = false
  // Compare against every v1 (no early exit) so the timing does not reveal which one matched.
  for (const s of v1) ok = safeEqual(s, expected) || ok
  return ok
}

/** Verifies and parses a delivery; throws BlockmetricError (code invalid_signature) when the signature does not match. */
export async function constructEvent(body: Body, header: SignatureHeaderValue, secret: string, o: VerifyOptions = {}): Promise<EventEnvelope> {
  if (!(await verify(body, header, secret, o))) throw new BlockmetricError({ code: 'invalid_signature', message: 'Blockmetric-Signature does not match the body (or the timestamp is outside the tolerance).' })
  const text = typeof body === 'string' ? body : new TextDecoder().decode(bytes(body))
  return JSON.parse(text) as EventEnvelope
}

/** Signature header for a body, as Blockmetric sends it; for tests and the CLI's local forwarding. */
export async function sign(body: Body, secret: string | readonly string[], t = Math.floor(Date.now() / 1000)): Promise<string> {
  const list = typeof secret === 'string' ? [secret] : secret
  const sigs = await Promise.all(list.map((s) => hmacHex(s, t, body)))
  return [`t=${t}`, ...sigs.map((s) => `v1=${s}`)].join(',')
}

export const webhooks = { verify, constructEvent, sign, parseSignatureHeader, SIGNATURE_HEADER }
