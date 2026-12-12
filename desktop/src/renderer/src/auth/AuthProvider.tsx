import { useEffect, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import type { AuthenticatedUser } from '../../../shared/authContract'
import { ApiRequestError, authService } from '../api/services'
import { useMonitoringStore } from '../stores/monitoringStore'
import { AuthContext, type SessionState } from './authStore'
import { useLogin } from './useLogin'

export function AuthProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const [session, setSession] = useState<SessionState>({ status: 'initializing' })
  const queryClient = useQueryClient()
  const submitLogin = useLogin(session, setSession)
  useEffect(() => {
    const controller = new AbortController()
    void authService
      .restore(controller.signal)
      .then((user) => {
        if (!controller.signal.aborted)
          setSession(user ? { status: 'authenticated', user } : { status: 'unauthenticated' })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const kind = error instanceof ApiRequestError ? error.details.kind : 'unknown'
        setSession({
          status:
            kind === 'network' || kind === 'timeout' || kind === 'unavailable'
              ? 'unavailable'
              : 'unauthenticated'
        })
      })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const expire = (): void => {
      setSession((current) =>
        current.status === 'authenticated' ? { status: 'expired' } : current
      )
      useMonitoringStore.getState().resetSessionState()
      void window.parkingDesktop?.native?.setSessionState({ authenticated: false, role: null })
      void queryClient.cancelQueries({
        predicate: ({ queryKey }) => queryKey[0] === 'api' || queryKey[0] === 'management'
      })
      queryClient.removeQueries({
        predicate: ({ queryKey }) =>
          queryKey[0] === 'management' ||
          (queryKey[0] === 'api' && queryKey[1] !== 'config' && queryKey[2] !== 'connection')
      })
    }
    window.addEventListener('parking:session-expired', expire)
    return () => window.removeEventListener('parking:session-expired', expire)
  }, [queryClient])

  useEffect(() => {
    return window.parkingDesktop?.backend.onRealtime?.((message) => {
      const monitoring = useMonitoringStore.getState()
      if (message === 'operations-invalidate') {
        if (monitoring.autoRefresh)
          void queryClient.invalidateQueries({
            predicate: ({ queryKey }) => queryKey[0] === 'management' &&
              ['bookings', 'parkingReport', 'sessions', 'orders'].includes(String(queryKey[1]))
          }, { cancelRefetch: false })
      } else if (message !== 'invalidate') {
        monitoring.setRealtimeConnected(message === 'connected')
      } else if (monitoring.autoRefresh) {
        const affected = {
          predicate: ({ queryKey }: { queryKey: readonly unknown[] }) =>
            queryKey[0] === 'api' &&
            (queryKey[2] === 'occupancy' || queryKey[2] === 'deviceSummary' || queryKey[2] === 'devices')
        }
        void queryClient.cancelQueries(affected).then(() => queryClient.invalidateQueries(affected))
      }
    })
  }, [queryClient])

  async function logout(): Promise<void> {
    setSession({ status: 'unauthenticated' })
    useMonitoringStore.getState().resetSessionState()
    void window.parkingDesktop?.native?.setSessionState({ authenticated: false, role: null })
    await queryClient.cancelQueries({
      predicate: ({ queryKey }) => queryKey[0] === 'api' || queryKey[0] === 'management'
    })
    queryClient.removeQueries({
      predicate: ({ queryKey }) =>
        queryKey[0] === 'management' ||
        (queryKey[0] === 'api' && queryKey[1] !== 'config' && queryKey[2] !== 'connection')
    })
    try {
      await authService.logout()
    } catch {
      /* local logout remains authoritative */
    }
  }
  function updateUser(user: AuthenticatedUser): void {
    setSession((current) => (current.status === 'authenticated' ? { status: 'authenticated', user } : current))
  }

  return (
    <AuthContext.Provider value={{ session, submitLogin, updateUser, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
