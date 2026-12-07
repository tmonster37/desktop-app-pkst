import { describe, expect, it } from 'vitest'
import { DEFAULT_MONITORING, useMonitoringStore } from '../../src/renderer/src/stores/monitoringStore'

describe('useMonitoringStore (Live Monitoring)', () => {
  it('initializes with default intervals and updates preferences persistently', () => {
    const store = useMonitoringStore.getState()
    store.restoreDefaults()

    expect(useMonitoringStore.getState().autoRefresh).toBe(true)
    expect(useMonitoringStore.getState().parkingIntervalMs).toBe(3000)
    expect(useMonitoringStore.getState().deviceIntervalMs).toBe(10000)
    expect(useMonitoringStore.getState().activityIntervalMs).toBe(10000)

    store.setAutoRefresh(false)
    store.setParkingIntervalMs(5000)
    store.setDeviceIntervalMs(15000)
    store.setActivityIntervalMs(30000)

    const saved = JSON.parse(window.localStorage.getItem('main-parking-monitoring') ?? '{}')
    expect(saved).toEqual({
      autoRefresh: false,
      parkingIntervalMs: 5000,
      deviceIntervalMs: 15000,
      activityIntervalMs: 30000
    })

    store.restoreDefaults()
    expect(useMonitoringStore.getState()).toMatchObject(DEFAULT_MONITORING)
  })

  it('tracks lastUpdatedAt monotonically', () => {
    useMonitoringStore.setState({ lastUpdatedAt: null })
    const store = useMonitoringStore.getState()

    store.markUpdated(1000)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(1000)

    store.markUpdated(900)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(1000)

    store.markUpdated(2500)
    expect(useMonitoringStore.getState().lastUpdatedAt).toBe(2500)
  })
})
