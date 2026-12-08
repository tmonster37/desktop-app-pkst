import { useEffect } from 'react'
import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { BackendData } from '../../../shared/apiContracts'
import { useAuth } from '../auth/authStore'
import { occupancyFreshFor } from '../pages/dashboardMetrics'
import { useMonitoringStore } from '../stores/monitoringStore'
import { parkingService } from './services'

export function useParkingOccupancy(
  origin: string | null | undefined
): UseQueryResult<BackendData['occupancy']> {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : undefined
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const markUpdated = useMonitoringStore((state) => state.markUpdated)
  const enabled = Boolean(origin && account)

  const query = useQuery({
    queryKey: ['api', origin, 'occupancy', account],
    queryFn: ({ signal }) => parkingService.occupancy(signal),
    enabled,
    staleTime: (current) => Math.min(occupancyFreshFor(current.state.data), parkingIntervalMs),
    refetchInterval: enabled && autoRefresh ? parkingIntervalMs : false,
    refetchIntervalInBackground: false
  })

  useEffect(() => {
    if (query.dataUpdatedAt > 0) {
      markUpdated(query.dataUpdatedAt)
    }
  }, [query.dataUpdatedAt, markUpdated])

  return query
}
