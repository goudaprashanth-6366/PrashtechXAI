import type { AppError, AppErrorCode } from './types'

const MESSAGES: Record<AppErrorCode, string> = {
  INVALID_KEY: 'The API key is invalid. Open Settings → API Keys and paste a valid key.',
  MISSING_KEY: 'No API key is configured for this provider. Add one in Settings → API Keys.',
  KEY_REVOKED: 'This API key appears expired or revoked. Replace it in Settings → API Keys.',
  INSUFFICIENT_CREDITS: 'The provider reports insufficient credits. PrashtechXAI will not purchase credits.',
  QUOTA_EXHAUSTED: 'The free quota for this model is exhausted. Try again later or pick another free model.',
  RATE_LIMITED: 'Rate limit reached. PrashtechXAI will back off and retry automatically.',
  NETWORK: 'Network unavailable. Check your internet connection and try again.',
  DNS: 'Could not resolve the provider host (DNS failure). Check your connection or DNS settings.',
  MODEL_UNAVAILABLE: 'The selected model is unavailable. Choose a different model.',
  CANCELLED: 'Request cancelled.',
  PAID_BLOCKED: 'Free Mode blocked a non-free model. Pick a free model or disable Free Mode.',
  DB: 'A local database error occurred. Your data is stored locally; try restarting the app.',
  UNKNOWN: 'An unexpected error occurred.'
}

const RETRYABLE: AppErrorCode[] = ['RATE_LIMITED', 'NETWORK', 'DNS', 'QUOTA_EXHAUSTED']

export function makeError(code: AppErrorCode, detail?: string, retryAfterMs?: number): AppError {
  const base = MESSAGES[code]
  return {
    code,
    message: detail ? `${base} (${detail})` : base,
    retryable: RETRYABLE.includes(code),
    ...(retryAfterMs != null ? { retryAfterMs } : {})
  }
}

/** Parse a Retry-After header (seconds or HTTP-date) into milliseconds. */
export function parseRetryAfter(header: string | null | undefined): number | undefined {
  if (!header) return undefined
  const secs = Number(header)
  if (!Number.isNaN(secs)) return Math.max(0, secs * 1000)
  const date = Date.parse(header)
  if (!Number.isNaN(date)) return Math.max(0, date - Date.now())
  return undefined
}

/** Extract a Google-style retryDelay (e.g. "retryDelay":"37s") from an error body. */
export function parseRetryDelay(text: string): number | undefined {
  const m = text.match(/retrydelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)s/i)
  return m ? Math.round(parseFloat(m[1]) * 1000) : undefined
}

/**
 * Map a provider/HTTP error to a normalized AppError.
 * Never leaks secrets: we only inspect status codes and coarse message keywords.
 */
export function classifyError(err: unknown, status?: number, retryAfterMs?: number): AppError {
  const rawText = err instanceof Error ? err.message : String(err ?? '')
  const raw = rawText.toLowerCase()
  const advisedDelay = retryAfterMs ?? parseRetryDelay(rawText)
  const withDelay = (e: AppError): AppError => (advisedDelay != null && e.retryable ? { ...e, retryAfterMs: advisedDelay } : e)

  if (status === 401 || raw.includes('api key not valid') || raw.includes('invalid api key') || raw.includes('unauthorized')) {
    return makeError('INVALID_KEY')
  }
  if (status === 403 || raw.includes('permission') || raw.includes('revoked') || raw.includes('expired')) {
    return makeError('KEY_REVOKED')
  }
  if (status === 402 || raw.includes('insufficient') || raw.includes('billing') || raw.includes('credit')) {
    return makeError('INSUFFICIENT_CREDITS')
  }
  // Quota is checked before the generic rate-limit case: Google returns HTTP 429
  // for BOTH, but quota exhaustion carries "quota"/"RESOURCE_EXHAUSTED" in the body.
  if (
    raw.includes('quota') ||
    raw.includes('exhausted') ||
    raw.includes('resource_exhausted') ||
    raw.includes('per day') ||
    raw.includes('per-day') ||
    raw.includes('daily limit')
  ) {
    return withDelay(makeError('QUOTA_EXHAUSTED'))
  }
  if (status === 429 || raw.includes('rate limit') || raw.includes('too many requests')) {
    return withDelay(makeError('RATE_LIMITED'))
  }
  // A retired/unknown/unsupported model (e.g. gemini-2.0-flash after its 2026
  // shutdown) returns HTTP 404 with "is not found ... or is not supported".
  if (
    status === 404 ||
    raw.includes('not found') ||
    raw.includes('is not supported') ||
    raw.includes('not available') ||
    raw.includes('deprecated') ||
    raw.includes('shut down') ||
    (raw.includes('model') && (raw.includes('invalid') || raw.includes('unavailable')))
  ) {
    return makeError('MODEL_UNAVAILABLE')
  }
  if (raw.includes('enotfound') || raw.includes('eai_again') || raw.includes('dns')) {
    return withDelay(makeError('DNS'))
  }
  if (raw.includes('fetch failed') || raw.includes('network') || raw.includes('econnrefused') || raw.includes('timed out') || raw.includes('etimedout')) {
    return withDelay(makeError('NETWORK'))
  }
  if (raw.includes('abort') || raw.includes('cancel')) {
    return makeError('CANCELLED')
  }
  return makeError('UNKNOWN', raw.slice(0, 120))
}

/** Scrub anything that looks like a key/token from a string before logging. */
export function redact(text: string): string {
  return text
    .replace(/(sk-[A-Za-z0-9_-]{8,})/g, 'sk-***')
    .replace(/(AIza[0-9A-Za-z_-]{10,})/g, 'AIza***')
    .replace(/(gsk_[A-Za-z0-9]{8,})/g, 'gsk_***')
    .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1***')
}
