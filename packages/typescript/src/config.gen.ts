/* Generated from the Blockmetric OpenAPI document at release time. Do not edit by hand. */
/** Default base URL: the production URL in a published package, null in a build from the source tree (set BLOCKMETRIC_BASE_URL). */
export const DEFAULT_BASE_URL: string | null = "https://api.blockmetric.io/v1"

/** Keyless public access (no key, header X-Blockmetric-Access: public): the server's limits per client address and its history window in days. */
export const PUBLIC_LIMITS = { perMinute: 10, perDay: 25, historyDays: 1 } as const
/** What a free personal key gets instead (plan Free). */
export const FREE_KEY_LIMITS = { perMinute: 60, perDay: 1000, historyDays: 90 } as const
/** Client defaults without a key: requests per minute of the limiter (one under the server's window), page cap of pages() / paginate(), poll interval of follow() in seconds. */
export const KEYLESS_DEFAULTS = { requestsPerMinute: 9, maxPages: 5, followIntervalSeconds: 60, followMinIntervalSeconds: 30 } as const
