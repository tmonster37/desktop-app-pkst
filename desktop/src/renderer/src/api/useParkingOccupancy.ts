import { useEffect, useRef } from 'react'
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
): UseQueryResult<BackendData['occupancy']> {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : undefined
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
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
        baseIntervalMs: parkingIntervalMs,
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

  return query
}
