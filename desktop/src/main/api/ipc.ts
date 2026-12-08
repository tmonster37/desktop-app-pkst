import { session, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { z } from 'zod'
import { backendSchemas, csrfResponse } from '../../shared/apiContracts'
import { canSendLogin, isUsername, normalizeUsername } from '../../shared/authContract'
import { apiOperations, type ApiOperation, type ApiResult } from '../../shared/apiTypes'
import { createBackend } from './backend'
import { createHttpClient } from './client'
import { readApiConfig } from './config'
import { createLogin } from './login'

const resourcePaths = {
  sessions: '/parking/sessions',
  scans: '/admin/access-events',
  cards: '/cards',
  users: '/admin/users',
  orders: '/renewal-orders',
  audit: '/admin/audit-logs',
  receipts: '/admin/payment-receipts'
} as const
const resourceSchemas = {
  sessions: backendSchemas.parkingSessions,
  scans: backendSchemas.scanLogs,
  cards: backendSchemas.cards,
  users: backendSchemas.users,
  orders: backendSchemas.transactions,
  audit: backendSchemas.systemLogs,
  receipts: backendSchemas.paymentReceipts
} as const
const queryKeys = {
  sessions: ['page', 'size', 'cardId', 'status', 'from', 'to', 'sort'],
  scans: ['page', 'size', 'uid', 'gate', 'decision', 'from', 'to', 'sort'],
  cards: ['page', 'size', 'ownerId', 'search', 'effectiveStatus', 'sort'],
  users: ['page', 'size', 'search', 'status', 'sort'],
  orders: ['page', 'size', 'cardId', 'status', 'applied', 'from', 'to', 'sort'],
  audit: ['page', 'size', 'entityType', 'entityId', 'from', 'to', 'sort'],
  receipts: ['page', 'size', 'orderId', 'processingStatus', 'from', 'to', 'sort']
} as const
const identifier = z.guid()
const createCard = z.strictObject({ uid: z.string().min(1).max(64), ownerId: identifier })
const cardStatus = z.strictObject({
  id: identifier,
  status: z.enum(['ENABLED', 'BLOCKED']),
  reason: z.string().min(1).max(500)
})
const createUser = z.strictObject({
  username: z.string().min(1).max(100),
  initialPassword: z.string().min(1).max(200),
  fullName: z.string().min(1).max(200),
  phone: z.string().nullable()
})
const updateUser = z.strictObject({
  id: identifier,
  fullName: z.string().min(1).max(200),
  phone: z.string().nullable(),
  status: z.enum(['ACTIVE', 'DISABLED'])
})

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

  contents.ipc.handle('backend:management-read', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [resource, query, requestId] = args
    if (
      args.length !== 3 ||
      typeof resource !== 'string' ||
      !Object.hasOwn(resourcePaths, resource) ||
      !isRequestId(requestId) ||
      !query ||
      typeof query !== 'object' ||
      Array.isArray(query)
    )
      throw new Error('Invalid management request')
    if (!authenticated) return { ok: false, error: { kind: 'unauthorized' } }
    const key = resource as keyof typeof resourcePaths
    const entries = Object.entries(query)
    if (
      entries.length > 8 ||
      entries.some(
        ([name, value]) =>
          !queryKeys[key].includes(name as never) ||
          (typeof value !== 'string' && typeof value !== 'number') ||
          String(value).length > 100
      )
    )
      return { ok: false, error: { kind: 'invalid-request' } }
    const params = new URLSearchParams(entries.map(([name, value]) => [name, String(value)]))
    const requestGeneration = generation
    const result = await run(requestId, (signal) =>
      send('/api/v1' + resourcePaths[key] + '?' + params, { signal })
    )
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok) {
      if (result.error.kind === 'unauthorized') resetAuthentication()
      return result
    }
    const parsed = resourceSchemas[key].safeParse(result.data)
    return parsed.success
      ? { ...result, data: parsed.data }
      : { ok: false, error: { kind: 'invalid-response' } }
  })

  contents.ipc.handle('backend:management-write', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [action, payload, requestId] = args
    if (
      args.length !== 3 ||
      !isRequestId(requestId) ||
      typeof action !== 'string' ||
      !['createCard', 'cardStatus', 'createUser', 'updateUser'].includes(action)
    )
      throw new Error('Invalid management write')
    if (!authenticated) return { ok: false, error: { kind: 'unauthorized' } }
    const schema =
      action === 'createCard'
        ? createCard
        : action === 'cardStatus'
          ? cardStatus
          : action === 'createUser'
            ? createUser
            : updateUser
    const parsed = schema.safeParse(payload)
    if (!parsed.success || Buffer.byteLength(JSON.stringify(parsed.data)) > 65_536)
      return { ok: false, error: { kind: 'invalid-request' } }
    const value = parsed.data as Record<string, unknown>
    const path =
      action === 'createCard'
        ? '/admin/cards'
        : action === 'cardStatus'
          ? `/admin/cards/${value.id}/status`
          : action === 'createUser'
            ? '/admin/users'
            : `/admin/users/${value.id}`
    const method = action.startsWith('create') ? 'POST' : 'PATCH'
    const body = { ...value }
    delete body.id
    const requestGeneration = generation
    const result = await run(requestId, async (signal) => {
      const token = await send('/api/v1/auth/csrf', { signal })
      if (!token.ok) return token
      const csrf = csrfResponse.safeParse(token.data)
      if (!csrf.success) return { ok: false as const, error: { kind: 'invalid-response' as const } }
      return send('/api/v1' + path, { method, body, csrf: csrf.data, signal })
    })
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok) {
      if (result.error.kind === 'unauthorized') resetAuthentication()
      return result
    }
    const responseSchema =
      action.includes('Card') || action === 'cardStatus'
        ? backendSchemas.cards.shape.items.element
        : backendSchemas.users.shape.items.element
    const response = responseSchema.safeParse(result.data)
    return response.success
      ? { ...result, data: response.data }
      : { ok: false, error: { kind: 'invalid-response' } }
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
