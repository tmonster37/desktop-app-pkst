import type { DefaultOptions } from '@tanstack/react-query'
import { ApiRequestError } from './services'

export const queryDefaults = {
  queries: {
    staleTime: 30_000,
    gcTime: 300_000,
    retry: (count, error: Error) =>
      count === 0 &&
      error instanceof ApiRequestError &&
      (error.details.kind === 'network' ||
        error.details.kind === 'timeout' ||
        error.details.kind === 'unavailable'),
    refetchOnWindowFocus: false,
    refetchOnReconnect: true
  },
  mutations: { retry: false }
} satisfies DefaultOptions
