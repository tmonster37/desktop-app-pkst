import type {
  ApiOperation,
  ApiErrorInfo,
  ApiResult,
  BackendCheck,
  ManagementResource,
  ManagementQuery,
  ManagementAction
} from '../../../shared/apiTypes'
import type { BackendData } from '../../../shared/apiContracts'
import type {
  AuthenticatedUser,
  LoginRequest,
  RegisterRequest
} from '../../../shared/authContract'

export class ApiRequestError extends Error {
  readonly details: ApiErrorInfo

  constructor(details: ApiErrorInfo) {
    super(details.kind)
    this.name = 'ApiRequestError'
    this.details = details
  }
}

export function unconfirmedWriteMessage(error: unknown): string | undefined {
  if (
    error instanceof ApiRequestError &&
    ['network', 'timeout', 'unavailable', 'server', 'invalid-response', 'unknown'].includes(
      error.details.kind
    )
  ) {
    return 'Chưa xác định kết quả trên máy chủ. Kiểm tra dữ liệu mới nhất trước khi gửi lại.'
  }
  return undefined
}

async function invoke<T>(
  run: (requestId: string) => Promise<ApiResult<T>>,
  signal?: AbortSignal
): Promise<{ ok: true; data: T; httpStatus: number }> {
  if (signal?.aborted) throw new ApiRequestError({ kind: 'cancelled' })
  const requestId = crypto.randomUUID()
  const bridge = window.parkingDesktop.backend
  const cancel = (): void => bridge.cancel(requestId)
  signal?.addEventListener('abort', cancel, { once: true })
  try {
    const result = await run(requestId).catch(() => {
      throw new ApiRequestError({ kind: 'unknown' })
    })
    if (signal?.aborted) throw new ApiRequestError({ kind: 'cancelled' })
    if (!result.ok) {
      if (result.error.kind === 'unauthorized' && result.error.code !== 'INVALID_CREDENTIALS') {
        window.dispatchEvent(new Event('parking:session-expired'))
      }
      throw new ApiRequestError(result.error)
    }
    return result
  } finally {
    signal?.removeEventListener('abort', cancel)
  }
}

function read<K extends ApiOperation>(
  operation: K,
  signal?: AbortSignal
): Promise<{
  ok: true
  data: BackendData[K]
  httpStatus: number
}> {
  return invoke((requestId) => window.parkingDesktop.backend.read(operation, requestId), signal)
}

function service<K extends ApiOperation>(operation: K) {
  return async (signal?: AbortSignal): Promise<BackendData[K]> =>
    (await read(operation, signal)).data
}

export const authService = {
  currentUser: service('currentUser'),
  restore: async (signal?: AbortSignal): Promise<AuthenticatedUser | null> =>
    (await invoke((requestId) => window.parkingDesktop.backend.restore(requestId), signal)).data,
  logout: async (): Promise<void> => {
    const result = await window.parkingDesktop.backend.logout()
    if (!result.ok) throw new ApiRequestError(result.error)
  },
  login: async (credentials: LoginRequest, signal?: AbortSignal): Promise<AuthenticatedUser> =>
    (
      await invoke(
        (requestId) => window.parkingDesktop.backend.login(credentials, requestId),
        signal
      )
    ).data,
  register: async (payload: RegisterRequest, signal?: AbortSignal): Promise<AuthenticatedUser> =>
    (
      await invoke(
        (requestId) => window.parkingDesktop.backend.register(payload, requestId),
        signal
      )
    ).data
}
export const parkingService = {
  occupancy: service('occupancy'),
  sessions: service('parkingSessions')
}
export const cardService = { list: service('cards'), activeCount: service('activeCardCount') }
export const userService = { list: service('users') }
export const deviceService = { summary: service('deviceSummary'), list: service('devices') }
export const transactionService = {
  list: service('transactions'),
  receipts: service('paymentReceipts'),
  packages: service('renewalPackages'),
  getOrder: async (
    id: string,
    signal?: AbortSignal
  ): Promise<BackendData['transactions']['items'][number]> =>
    (await invoke((requestId) => window.parkingDesktop.backend.getOrder(id, requestId), signal))
      .data
}
export const logService = { scans: service('scanLogs'), audit: service('systemLogs') }

export async function managementRead<T>(
  resource: ManagementResource,
  query: ManagementQuery,
  signal?: AbortSignal
): Promise<T> {
  return (
    await invoke(
      (requestId) => window.parkingDesktop.backend.managementRead(resource, query, requestId),
      signal
    )
  ).data as T
}

export async function managementWrite<T>(action: ManagementAction, payload: unknown): Promise<T> {
  return (
    await invoke((requestId) =>
      window.parkingDesktop.backend.managementWrite(action, payload, requestId)
    )
  ).data as T
}

export async function checkConnection(signal?: AbortSignal): Promise<BackendCheck> {
  const started = performance.now()
  const meta = (): { checkedAt: number; durationMs: number } => ({
    checkedAt: Date.now(),
    durationMs: Math.round(performance.now() - started)
  })
  try {
    const { httpStatus } = await read('probe', signal)
    return { ok: true, httpStatus, ...meta() }
  } catch (error) {
    const details: ApiErrorInfo =
      error instanceof ApiRequestError ? error.details : { kind: 'unknown' }
    return { ok: false, error: details, ...meta() }
  }
}
