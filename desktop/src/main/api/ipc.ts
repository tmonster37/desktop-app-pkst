import { app, session, type IpcMainEvent, type IpcMainInvokeEvent, type WebContents } from 'electron'
import { z } from 'zod'
import {
  backendSchemas,
  cardRequestListSchema,
  cardRequestSchema,
  csrfResponse,
  licensePlateItemSchema,
  licensePlateListSchema
} from '../../shared/apiContracts'
import {
  canSendLogin,
  isLicensePlate,
  isPasswordLength,
  isPhone,
  isUsername,
  normalizeLicensePlate,
  normalizeUsername
} from '../../shared/authContract'
import {
  apiOperations,
  type ApiOperation,
  type ApiResult,
  type ManagementAction
} from '../../shared/apiTypes'
import { createBackend } from './backend'
import { createHttpClient } from './client'
import { join } from 'node:path'
import { readServerSettings, writeServerSettings } from './serverSettings'
import { createLogin } from './login'
import { connectParkingRealtime } from './realtime'

const bookingItemSchema = z.object({
  id: z.guid(),
  ownerId: z.guid().optional(),
  slotId: z.guid().optional(),
  vehicleType: z.string().optional(),
  startAt: z.string(),
  endAt: z.string(),
  expiresAt: z.string().nullable().optional(),
  status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED', 'CHECKED_IN', 'COMPLETED'])
})
const bookingPage = z.object({ items: z.array(bookingItemSchema) })
const bookingAvailabilitySchema = z.array(
  z.object({
    id: z.guid(),
    code: z.string(),
    available: z.boolean()
  })
)
const cashReport = z.object({ days: z.array(z.object({
  date: z.string(), entries: z.number().int().nonnegative(), exits: z.number().int().nonnegative(),
  cashRevenueVnd: z.string().regex(/^\d+$/)
})) })
const parkingFee = z.object({
  sessionId: z.guid().optional(),
  amountVnd: z.string().regex(/^\d+$/),
  receiptId: z.guid().nullable(),
  paidAt: z.string().nullable().optional(),
  paymentMethod: z.string().nullable().optional(),
  qrOrderId: z.guid().nullable().optional(),
  qrStatus: z.string().nullable().optional(),
  qrPayload: z.string().nullable().optional(),
  checkoutUrl: z.string().nullable().optional(),
  qrExpiresAt: z.string().nullable().optional()
})
const parkingTariffSchema = z.object({
  id: z.guid(),
  lotId: z.guid(),
  vehicleType: z.enum(['CAR', 'MOTORCYCLE']),
  effectiveAt: z.string(),
  rateVnd: z.number().int().nonnegative(),
  unitMinutes: z.number().int().min(0).max(1440),
  graceMinutes: z.number().int().min(0).max(1440),
  capVnd: z.number().int().nonnegative()
})
const parkingTariffListSchema = z.object({
  lotId: z.guid(),
  lotCode: z.string(),
  items: z.array(parkingTariffSchema)
})

