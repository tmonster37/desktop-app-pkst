import { useQuery, type UseQueryResult } from '@tanstack/react-query'
import type { ManagementQuery, ManagementResource } from '../../../shared/apiTypes'
import { useAuth } from '../auth/authStore'
import { computeAdaptiveInterval } from './pollingPolicy'
import { managementRead } from './services'

type Page<T> = { items: T[]; page: number; totalPages: number; totalElements: number }

type ActivityPolling = Omit<
  Parameters<typeof computeAdaptiveInterval>[0],
  'enabled' | 'error' | 'failureCount'
>
export function useManagementPage<T>(
  resource: ManagementResource,
  query: ManagementQuery,
  enabled = true,
  polling?: ActivityPolling
): UseQueryResult<Page<T>, Error> {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : null
  const active = enabled && account !== null
  return useQuery({
    queryKey: ['management', resource, query, account],
    queryFn: ({ signal }) => managementRead<Page<T>>(resource, query, signal),
    placeholderData: (previousData, previousQuery) =>
      previousQuery?.queryKey[3] === account && previousQuery?.queryKey[1] === resource
        ? previousData
        : undefined,
    retry: false,
    enabled: active,
    refetchInterval: polling
      ? ({ state }) =>
          computeAdaptiveInterval({
            ...polling,
            enabled: active,
            error: state.error,
            failureCount: state.errorUpdateCount
          })
      : false,
    refetchIntervalInBackground: polling?.backgroundMonitoring
  })
}
