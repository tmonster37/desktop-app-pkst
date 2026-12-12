import { describe, expect, it } from 'vitest'
import { ApiRequestError } from '../../src/renderer/src/api/services'
import {
  MAX_BACKOFF_MS,
  MAX_RETRY_AFTER_MS,
  computeAdaptiveInterval,
  deriveMonitoringState,
  isAuthOrPermissionError,
  isTransientPollingError
} from '../../src/renderer/src/api/pollingPolicy'

describe('pollingPolicy', () => {
  it('returns false when disabled, paused, or hit with 401/403', () => {
    expect(
      computeAdaptiveInterval({
        enabled: false,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: null,
        failureCount: 0
      })
    ).toBe(false)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: false,
        baseIntervalMs: 3000,
        error: null,
        failureCount: 0
      })
    ).toBe(false)

    const unauth = new ApiRequestError({ kind: 'unauthorized', httpStatus: 401 })
    const forbidden = new ApiRequestError({ kind: 'forbidden', httpStatus: 403 })
    expect(isAuthOrPermissionError(unauth)).toBe(true)
    expect(isAuthOrPermissionError(forbidden)).toBe(true)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: unauth,
        failureCount: 1
      })
    ).toBe(false)
    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: forbidden,
        failureCount: 1
      })
    ).toBe(false)
  })

  it('uses bounded exponential backoff on transient errors and recovers when error clears', () => {
    const netErr = new ApiRequestError({ kind: 'network' })
    expect(isTransientPollingError(netErr)).toBe(true)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: netErr,
        failureCount: 1
      })
    ).toBe(6000)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: netErr,
        failureCount: 3
      })
    ).toBe(24000)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: netErr,
        failureCount: 10
      })
    ).toBe(MAX_BACKOFF_MS)

    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: null,
        failureCount: 0
      })
    ).toBe(3000)
  })

  it('respects Retry-After and clamps within safe bounds', () => {
    const limited = new ApiRequestError({
      kind: 'rate-limited',
      httpStatus: 429,
      retryAfterMs: 15_000
    })
    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: limited,
        failureCount: 1
      })
    ).toBe(15_000)

    const huge = new ApiRequestError({
      kind: 'rate-limited',
      httpStatus: 429,
      retryAfterMs: 999_999
    })
    expect(
      computeAdaptiveInterval({
        enabled: true,
        autoRefresh: true,
        baseIntervalMs: 3000,
        error: huge,
        failureCount: 1
      })
    ).toBe(MAX_RETRY_AFTER_MS)
  })

  it('derives all 8 monitoring UI states accurately', () => {
    const base = {
      enabled: true,
      autoRefresh: true,
      isPending: false,
      isFetching: false,
      hasData: true,
      isError: false,
      error: null,
      isStaleData: false,
      recentlyRestored: false
    }

    expect(deriveMonitoringState(base)).toBe('live')
    expect(deriveMonitoringState({ ...base, isFetching: true })).toBe('refreshing')
    expect(deriveMonitoringState({ ...base, hasData: false, isPending: true })).toBe('waiting')
    expect(deriveMonitoringState({ ...base, autoRefresh: false })).toBe('paused')
    expect(deriveMonitoringState({ ...base, isStaleData: true })).toBe('stale')
    expect(deriveMonitoringState({ ...base, recentlyRestored: true })).toBe('restored')
    expect(deriveMonitoringState({ ...base, recentlyRestored: true, isStaleData: true })).toBe('stale')
    expect(
      deriveMonitoringState({
        ...base,
        isError: true,
        error: new ApiRequestError({ kind: 'network' })
      })
    ).toBe('failed')
    expect(
      deriveMonitoringState({
        ...base,
        isError: true,
        error: new ApiRequestError({ kind: 'forbidden', httpStatus: 403 })
      })
    ).toBe('denied')
  })
})
