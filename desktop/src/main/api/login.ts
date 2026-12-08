import { backendSchemas, csrfResponse } from '../../shared/apiContracts'
import type { AuthenticatedUser, LoginRequest } from '../../shared/authContract'
import type { ApiResult } from '../../shared/apiTypes'
import { createBackend } from './backend'
import type { createHttpClient } from './client'

export function createLogin(
  send: ReturnType<typeof createHttpClient>,
  clearSession: () => Promise<void>
): (credentials: LoginRequest, signal?: AbortSignal) => Promise<ApiResult<AuthenticatedUser>> {
  const read = createBackend(send)
  return async (credentials, signal) => {
    let verified = false
    try {
      await clearSession()
      const preflight = await send('/api/v1/auth/csrf', { signal })
      if (!preflight.ok) return preflight
      const csrf = csrfResponse.safeParse(preflight.data)
      if (!csrf.success) {
        return { ok: false, error: { kind: 'invalid-response', httpStatus: preflight.httpStatus } }
      }

      const result = await send('/api/v1/auth/login', {
        method: 'POST',
        csrf: csrf.data,
        body: credentials,
        signal
      })
      if (!result.ok) return result
      const user = backendSchemas.currentUser.safeParse(result.data)
      if (
        !user.success ||
        user.data.status !== 'ACTIVE' ||
        user.data.username !== credentials.username
      ) {
        return { ok: false, error: { kind: 'invalid-response', httpStatus: result.httpStatus } }
      }

      const current = await read('currentUser', signal)
      if (!current.ok) return current
      if (
        current.data.id !== user.data.id ||
        current.data.username !== user.data.username ||
        current.data.role !== user.data.role ||
        current.data.status !== 'ACTIVE'
      ) {
        return { ok: false, error: { kind: 'invalid-response', httpStatus: current.httpStatus } }
      }
      if (signal?.aborted) return { ok: false, error: { kind: 'cancelled' } }
      verified = true
      return current
    } finally {
      if (!verified) await clearSession()
    }
  }
}
