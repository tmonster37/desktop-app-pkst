import type { BackendData } from '../../../shared/apiContracts'

type Occupancy = BackendData['occupancy']

export function occupancyMetrics(data: Occupancy): { total: number; rate: number | null } | null {
  const total = data.slots.length
  if (
    data.capacity !== total ||
    new Set(data.slots.map((slot) => slot.slotId)).size !== total ||
    data.freeCount + data.occupiedCount + data.unknownCount !== total ||
    data.slots.filter((slot) => slot.state === 'FREE').length !== data.freeCount ||
    data.slots.filter((slot) => slot.state === 'OCCUPIED').length !== data.occupiedCount
  )
    return null
  return {
    total,
    rate:
      total > 0 && data.unknownCount === 0 && !data.stale
        ? Math.round((data.occupiedCount / total) * 1000) / 10
        : null
  }
}

export function occupancyFreshFor(data: Occupancy | undefined): number {
  if (!data || data.stale || data.slots.length === 0) return 15_000
  if (!data.updatedAt || data.slots.some((slot) => !slot.reportedAt)) return 0
  const reportAge = Date.parse(data.serverTime) - Date.parse(data.updatedAt)
  return Math.max(0, 15_000 - Math.max(0, reportAge))
}

export function occupancySnapshot(data: Occupancy, uncertain: boolean): Occupancy {
  if (!(uncertain || data.stale) || !occupancyMetrics(data)) return data
  return {
    ...data,
    freeCount: 0,
    suggestedSlot: null,
    occupiedCount: 0,
    unknownCount: data.slots.length,
    admissionAvailable: null,
    stale: data.slots.length > 0,
    slots: data.slots.map((slot) => ({ ...slot, state: 'UNKNOWN' }))
  }
}
