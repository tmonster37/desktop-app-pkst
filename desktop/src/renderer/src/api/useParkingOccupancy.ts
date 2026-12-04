import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { BackendData } from '../../../shared/apiContracts'
import { useAuth } from '../auth/authStore'
import { occupancyFreshFor } from '../pages/dashboardMetrics'
import { parkingService } from './services'

export function useParkingOccupancy(
  origin: string | null | undefined
): UseQueryResult<BackendData['occupancy']> {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : undefined
  return useQuery({
    queryKey: ['api', origin, 'occupancy', account],
    queryFn: ({ signal }) => parkingService.occupancy(signal),
    enabled: Boolean(origin && account),
    staleTime: (query) => occupancyFreshFor(query.state.data)
  })
}