const resourcePaths = {
  bookings: '/admin/bookings',
  myBookings: '/bookings/me',
  bookingAvailability: '/parking/availability',
  parkingReport: '/admin/reports/parking',
  parkingFee: '/admin/parking/fee',
  parkingTariffs: '/admin/parking/tariffs',
  sessions: '/parking/sessions',
  scans: '/admin/access-events',
  cards: '/cards',
  users: '/admin/users',
  orders: '/renewal-orders',
  audit: '/admin/audit-logs',
  receipts: '/admin/payment-receipts',
  myLicensePlates: '/me/license-plates',
  cardRequests: '/card-requests'
} as const
const resourceSchemas = {
  bookings: bookingPage,
  myBookings: bookingPage,
  bookingAvailability: bookingAvailabilitySchema,
  parkingReport: cashReport,
  parkingFee,
  parkingTariffs: parkingTariffListSchema,
  sessions: backendSchemas.parkingSessions,
  scans: backendSchemas.scanLogs,
  cards: backendSchemas.cards,
  users: backendSchemas.users,
  orders: backendSchemas.transactions,
  audit: backendSchemas.systemLogs,
  receipts: backendSchemas.paymentReceipts,
  myLicensePlates: licensePlateListSchema,
  cardRequests: cardRequestListSchema
} as const
const queryKeys = {
  bookings: ['page', 'size'],
  myBookings: ['page', 'size'],
  bookingAvailability: ['lot', 'startAt', 'endAt'],
  parkingReport: ['from', 'to'],
  parkingFee: ['sessionId'],
  parkingTariffs: ['lot'],
  sessions: ['page', 'size', 'cardId', 'status', 'search', 'from', 'to', 'sort'],
  scans: ['page', 'size', 'uid', 'gate', 'decision', 'from', 'to', 'sort'],
  cards: ['page', 'size', 'ownerId', 'search', 'effectiveStatus', 'sort'],
  users: ['page', 'size', 'search', 'licensePlate', 'status', 'sort'],
  orders: ['page', 'size', 'cardId', 'status', 'applied', 'from', 'to', 'sort'],
  audit: ['page', 'size', 'entityType', 'entityId', 'from', 'to', 'sort'],
  receipts: ['page', 'size', 'orderId', 'processingStatus', 'from', 'to', 'sort'],
  myLicensePlates: ['search'],
  cardRequests: []
} as const
const identifier = z.guid()
const createCard = z.strictObject({ uid: z.string().min(1).max(64), ownerId: identifier })
const cardStatus = z.strictObject({
  id: identifier,
  status: z.enum(['ENABLED', 'BLOCKED']),
  reason: z.string().min(1).max(500)
})
const licensePlateText = z.string().transform(normalizeLicensePlate).refine(isLicensePlate)
const createUser = z.strictObject({
  username: z.string().min(1).max(100),
  initialPassword: z.string().min(1).max(200),
  fullName: z.string().min(1).max(200),
  phone: z.string().nullable(),
  licensePlates: z.array(licensePlateText).max(20).optional()
})
const updateUser = z.strictObject({
  id: identifier,
  fullName: z.string().min(1).max(200),
  phone: z.string().nullable(),
  status: z.enum(['ACTIVE', 'DISABLED']),
  licensePlates: z.array(licensePlateText).max(20).optional()
})
const createRenewalOrder = z.strictObject({
  cardId: identifier,
  packageId: identifier,
  idempotencyKey: identifier
})
const reconcileOrder = z
  .strictObject({
    id: identifier,
    acceptLatePayment: z.boolean(),
    reason: z.string().max(500).nullable()
  })
  .refine((value) => !value.acceptLatePayment || (value.reason !== null && value.reason.trim().length >= 10))
const simulatePayment = z.strictObject({
  id: identifier,
  scenario: z.enum(['SUCCESS', 'FAILURE', 'AMOUNT_MISMATCH', 'LATE', 'DUPLICATE']),
  admin: z.boolean()
})
const correctSession = z.strictObject({
  id: identifier,
  action: z.enum(['CLOSE', 'VOID_ENTRY', 'REOPEN']),
  reason: z.string().trim().min(10).max(500)
})
const createBooking = z.strictObject({
  slotId: identifier,
  vehicleType: z.enum(['CAR', 'MOTORCYCLE']),
  startAt: z.string().min(10).max(64),
  endAt: z.string().min(10).max(64),
  requestKey: identifier
})
const updateProfile = z.strictObject({
  fullName: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(20).nullable()
})
const changePassword = z.strictObject({
  currentPassword: z.string().min(1).max(72),
  newPassword: z.string().refine(isPasswordLength)
})

const registerRequest = z.strictObject({
  username: z.string().transform(normalizeUsername).refine(isUsername),
  password: z.string().refine(isPasswordLength),
  fullName: z.string().trim().min(1).max(100),
  phone: z.string().trim().min(7).max(20).refine(isPhone)
})

