import { useEffect, useRef, useState } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { BackendData } from '../../../shared/apiContracts'
import { useAuth } from '../auth/authStore'
import { occupancyFreshFor } from '../pages/dashboardMetrics'
import { useMonitoringStore } from '../stores/monitoringStore'
import { useNativeStore } from '../stores/nativeStore'
import { computeAdaptiveInterval } from './pollingPolicy'
import { parkingService } from './services'

export function useParkingOccupancy(
  origin: string | null | undefined
): UseQueryResult<BackendData['occupancy']> & { snapshotExpired: boolean } {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : undefined
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const realtimeConnected = useMonitoringStore((state) => state.realtimeConnected)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const backgroundMonitoring = useNativeStore((state) => state.prefs.backgroundMonitoring)
  const windowHidden = useNativeStore((state) => state.windowHidden)
  const markUpdated = useMonitoringStore((state) => state.markUpdated)
  const markRecovered = useMonitoringStore((state) => state.markRecovered)
  const clearRecovered = useMonitoringStore((state) => state.clearRecovered)
  const enabled = Boolean(origin && account)
  const hadErrorRef = useRef(false)

  const query = useQuery({
    queryKey: ['api', origin, 'occupancy', account],
    queryFn: ({ signal }) => parkingService.occupancy(signal),
    enabled,
    staleTime: (current) => Math.min(occupancyFreshFor(current.state.data), parkingIntervalMs),
    refetchInterval: (current) =>
      computeAdaptiveInterval({
        enabled,
        autoRefresh,
        baseIntervalMs: realtimeConnected ? Math.max(10_000, parkingIntervalMs) : parkingIntervalMs,
        error: current.state.error,
        failureCount: current.state.errorUpdateCount,
        backgroundMonitoring,
        windowHidden
      }),
    refetchIntervalInBackground: backgroundMonitoring
  })

  useEffect(() => {
    if (query.isError) {
      hadErrorRef.current = true
    } else if (query.isSuccess && query.dataUpdatedAt > 0) {
      markUpdated(query.dataUpdatedAt)
      if (hadErrorRef.current) {
        hadErrorRef.current = false
        markRecovered(query.dataUpdatedAt)
      }
    }
  }, [query.isError, query.isSuccess, query.dataUpdatedAt, markUpdated, markRecovered])

  const connectionRestoredAt = useMonitoringStore((state) => state.connectionRestoredAt)
  useEffect(() => {
    if (connectionRestoredAt === null) return
    const timer = window.setTimeout(() => clearRecovered(), 8_000)
    return () => window.clearTimeout(timer)
  }, [connectionRestoredAt, clearRecovered])

  // Query invalidation schedules a fetch. Sensor freshness expires on its own clock.
  const freshFor = occupancyFreshFor(query.data)
  const expiresAt = query.dataUpdatedAt + freshFor
  const [observedAt, setObservedAt] = useState(() => Date.now())
  useEffect(() => {
    if (!query.dataUpdatedAt || freshFor === 0) return
    const timer = window.setTimeout(
      () => setObservedAt(expiresAt),
      Math.max(0, expiresAt - Date.now())
    )
    return () => window.clearTimeout(timer)
  }, [expiresAt, freshFor, query.dataUpdatedAt])

  return {
    ...query,
    snapshotExpired: Boolean(query.data && (freshFor === 0 || observedAt >= expiresAt))
  }
}
