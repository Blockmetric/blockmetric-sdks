import type { ErrorBody } from './types.gen.js'

export type ErrorCode = ErrorBody['error']['code'] | 'timeout' | 'network_error' | 'invalid_response' | 'invalid_signature' | 'stream_closed' | 'config'

/**
 * Every failure of the SDK. `code` is the API's error code (explained at `docUrl`, the error catalogue) or a
 * client-side one (timeout, network_error, invalid_response, invalid_signature, stream_closed, config). `status` is 0
 * when no HTTP response was received.
 */
export class BlockmetricError extends Error {
  override readonly name: string = 'BlockmetricError'
  readonly code: ErrorCode
  readonly status: number
  /** X-Request-Id of the response: quote it when contacting support. */
  readonly requestId: string | null
  readonly docUrl: string | null
  /** Seconds from Retry-After (429, 503), when present. */
  readonly retryAfter: number | null
  /** The query or path parameter the error is about (`error.param` of the API), when it names one. */
  readonly param: string | null
  /** The API's own retry hint (`error.retryable`), when it sends one. */
  readonly retryHint: boolean | null
  /** True when the call was made without a key (keyless public access): the message then names the free key. */
  readonly keyless: boolean

  constructor(o: {
    code: ErrorCode
    message: string
    status?: number
    requestId?: string | null
    docUrl?: string | null
    retryAfter?: number | null
    param?: string | null
    retryable?: boolean | null
    keyless?: boolean
    cause?: unknown
  }) {
    super(o.message, o.cause !== undefined ? { cause: o.cause } : undefined)
    this.code = o.code
    this.status = o.status ?? 0
    this.requestId = o.requestId ?? null
    this.docUrl = o.docUrl ?? null
    this.retryAfter = o.retryAfter ?? null
    this.param = o.param ?? null
    this.retryHint = typeof o.retryable === 'boolean' ? o.retryable : null
    this.keyless = o.keyless === true
  }

  /** 429 (per-minute, daily or stream limit). */
  get isRateLimit(): boolean {
    return this.status === 429
  }

  /**
   * Worth retrying later: rate limits, 5xx, timeouts and network errors, or whatever the API says in
   * `error.retryable`. A retry never fixes 400 / 401 / 403 / 404: a 4xx other than 429 is never retryable.
   */
  get retryable(): boolean {
    if (this.status >= 400 && this.status < 500 && this.status !== 429) return false
    if (this.retryHint !== null) return this.retryHint
    return this.status === 429 || this.status >= 500 || this.code === 'timeout' || this.code === 'network_error'
  }
}

type ErrorInit = ConstructorParameters<typeof BlockmetricError>[0]

/** 400: a parameter is unknown, malformed or out of range (`param` names it). */
export class InvalidParamError extends BlockmetricError {
  override readonly name: string = 'InvalidParamError'
}
/** 401: no key, an unknown, revoked or expired key. */
export class AuthenticationError extends BlockmetricError {
  override readonly name: string = 'AuthenticationError'
}
/** 403: the key may not read this (scope_required, ip_not_allowed, origin_not_allowed, source_restricted, linked_account, https_required). */
export class PermissionDeniedError extends BlockmetricError {
  override readonly name: string = 'PermissionDeniedError'
}
/** 403 plan_required: the data needs a higher plan (the message names it). */
export class PlanRequiredError extends PermissionDeniedError {
  override readonly name: string = 'PlanRequiredError'
}
/** 404: unknown path, coin, wallet or address. */
export class NotFoundError extends BlockmetricError {
  override readonly name: string = 'NotFoundError'
}
/** 429: the per-minute, daily or stream limit (`retryAfter` says how long to wait). */
export class RateLimitError extends BlockmetricError {
  override readonly name: string = 'RateLimitError'
}
/** 5xx: the server failed or is busy; retryable. */
export class ServerError extends BlockmetricError {
  override readonly name: string = 'ServerError'
}
/** No HTTP answer: timeout or network error (status 0); retryable. */
export class NetworkError extends BlockmetricError {
  override readonly name: string = 'NetworkError'
}

/** Error class per code (the same table as the Python SDK's ERROR_CLASSES). */
export const ERROR_CLASSES: Readonly<Record<string, typeof BlockmetricError>> = {
  invalid_param: InvalidParamError,
  unauthorized: AuthenticationError,
  plan_required: PlanRequiredError,
  scope_required: PermissionDeniedError,
  ip_not_allowed: PermissionDeniedError,
  origin_not_allowed: PermissionDeniedError,
  source_restricted: PermissionDeniedError,
  linked_account: PermissionDeniedError,
  https_required: PermissionDeniedError,
  not_found: NotFoundError,
  rate_limited: RateLimitError,
  daily_limit_exceeded: RateLimitError,
  stream_limit: RateLimitError,
  internal_error: ServerError,
  service_busy: ServerError,
  timeout: NetworkError,
  network_error: NetworkError,
}

/** The class of an error: by `code` first (the truth), then by HTTP status; BlockmetricError itself for anything else. */
export function errorClass(code: string, status = 0): typeof BlockmetricError {
  const byCode = ERROR_CLASSES[code]
  if (byCode) return byCode
  if (status === 400) return InvalidParamError
  if (status === 401) return AuthenticationError
  if (status === 403) return PermissionDeniedError
  if (status === 404) return NotFoundError
  if (status === 429) return RateLimitError
  if (status >= 500) return ServerError
  return BlockmetricError
}

/**
 * A BlockmetricError of the matching subclass (SDK 0.7.0): `catch (e) { if (e instanceof RateLimitError) … }`. Every
 * subclass is a BlockmetricError, so existing `instanceof BlockmetricError` checks and `e.code` keep working.
 */
export function errorFromCode(o: ErrorInit): BlockmetricError {
  const Cls = errorClass(o.code, o.status ?? 0)
  return new Cls(o)
}
