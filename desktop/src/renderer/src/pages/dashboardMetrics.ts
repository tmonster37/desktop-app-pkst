import type { BackendData } from '../../../shared/apiContracts'

type Occupancy = BackendData['occupancy']

export function occupancyMetrics(data: Occupancy): { total: number; rate: number | null } | null {
  const total = data.slots.length
  if (
    data.capacity !== total ||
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
