import type { BackendData } from './apiContracts'
import type { AuthenticatedUser, LoginRequest, RegisterRequest } from './authContract'

export const apiOperations = [
  'probe',
  'currentUser',
  'occupancy',
  'parkingSessions',
  'cards',
  'activeCardCount',
  'users',
  'deviceSummary',
  'devices',
  'transactions',
  'renewalPackages',
  'scanLogs',
  'systemLogs',
  'paymentReceipts'
] as const

export type ApiOperation = (typeof apiOperations)[number]

export type ApiErrorKind =
  | 'configuration'
  | 'network'
  | 'timeout'
  | 'cancelled'
  | 'invalid-request'
  | 'unauthorized'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'rate-limited'
  | 'server'
  | 'unavailable'
  | 'invalid-response'
  | 'unknown'

export type ApiErrorInfo = {
  kind: ApiErrorKind
  httpStatus?: number
  code?: string
  retryAfterMs?: number
}
export type ApiResult<T> =
  { ok: true; data: T; httpStatus: number } | { ok: false; error: ApiErrorInfo }

export type ApiConfig = (
  | { state: 'configured'; baseUrl: string; timeoutMs: number }
  | { state: 'missing' | 'invalid'; baseUrl: null; timeoutMs: number }
) & { managedByEnvironment?: true }

export type BackendCheck =
  | { ok: true; httpStatus: number; checkedAt: number; durationMs: number }
  | { ok: false; error: ApiErrorInfo; checkedAt: number; durationMs: number }

export type RealtimeMessage = 'connected' | 'disconnected' | 'invalidate' | 'operations-invalidate'

export type BackendBridge = {
  onRealtime(handler: (message: RealtimeMessage) => void): () => void
  getConfig(): Promise<ApiConfig>
  saveServerConfig(url: string, timeout: string): Promise<boolean>
  restore(requestId: string): Promise<ApiResult<AuthenticatedUser | null>>
  logout(): Promise<ApiResult<null>>
  read<K extends ApiOperation>(operation: K, requestId: string): Promise<ApiResult<BackendData[K]>>
  getOrder(id: string, requestId: string): Promise<ApiResult<BackendData['transactions']['items'][number]>>
  managementRead(
    resource: ManagementResource,
    query: ManagementQuery,
    requestId: string
  ): Promise<ApiResult<unknown>>
  managementWrite(
    action: ManagementAction,
    payload: unknown,
    requestId: string
  ): Promise<ApiResult<unknown>>
  login(credentials: LoginRequest, requestId: string): Promise<ApiResult<AuthenticatedUser>>
  register(payload: RegisterRequest, requestId: string): Promise<ApiResult<AuthenticatedUser>>
  cancel(requestId: string): void
}

export type ManagementResource =
  | 'sessions'
  | 'scans'
  | 'cards'
  | 'users'
  | 'orders'
  | 'audit'
  | 'receipts'
  | 'bookings'
  | 'myBookings'
  | 'bookingAvailability'
  | 'parkingReport'
  | 'parkingFee'
  | 'parkingTariffs'
  | 'myLicensePlates'
  | 'cardRequests'
export type ManagementQuery = Record<string, string | number | undefined>
export type ManagementAction =
  | 'createCard'
  | 'cardStatus'
  | 'createUser'
  | 'updateUser'
  | 'createRenewalOrder'
  | 'reconcileOrder'
  | 'simulatePayment'
  | 'correctSession'
  | 'parkingAssess'
  | 'parkingCash'
  | 'parkingQr'
  | 'parkingQrReconcile'
  | 'createParkingTariff'
  | 'createBooking'
  | 'confirmBooking'
  | 'cancelBooking'
  | 'updateProfile'
  | 'changePassword'
  | 'createParkingSlot'
  | 'deleteParkingSlot'
  | 'addLicensePlate'
  | 'deleteLicensePlate'
  | 'createCardRequest'
  | 'payCardRequest'
  | 'reconcileCardRequest'
