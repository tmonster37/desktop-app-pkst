import { session, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { z } from 'zod'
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
  let authenticated = false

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
    const result = await run(requestId, (signal) => read(operation, signal))
    if (!result.ok && result.error.kind === 'unauthorized') authenticated = false
    return result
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
    if (loginPending || authenticated) return { ok: false, error: { kind: 'conflict' } }

    loginPending = true
    try {
      return await run(requestId, async (signal) => {
        const result = await login(parsed.data, signal)
        authenticated = result.ok && !signal.aborted
        return signal.aborted ? { ok: false, error: { kind: 'cancelled' } } : result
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
    authenticated = false
    for (const controller of pending.values()) controller.abort()
  }
  contents.on('did-start-navigation', (event) => {
    if (event.isMainFrame && !event.isSameDocument) resetAuthentication()
  })
  contents.once('destroyed', resetAuthentication)
}