const addLicensePlate = z.strictObject({
  plateNumber: licensePlateText
})
const deleteLicensePlate = z.strictObject({
  id: identifier
})
const createCardRequest = z.strictObject({
  licensePlates: z.array(licensePlateText).max(20),
  packageId: identifier.nullable().optional(),
  idempotencyKey: identifier
})
const payCardRequest = z.strictObject({
  id: identifier,
  scenario: z.enum(['SUCCESS', 'FAILURE'])
})
const reconcileCardRequest = z.strictObject({
  id: identifier
})

const loginRequest = z.strictObject({
  username: z.string().transform(normalizeUsername).refine(isUsername),
  password: z.string().min(1)
})

const writeSchemas: Record<ManagementAction, z.ZodType> = {
  createCard,
  cardStatus,
  createUser,
  updateUser,
  createRenewalOrder,
  reconcileOrder,
  simulatePayment,
  correctSession,
  parkingAssess: z.strictObject({ id: identifier, vehicleType: z.enum(['CAR', 'MOTORCYCLE']) }),
  parkingCash: z.strictObject({ id: identifier, reason: z.string().trim().min(1).max(255) }),
  parkingQr: z.strictObject({ id: identifier }),
  parkingQrReconcile: z.strictObject({ id: identifier }),
  createParkingTariff: z.strictObject({
    lotId: identifier.optional(),
    vehicleType: z.enum(['CAR', 'MOTORCYCLE']),
    effectiveAt: z.string().min(10).max(64).optional(),
    rateVnd: z.number().int().min(0).max(1_000_000_000),
    unitMinutes: z.number().int().min(0).max(1440),
    graceMinutes: z.number().int().min(0).max(1440),
    capVnd: z.number().int().min(0).max(1_000_000_000),
    reason: z.string().trim().min(1).max(255)
  }),
  createBooking,
  confirmBooking: z.strictObject({ id: identifier }),
  cancelBooking: z.strictObject({ id: identifier }),
  updateProfile,
  changePassword,
  createParkingSlot: z.strictObject({
    code: z
      .string()
      .trim()
      .regex(/^S[1-9]\d*$/)
      .max(10)
      .optional()
  }),
  deleteParkingSlot: z.strictObject({
    code: z
      .string()
      .trim()
      .regex(/^S[1-9]\d*$/)
      .max(10)
  }),
  addLicensePlate,
  deleteLicensePlate,
  createCardRequest,
  payCardRequest,
  reconcileCardRequest
}

