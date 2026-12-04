import { useEffect, useRef, type Dispatch, type SetStateAction } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ApiErrorInfo } from '../../../shared/apiTypes'
import type { LoginRequest } from '../../../shared/authContract'
import { ApiRequestError, authService } from '../api/services'
import type { SessionState } from './authStore'

export function useLogin(
  session: SessionState,
  setSession: Dispatch<SetStateAction<SessionState>>
): (credentials: LoginRequest) => boolean {
  const queryClient = useQueryClient()
  const controller = useRef<AbortController | null>(null)
  const draft = useRef<LoginRequest | null>(null)
  const { mutateAsync, reset } = useMutation({
    mutationKey: ['auth', 'login'],
    gcTime: 0,
    networkMode: 'always',
    retry: false,
    mutationFn: async () => {
      const credentials = draft.current
      draft.current = null
      const signal = controller.current?.signal
      if (!credentials || !signal || signal.aborted) {
        throw new ApiRequestError({ kind: 'cancelled' })
      }
      return authService.login(credentials, signal)
    }
  })

  useEffect(
    () => () => {
      controller.current?.abort()
      controller.current = null
      draft.current = null
    },
    []
  )

  function submit(credentials: LoginRequest): boolean {
    if (controller.current || session.status === 'authenticated') return false
    const attempt = new AbortController()
    controller.current = attempt
    draft.current = credentials
    setSession({ status: 'authenticating' })

    void mutateAsync()
      .then((user) => {
        if (attempt.signal.aborted) return
        queryClient.removeQueries({
          predicate: ({ queryKey }) =>
            queryKey[0] === 'api' && queryKey[1] !== 'config' && queryKey[2] !== 'connection'
        })
        setSession({ status: 'authenticated', user })
      })
      .catch((error: unknown) => {
        if (attempt.signal.aborted) return
        const details: ApiErrorInfo =
          error instanceof ApiRequestError ? error.details : { kind: 'unknown' }
        setSession({ status: 'error', error: details })
      })
      .finally(() => {
        if (controller.current !== attempt) return
        controller.current = null
        draft.current = null
        reset()
      })
    return true
  }

  return submit
}
