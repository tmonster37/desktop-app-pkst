import { ApiRequestError } from './services'

export const PARKING_INTERVAL_OPTIONS = [2000, 3000, 5000, 10000, 30000, 60000] as const
export const SECONDARY_INTERVAL_OPTIONS = [10000, 15000, 30000, 60000] as const

export const MAX_BACKOFF_MS = 30_000
export const MAX_RETRY_AFTER_MS = 120_000
export const HEALTH_HEALTHY_MS = 60_000
export const HEALTH_DEGRADED_MS = 15_000

export type MonitoringUiState =
  | 'live'
  | 'refreshing'
  | 'waiting'
  | 'paused'
  | 'stale'
  | 'failed'
  | 'denied'
  | 'restored'

export function isAuthOrPermissionError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.details.kind === 'unauthorized' || error.details.kind === 'forbidden')
  )
}

export function isTransientPollingError(error: unknown): boolean {
  return (
    error instanceof ApiRequestError &&
    (error.details.kind === 'network' ||
      error.details.kind === 'timeout' ||
      error.details.kind === 'unavailable' ||
      error.details.kind === 'server' ||
      error.details.kind === 'rate-limited')
  )
}

export function computeAdaptiveInterval(params: {
  enabled: boolean
  autoRefresh: boolean
  baseIntervalMs: number
  error: unknown
  failureCount: number
  backgroundMonitoring?: boolean
  windowHidden?: boolean
}): number | false {
  const {
    enabled,
    autoRefresh,
    baseIntervalMs,
    error,
    failureCount,
    backgroundMonitoring = false,
    windowHidden = false
  } = params
  if (!enabled || !autoRefresh || isAuthOrPermissionError(error)) {
    return false
  }
  if (windowHidden && !backgroundMonitoring) {
    return false
  }
  const effectiveBase = windowHidden
    ? Math.min(Math.max(baseIntervalMs * 3, 15_000), 60_000)
    : baseIntervalMs

  if (error instanceof ApiRequestError && typeof error.details.retryAfterMs === 'number') {
    return Math.min(Math.max(error.details.retryAfterMs, effectiveBase), MAX_RETRY_AFTER_MS)
  }
  if (error) {
    const step = Math.min(Math.max(failureCount, 1), 4)
    return Math.min(
      Math.max(effectiveBase * Math.pow(2, step), windowHidden ? 20_000 : 6_000),
      windowHidden ? 60_000 : MAX_BACKOFF_MS
    )
  }
  return effectiveBase
}

export function deriveMonitoringState(params: {
  enabled: boolean
  autoRefresh: boolean
  isPending: boolean
  isFetching: boolean
  hasData: boolean
  isError: boolean
  error: unknown
  isStaleData: boolean
  recentlyRestored: boolean
}): MonitoringUiState {
  const {
    enabled,
    autoRefresh,
    isPending,
    isFetching,
    hasData,
    isError,
    error,
    isStaleData,
    recentlyRestored
  } = params

  if (isError && isAuthOrPermissionError(error)) return 'denied'
  if (isError && !hasData) return 'failed'
  if (isError && hasData) return 'failed'
  if (!enabled || isPending || !hasData) return isFetching ? 'refreshing' : 'waiting'
  if (isFetching) return 'refreshing'
  if (isStaleData) return 'stale'
  if (recentlyRestored) return 'restored'
  if (!autoRefresh) return 'paused'
  return 'live'
}