function buildWriteRequest(
  action: ManagementAction,
  value: Record<string, unknown>
): {
  path: string
  method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  headers?: Record<string, string>
  body?: unknown
  responseSchema: z.ZodType
  invalidateSession?: boolean
} {
  switch (action) {
    case 'createCard':
      return {
        path: '/admin/cards',
        method: 'POST',
        body: { uid: value.uid, ownerId: value.ownerId },
        responseSchema: backendSchemas.cards.shape.items.element
      }
    case 'cardStatus':
      return {
        path: `/admin/cards/${value.id}/status`,
        method: 'PATCH',
        body: { status: value.status, reason: value.reason },
        responseSchema: backendSchemas.cards.shape.items.element
      }
    case 'createUser':
      return {
        path: '/admin/users',
        method: 'POST',
        body: {
          username: value.username,
          initialPassword: value.initialPassword,
          fullName: value.fullName,
          phone: value.phone,
          ...(value.licensePlates !== undefined ? { licensePlates: value.licensePlates } : {})
        },
        responseSchema: backendSchemas.users.shape.items.element
      }
    case 'updateUser':
      return {
        path: `/admin/users/${value.id}`,
        method: 'PATCH',
        body: {
          fullName: value.fullName,
          phone: value.phone,
          status: value.status,
          ...(value.licensePlates !== undefined ? { licensePlates: value.licensePlates } : {})
        },
        responseSchema: backendSchemas.users.shape.items.element
      }
    case 'createRenewalOrder':
      return {
        path: `/cards/${value.cardId}/renewal-orders`,
        method: 'POST',
        headers: { 'Idempotency-Key': String(value.idempotencyKey) },
        body: { packageId: value.packageId },
        responseSchema: backendSchemas.transactions.shape.items.element
      }
    case 'reconcileOrder':
      return {
        path: `/renewal-orders/${value.id}/reconcile`,
        method: 'POST',
        body: { acceptLatePayment: value.acceptLatePayment, reason: value.reason },
        responseSchema: backendSchemas.transactions.shape.items.element
      }
    case 'simulatePayment':
      return {
        path: `${value.admin ? '/admin/dev' : ''}/renewal-orders/${value.id}/simulate-payment`,
        method: 'POST',
        body: { scenario: value.scenario },
        responseSchema: backendSchemas.transactions.shape.items.element
      }
    case 'parkingAssess':
      return {
        path: `/admin/parking/sessions/${value.id}/fee`,
        method: 'POST', body: { vehicleType: value.vehicleType }, responseSchema: parkingFee
      }
    case 'parkingCash':
      return {
        path: `/admin/parking/sessions/${value.id}/cash`,
        method: 'POST', body: { reason: value.reason }, responseSchema: parkingFee
      }
    case 'parkingQr':
      return {
        path: `/admin/parking/sessions/${value.id}/qr`,
        method: 'POST', body: {}, responseSchema: parkingFee
      }
    case 'parkingQrReconcile':
      return {
        path: `/admin/parking/sessions/${value.id}/qr/reconcile`,
        method: 'POST', body: {}, responseSchema: parkingFee
      }
    case 'createParkingTariff':
      return {
        path: '/admin/parking/tariffs',
        method: 'POST',
        body: {
          ...(value.lotId ? { lotId: value.lotId } : {}),
          vehicleType: value.vehicleType,
          ...(value.effectiveAt ? { effectiveAt: value.effectiveAt } : {}),
          rateVnd: value.rateVnd,
          unitMinutes: value.unitMinutes,
          graceMinutes: value.graceMinutes,
          capVnd: value.capVnd,
          reason: value.reason
        },
        responseSchema: parkingTariffSchema
      }
    case 'createBooking':
      return {
        path: '/bookings',
        method: 'POST',
        body: {
          slotId: value.slotId,
          vehicleType: value.vehicleType,
          startAt: value.startAt,
          endAt: value.endAt,
          requestKey: value.requestKey
        },
        responseSchema: bookingItemSchema
      }
    case 'confirmBooking':
      return {
        path: `/bookings/${value.id}/confirm`,
        method: 'POST',
        body: {},
        responseSchema: bookingItemSchema
      }
    case 'cancelBooking':
      return {
        path: `/bookings/${value.id}/cancel`,
        method: 'POST',
        body: {},
        responseSchema: bookingItemSchema
      }
    case 'correctSession':
      return {
        path: `/admin/parking/sessions/${value.id}/corrections`,
        method: 'POST',
        body: { action: value.action, reason: value.reason },
        responseSchema: backendSchemas.parkingSessions.shape.items.element
      }
    case 'updateProfile':
      return {
        path: '/me',
        method: 'PATCH',
        body: { fullName: value.fullName, phone: value.phone },
        responseSchema: backendSchemas.currentUser
      }
    case 'changePassword':
      return {
        path: '/me/password',
        method: 'PUT',
        body: { currentPassword: value.currentPassword, newPassword: value.newPassword },
        responseSchema: z.null(),
        invalidateSession: true
      }
    case 'createParkingSlot':
      return {
        path: '/admin/parking/slots',
        method: 'POST',
        body: value.code ? { code: value.code } : {},
        responseSchema: backendSchemas.occupancy
      }
    case 'deleteParkingSlot':
      return {
        path: `/admin/parking/slots/${encodeURIComponent(String(value.code))}`,
        method: 'DELETE',
        body: undefined,
        responseSchema: backendSchemas.occupancy
      }
    case 'addLicensePlate':
      return {
        path: '/me/license-plates',
        method: 'POST',
        body: { plateNumber: value.plateNumber },
        responseSchema: licensePlateItemSchema
      }
    case 'deleteLicensePlate':
      return {
        path: `/me/license-plates/${value.id}`,
        method: 'DELETE',
        responseSchema: z.null()
      }
    case 'createCardRequest':
      return {
        path: '/card-requests',
        method: 'POST',
        headers: { 'Idempotency-Key': String(value.idempotencyKey) },
        body: {
          licensePlates: value.licensePlates,
          ...(value.packageId ? { packageId: value.packageId } : {})
        },
        responseSchema: cardRequestSchema
      }
    case 'payCardRequest':
      return {
        path: `/card-requests/${value.id}/pay`,
        method: 'POST',
        body: { scenario: value.scenario },
        responseSchema: cardRequestSchema
      }
    case 'reconcileCardRequest':
      return {
        path: `/card-requests/${value.id}/reconcile`,
        method: 'POST',
        body: {},
        responseSchema: cardRequestSchema
      }
  }
}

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
  const settingsPath = join(app.getPath('userData'), 'server-settings.json')
  const config = readServerSettings(settingsPath, {
    url: process.env.PARKING_API_BASE_URL ??
      (import.meta.env.DEV ? import.meta.env.MAIN_VITE_API_BASE_URL : undefined),
    timeout: process.env.PARKING_API_TIMEOUT ??
      (import.meta.env.DEV ? import.meta.env.MAIN_VITE_API_TIMEOUT : undefined)
  }, import.meta.env.DEV)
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
  let stopRealtime: (() => void) | undefined
  let stopOperations: (() => void) | undefined

  function startRealtime(): void {
    if (stopRealtime || config.state !== 'configured') return
    stopRealtime = connectParkingRealtime(config.baseUrl, backendSession, (message) => {
      if (!contents.isDestroyed()) contents.send('backend:realtime', message)
    })
    stopOperations = connectParkingRealtime(config.baseUrl, backendSession, (message) => {
      if (message === 'invalidate' && !contents.isDestroyed())
        contents.send('backend:realtime', 'operations-invalidate')
    }, true)
  }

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

  contents.ipc.handle('backend:save-server-config', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [url, timeout] = args
    if (args.length !== 2 || typeof url !== 'string' || url.length > 2048 ||
        typeof timeout !== 'string' || timeout.length > 6 || config.managedByEnvironment ||
        authenticated || loginPending || logoutPending) return false
    try {
      if (!writeServerSettings(settingsPath, url, timeout)) return false
      logoutPending = true
      resetAuthentication()
      await Promise.allSettled([
        backendSession.clearStorageData({ storages: ['cookies'] }),
        probeSession.clearStorageData({ storages: ['cookies'] })
      ])
      setTimeout(() => app.quit(), 300)
      return true
    } catch {
      return false
    }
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

  contents.ipc.handle('backend:get-order', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [id, requestId] = args
    if (args.length !== 2 || !isRequestId(requestId)) {
      throw new Error('Invalid order request')
    }
    const parsedId = identifier.safeParse(id)
    if (!parsedId.success) return { ok: false, error: { kind: 'invalid-request' } }
    if (!authenticated) return { ok: false, error: { kind: 'unauthorized', code: 'AUTH_REQUIRED' } }
    const requestGeneration = generation
    const result = await run(requestId, (signal) =>
      send(`/api/v1/renewal-orders/${parsedId.data}`, { signal })
    )
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok) {
      if (result.error.kind === 'unauthorized') resetAuthentication()
      return result
    }
    const parsed = backendSchemas.transactions.shape.items.element.safeParse(result.data)
    return parsed.success
      ? { ...result, data: parsed.data }
      : { ok: false, error: { kind: 'invalid-response' } }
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
      !Object.hasOwn(writeSchemas, action)
    )
      throw new Error('Invalid management write')
    if (!authenticated) return { ok: false, error: { kind: 'unauthorized' } }
    const typedAction = action as ManagementAction
    const parsed = writeSchemas[typedAction].safeParse(payload)
    if (!parsed.success || Buffer.byteLength(JSON.stringify(parsed.data)) > 65_536)
      return { ok: false, error: { kind: 'invalid-request' } }
    const spec = buildWriteRequest(typedAction, parsed.data as Record<string, unknown>)
    const requestGeneration = generation
    const result = await run(requestId, async (signal) => {
      const token = await send('/api/v1/auth/csrf', { signal })
      if (!token.ok) return token
      const csrf = csrfResponse.safeParse(token.data)
      if (!csrf.success) return { ok: false as const, error: { kind: 'invalid-response' as const } }
      return send('/api/v1' + spec.path, {
        method: spec.method,
        headers: spec.headers,
        body: spec.body,
        csrf: csrf.data,
        signal
      })
    })
    if (requestGeneration !== generation) return { ok: false, error: { kind: 'cancelled' } }
    if (!result.ok) {
      if (result.error.kind === 'unauthorized') resetAuthentication()
      return result
    }
    const response = spec.responseSchema.safeParse(result.data)
    if (!response.success) return { ok: false, error: { kind: 'invalid-response' } }
    if (spec.invalidateSession) {
      resetAuthentication()
      await backendSession.clearStorageData({ storages: ['cookies'] })
    }
    return { ...result, data: response.data }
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
    if (result.ok) {
      authenticated = true
      startRealtime()
    }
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
        if (authenticated) startRealtime()
        return result
      })
    } finally {
      loginPending = false
    }
  })

  contents.ipc.handle('backend:register', async (event, ...args: unknown[]) => {
    assertTrustedSender(event)
    const [payload, requestId] = args
    if (args.length !== 2 || !isRequestId(requestId)) throw new Error('Invalid register request')
    const parsed = registerRequest.safeParse(payload)
    if (!parsed.success || Buffer.byteLength(JSON.stringify(parsed.data)) > 65_536) {
      return { ok: false, error: { kind: 'invalid-request' } }
    }
    if (config.state !== 'configured' || !canSendLogin(config.baseUrl)) {
      return { ok: false, error: { kind: 'configuration' } }
    }
    if (loginPending || logoutPending || authenticated) {
      return { ok: false, error: { kind: 'conflict', code: 'ALREADY_AUTHENTICATED' } }
    }

    return run(requestId, async (signal) => {
      await backendSession.clearStorageData({ storages: ['cookies'] })
      const preflight = await send('/api/v1/auth/csrf', { signal })
      if (!preflight.ok) return preflight
      const csrf = csrfResponse.safeParse(preflight.data)
      if (!csrf.success) {
        return { ok: false, error: { kind: 'invalid-response', httpStatus: preflight.httpStatus } }
      }
      const result = await send('/api/v1/auth/register', {
        method: 'POST',
        csrf: csrf.data,
        body: parsed.data,
        signal
      })
      if (!result.ok) return result
      const created = backendSchemas.currentUser.safeParse(result.data)
      if (!created.success) {
        return { ok: false, error: { kind: 'invalid-response', httpStatus: result.httpStatus } }
      }
      return { ...result, data: created.data }
    })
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
    stopRealtime?.()
    stopRealtime = undefined
    stopOperations?.()
    stopOperations = undefined
    authenticated = false
    for (const controller of pending.values()) controller.abort()
  }
  contents.on('did-start-navigation', (event) => {
    if (event.isMainFrame && !event.isSameDocument) resetAuthentication()
  })
  contents.once('destroyed', resetAuthentication)
}
