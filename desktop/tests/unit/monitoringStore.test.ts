import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MONITORING,
  parseMonitoringPreferences,
  useMonitoringStore
} from '../../src/renderer/src/stores/monitoringStore'

describe('useMonitoringStore (Live Monitoring)', () => {
  it('initializes with default intervals and updates preferences persistently', () => {
    const store = useMonitoringStore.getState()
    store.restoreDefaults()

    expect(useMonitoringStore.getState().autoRefresh).toBe(true)
    expect(useMonitoringStore.getState().parkingIntervalMs).toBe(3000)
    expect(useMonitoringStore.getState().deviceIntervalMs).toBe(10000)
    expect(useMonitoringStore.getState().activityIntervalMs).toBe(10000)

    store.setAutoRefresh(false)
    store.setParkingIntervalMs(2000)
    store.setDeviceIntervalMs(60000)
    store.setActivityIntervalMs(30000)

    const saved = JSON.parse(window.localStorage.getItem('main-parking-monitoring') ?? '{}')
    expect(saved).toEqual({
      autoRefresh: false,
      parkingIntervalMs: 2000,
      deviceIntervalMs: 60000,
      activityIntervalMs: 30000
    })

    store.restoreDefaults()
    expect(useMonitoringStore.getState()).toMatchObject(DEFAULT_MONITORING)
  })

  it('tracks lastUpdatedAt monotonically and resets session state on logout/expire', () => {
    useMonitoringStore.setState({ lastUpdatedAt: null, connectionRestoredAt: null })
    const store = useMonitoringStore.getState()

    store.markUpdated(1000)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(1000)

    store.markUpdated(900)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(1000)

    store.markUpdated(2500)
    store.markRecovered(2600)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(2500)
    expect(useMonitoringStore.getState().connectionRestoredAt).toBe(2600)

    store.resetSessionState()
    expect(useMonitoringStore.getState().lastUpdatedAt).toBeNull()
    expect(useMonitoringStore.getState().connectionRestoredAt).toBeNull()
  })

  it('validates persisted monitoring preferences against allowlists', () => {
    expect(parseMonitoringPreferences(null)).toEqual(DEFAULT_MONITORING)
    expect(parseMonitoringPreferences('{invalid')).toEqual(DEFAULT_MONITORING)
    expect(
      parseMonitoringPreferences(
        JSON.stringify({
          autoRefresh: 'yes',
          parkingIntervalMs: 500,
          deviceIntervalMs: 1234,
          activityIntervalMs: 60000
        })
      )
    ).toEqual({
      autoRefresh: true,
      parkingIntervalMs: 3000,
      deviceIntervalMs: 10000,
      activityIntervalMs: 60000
    })
    expect(
      parseMonitoringPreferences(
        JSON.stringify({
          autoRefresh: false,
          parkingIntervalMs: 60000,
          deviceIntervalMs: 30000,
          activityIntervalMs: 15000
        })
      )
    ).toEqual({
      autoRefresh: false,
      parkingIntervalMs: 60000,
      deviceIntervalMs: 30000,
      activityIntervalMs: 15000
    })
  })
})
