import { isLoopback } from '../../shared/authContract'
import type { ApiConfig } from '../../shared/apiTypes'

export const defaultApiOrigin = 'https://main-parking-api.onrender.com'

const defaultTimeout = 10_000

export function readApiConfig(rawUrl: string, rawTimeout: string, dev: boolean): ApiConfig {
  const timeoutMs = rawTimeout.trim() ? Number(rawTimeout) : defaultTimeout
  if (!Number.isInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 30_000) {
    return { state: 'invalid', baseUrl: null, timeoutMs: defaultTimeout }
  }
  const input = rawUrl.trim()
  if (!input) return { state: 'missing', baseUrl: null, timeoutMs }

  try {
    if (!/^https?:\/\/[^/?#\\]+\/*$/i.test(input) || /\s/.test(input)) throw new Error()
    const url = new URL(input)
    const host = url.hostname
    const loopback = isLoopback(host)
    const privateIpv4 =
      /^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)\d/.test(host) &&
      /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
    if (
      url.username ||
      url.password ||
      input.includes('@') ||
      (url.protocol === 'http:' && !loopback && !(dev && privateIpv4))
    )
      throw new Error()
    return { state: 'configured', baseUrl: url.origin, timeoutMs }
  } catch {
    return { state: 'invalid', baseUrl: null, timeoutMs }
  }
}
