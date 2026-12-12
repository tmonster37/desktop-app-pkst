import type { ApiConfig, ApiErrorKind, ApiResult } from '../../shared/apiTypes'

const statusKinds: Partial<Record<number, ApiErrorKind>> = {
  400: 'invalid-request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not-found',
  409: 'conflict',
  429: 'rate-limited',
  502: 'unavailable',
  503: 'unavailable',
  504: 'unavailable'
}

const MIN_RETRY_AFTER_MS = 1_000
const MAX_RETRY_AFTER_MS = 120_000

function parseRetryAfterMs(header: string | null): number | undefined {
  if (!header) return undefined
  const trimmed = header.trim()
  if (!trimmed) return undefined
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed)
    if (!Number.isFinite(seconds) || seconds <= 0) return undefined
    return Math.min(Math.max(seconds * 1_000, MIN_RETRY_AFTER_MS), MAX_RETRY_AFTER_MS)
  }
  const targetMs = Date.parse(trimmed)
  if (!Number.isFinite(targetMs)) return undefined
  const delta = targetMs - Date.now()
  if (delta <= 0) return undefined
  return Math.min(Math.max(delta, MIN_RETRY_AFTER_MS), MAX_RETRY_AFTER_MS)
}

function errorCode(body: unknown): string | undefined {
  if (!body || typeof body !== 'object' || !('code' in body)) return undefined
  return typeof body.code === 'string' && /^[A-Z][A-Z_0-9]{0,63}$/.test(body.code)
    ? body.code
    : undefined
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
  csrf?: { headerName: 'X-CSRF-TOKEN'; token: string }
  signal?: AbortSignal
}

function requestOptions(options: RequestOptions, signal: AbortSignal): RequestInit {
  const headers = new Headers({ Accept: 'application/json' })
  if (options.headers) {
    for (const [name, value] of Object.entries(options.headers)) headers.set(name, value)
  }
  if (options.csrf) headers.set(options.csrf.headerName, options.csrf.token)
  if (options.body !== undefined) headers.set('Content-Type', 'application/json')
  return {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal,
    credentials: 'include',
    redirect: 'manual',
    cache: 'no-store'
  }
}

async function readResponse(response: Response): Promise<ApiResult<unknown>> {
  const httpStatus = response.status
  if (!httpStatus || (httpStatus >= 300 && httpStatus < 400)) {
    const error = { kind: 'invalid-response' as const, ...(httpStatus ? { httpStatus } : {}) }
    return { ok: false, error }
  }
  if (httpStatus === 204) return { ok: true, httpStatus, data: null }

  const contentType = response.headers.get('Content-Type') ?? ''
  const isJson = /^(application\/json|application\/[^;]+\+json)(\s*;|$)/i.test(contentType)
  if (!response.ok) {
    const code = isJson
      ? errorCode(
          await response.json().catch((error: unknown) => {
            if (error instanceof SyntaxError) return null
            throw error
          })
        )
      : undefined
    const kind =
      statusKinds[httpStatus] ??
      (httpStatus >= 500
        ? 'server'
        : httpStatus >= 400 && httpStatus < 500
          ? 'invalid-request'
          : 'unknown')
    const retryAfterMs = parseRetryAfterMs(response.headers.get('Retry-After'))
    return {
      ok: false,
      error: {
        kind,
        httpStatus,
        ...(code ? { code } : {}),
        ...(retryAfterMs !== undefined ? { retryAfterMs } : {})
      }
    }
  }
  if (!isJson) return { ok: false, error: { kind: 'invalid-response', httpStatus } }
  try {
    return { ok: true, data: await response.json(), httpStatus }
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
    return { ok: false, error: { kind: 'invalid-response', httpStatus } }
  }
}

export function createHttpClient(config: ApiConfig, transport: typeof fetch) {
  return async (path: string, options: RequestOptions = {}): Promise<ApiResult<unknown>> => {
    if (config.state !== 'configured') return { ok: false, error: { kind: 'configuration' } }

    const url = new URL(config.baseUrl + path)
    if (url.origin !== config.baseUrl) return { ok: false, error: { kind: 'invalid-request' } }

    const timeout = AbortSignal.timeout(config.timeoutMs)
    const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
    try {
      const response = await transport(url.href, requestOptions(options, signal))
      return await readResponse(response)
    } catch {
      const kind = options.signal?.aborted ? 'cancelled' : timeout.aborted ? 'timeout' : 'network'
      return { ok: false, error: { kind } }
    }
  }
}
