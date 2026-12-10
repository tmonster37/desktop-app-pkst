import type { ZodType } from 'zod'
import { backendSchemas, type BackendData } from '../../shared/apiContracts'
import type { ApiOperation, ApiResult } from '../../shared/apiTypes'
import type { createHttpClient } from './client'

const endpoints: Record<ApiOperation, string> = {
  probe: '/auth/csrf',
  currentUser: '/me',
  occupancy: '/parking/occupancy',
  parkingSessions: '/parking/sessions',
  cards: '/cards',
  activeCardCount: '/cards?effectiveStatus=ACTIVE&size=1',
  users: '/admin/users',
  deviceSummary: '/devices/summary',
  devices: '/admin/devices',
  transactions: '/renewal-orders',
  renewalPackages: '/renewal-packages',
  scanLogs: '/admin/access-events',
  systemLogs: '/admin/audit-logs',
  paymentReceipts: '/admin/payment-receipts'
}

const schemas: { [K in ApiOperation]: ZodType<BackendData[K]> } = backendSchemas

export function createBackend(send: ReturnType<typeof createHttpClient>) {
  return async <K extends ApiOperation>(
    operation: K,
    signal?: AbortSignal
  ): Promise<ApiResult<BackendData[K]>> => {
    const result = await send('/api/v1' + endpoints[operation], { signal })
    if (!result.ok) return result
    const parsed = schemas[operation].safeParse(result.data)
    if (!parsed.success) {
      return { ok: false, error: { kind: 'invalid-response', httpStatus: result.httpStatus } }
    }
    return { ...result, data: parsed.data }
  }
}
