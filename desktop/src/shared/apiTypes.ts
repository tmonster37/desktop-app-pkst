import type { BackendData } from './apiContracts'
import type { AuthenticatedUser, LoginRequest } from './authContract'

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

export type ApiErrorInfo = { kind: ApiErrorKind; httpStatus?: number; code?: string }
export type ApiResult<T> =
  { ok: true; data: T; httpStatus: number } | { ok: false; error: ApiErrorInfo }

export type ApiConfig =
  | { state: 'configured'; baseUrl: string; timeoutMs: number }
  | { state: 'missing' | 'invalid'; baseUrl: null; timeoutMs: number }

export type BackendCheck =
  | { ok: true; httpStatus: number; checkedAt: number; durationMs: number }
  | { ok: false; error: ApiErrorInfo; checkedAt: number; durationMs: number }

export type BackendBridge = {
  getConfig(): Promise<ApiConfig>
  restore(requestId: string): Promise<ApiResult<AuthenticatedUser | null>>
  logout(): Promise<ApiResult<null>>
  read<K extends ApiOperation>(operation: K, requestId: string): Promise<ApiResult<BackendData[K]>>
  login(credentials: LoginRequest, requestId: string): Promise<ApiResult<AuthenticatedUser>>
  cancel(requestId: string): void
}
