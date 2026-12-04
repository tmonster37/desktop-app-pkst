import { session, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { z } from 'zod'
import { csrfResponse } from '../../shared/apiContracts'
import { canSendLogin, isUsername, normalizeUsername } from '../../shared/authContract'
import { apiOperations, type ApiOperation, type ApiResult } from '../../shared/apiTypes'
import { createBackend } from './backend'
import { createHttpClient } from './client'
import { readApiConfig } from './config'
import { createLogin } from './login'

const loginRequest = z.strictObject({
  username: z.string().transform(normalizeUsername).refine(isUsername),
  password: z.string().min(1)
})

function isOperation(value: unknown): value is ApiOperation {
  return apiOperations.some((operation) => value === operation)
}

function isRequestId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value)
}

export function attachBackendIpc(
  contents: WebContents,
  assertTrustedSender: (event: IpcMainEvent | IpcMainInvokeEvent) => void
): void {
  const config = readApiConfig(
    process.env.PARKING_API_BASE_URL ?? import.meta.env.MAIN_VITE_API_BASE_URL ?? '',
    process.env.PARKING_API_TIMEOUT ?? import.meta.env.MAIN_VITE_API_TIMEOUT ?? '',
    import.meta.env.DEV
  )
  const backendSession = session.fromPartition('parking-api')
  const probeSession = session.fromPartition('parking-probe')
  const send = createHttpClient(config, (input, init) => backendSession.fetch(input, init))
  const read = createBackend(send)
  const probe = createBackend(
    createHttpClient(config, (input, init) => probeSession.fetch(input, init))
  )
  const login = createLogin(send, () => backendSession.clearStorageData({ storages: ['cookies'] }))
  const pending = new Map<string, AbortController>()
  let loginPending = false
  let logoutPending = false
  let authenticated = false
  let generation = 0

  async function run<T>(
    id: string,
    operation: (signal: AbortSignal) => Promise<ApiResult<T>>
  ): Promise<ApiResult<T>> {
    if (pending.has(id) || pending.size >= 16) throw new Error('Invalid backend request')
    const controller = new AbortController()
    pending.set(id, controller)
    try {
      return await operation(controller.signal)
    } finally {
      pending.delete(id)
    }
  }

  contents.ipc.handle('backend:get-config', (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    return config
  })

  contents.ipc.handle('backend:read', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [operation, requestId] = args
    if (args.length !== 2 || !isOperation(operation) || !isRequestId(requestId)) {
      throw new Error('Invalid backend request')
    }
    if (operation === 'probe') return run(requestId, (signal) => probe('probe', signal))
    if (!authenticated) return { ok: false, error: { kind: 'unauthorized', code: 'AUTH_REQUIRED' } }
    const requestGeneration = generation
    const result = await run(requestId, (signal) => read(operation, signal))
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok && result.error.kind === 'unauthorized') resetAuthentication()
    return result
  })

  contents.ipc.handle('backend:restore', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [requestId] = args
    if (args.length !== 1 || !isRequestId(requestId)) throw new Error('Invalid restore request')
    if (authenticated || loginPending || logoutPending)
      return { ok: false, error: { kind: 'conflict' } }
    const requestGeneration = generation
    const result = await run(requestId, (signal) => read('currentUser', signal))
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok && result.error.kind === 'unauthorized')
      return { ok: true, data: null, httpStatus: 200 }
    if (result.ok && result.data.status !== 'ACTIVE') {
      return { ok: false, error: { kind: 'unauthorized' } }
    }
    if (result.ok) authenticated = true
    return result
  })

  contents.ipc.handle('backend:logout', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    if (args.length !== 0) throw new Error('Unexpected arguments')
    if (logoutPending) return { ok: false, error: { kind: 'conflict' } }
    logoutPending = true
    const wasAuthenticated = authenticated
    resetAuthentication()
    try {
      let result: ApiResult<null> = { ok: true, data: null, httpStatus: 204 }
      if (wasAuthenticated) {
        const csrfResult = await send('/api/v1/auth/csrf')
        if (!csrfResult.ok) result = csrfResult
        else {
          const csrf = csrfResponse.safeParse(csrfResult.data)
          result = csrf.success
            ? ((await send('/api/v1/auth/logout', {
                method: 'POST',
                csrf: csrf.data
              })) as ApiResult<null>)
            : { ok: false, error: { kind: 'invalid-response' } }
        }
      }
      await backendSession.clearStorageData({ storages: ['cookies'] })
      return result
    } finally {
      logoutPending = false
    }
  })

  contents.ipc.handle('backend:login', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [credentials, requestId] = args
    if (args.length !== 2 || !isRequestId(requestId)) throw new Error('Invalid login request')
    const parsed = loginRequest.safeParse(credentials)
    if (!parsed.success || Buffer.byteLength(JSON.stringify(parsed.data)) > 65_536) {
      return { ok: false, error: { kind: 'invalid-request' } }
    }
    if (config.state !== 'configured' || !canSendLogin(config.baseUrl)) {
      return { ok: false, error: { kind: 'configuration' } }
    }
    if (loginPending || logoutPending || authenticated)
      return { ok: false, error: { kind: 'conflict' } }

    loginPending = true
    const requestGeneration = generation
    try {
      return await run(requestId, async (signal) => {
        const result = await login(parsed.data, signal)
        if (requestGeneration !== generation || signal.aborted) {
          return { ok: false, error: { kind: 'cancelled' } }
        }
        authenticated = result.ok
        return result
      })
    } finally {
      loginPending = false
    }
  })

  contents.ipc.on('backend:cancel', (event, ...args: unknown[]) => {
    const [requestId] = args
    try {
      assertTrustedSender(event)
    } catch {
      return
    }
    if (args.length === 1 && isRequestId(requestId)) pending.get(requestId)?.abort()
  })

  function resetAuthentication(): void {
    generation++
    authenticated = false
    for (const controller of pending.values()) controller.abort()
  }
  contents.on('did-start-navigation', (event) => {
    if (event.isMainFrame && !event.isSameDocument) resetAuthentication()
  })
  contents.once('destroyed', resetAuthentication)
}
