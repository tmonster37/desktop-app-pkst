import { describe, expect, it } from 'vitest'
import type { BackendData } from '../../src/shared/apiContracts'
import {
  occupancyFreshFor,
  occupancyMetrics,
  occupancySnapshot
} from '../../src/renderer/src/pages/dashboardMetrics'

type Occupancy = BackendData['occupancy']

function makeOccupancy(overrides: Partial<Occupancy> = {}): Occupancy {
  return {
    capacity: 3,
    occupiedCount: 1,
    freeCount: 2,
    unknownCount: 0,
    openSessionCount: 1,
    admissionAvailable: 2,
    stale: false,
    updatedAt: '2026-12-08T10:00:00Z',
    serverTime: '2026-12-08T10:00:04Z',
    slots: [
      { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: '2026-12-08T10:00:00Z' },
      { slotId: 'S2', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' },
      { slotId: 'S3', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' }
    ],
    ...overrides
  }
}

describe('dashboardMetrics', () => {
  it('withdraws guidance on loss of freshness', () => {
    const data = makeOccupancy({ suggestedSlot: 'S2' })
    expect(occupancySnapshot(data, false).suggestedSlot).toBe('S2')
    expect(occupancySnapshot(data, true).suggestedSlot).toBeNull()
    expect(occupancySnapshot({ ...data, stale: true }, false).suggestedSlot).toBeNull()
  })

  it('computes accurate occupancy total and rate when all slots are valid and fresh', () => {
    const metrics = occupancyMetrics(makeOccupancy())
    expect(metrics).toEqual({ total: 3, rate: 33.3 })
  })

  it('suppresses rate (returns null) when data is stale, has UNKNOWN slots, or lot is empty', () => {
    expect(occupancyMetrics(makeOccupancy({ stale: true }))).toEqual({ total: 3, rate: null })
    expect(
      occupancyMetrics(
        makeOccupancy({
          freeCount: 1,
          unknownCount: 1,
          slots: [
            { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: '2026-12-08T10:00:00Z' },
            { slotId: 'S2', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' },
            { slotId: 'S3', state: 'UNKNOWN', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' }
          ]
        })
      )
    ).toEqual({ total: 3, rate: null })
    expect(
      occupancyMetrics(
        makeOccupancy({
          capacity: 0,
          occupiedCount: 0,
          freeCount: 0,
          unknownCount: 0,
          slots: []
        })
      )
    ).toEqual({ total: 0, rate: null })
  })

  it('rejects inconsistent counts, mismatched capacity, and duplicate slotIds', () => {
    expect(occupancyMetrics(makeOccupancy({ capacity: 4 }))).toBeNull()
    expect(occupancyMetrics(makeOccupancy({ freeCount: 5 }))).toBeNull()
    expect(
      occupancyMetrics(
        makeOccupancy({
          slots: [
            { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: '2026-12-08T10:00:00Z' },
            { slotId: 'S1', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' },
            { slotId: 'S3', state: 'FREE', reportedState: 'FREE', reportedAt: '2026-12-08T10:00:00Z' }
          ]
        })
      )
    ).toBeNull()
  })

  it('computes freshness TTL and coerces uncertain snapshots to UNKNOWN without erasing reported info', () => {
    const fresh = makeOccupancy()
    expect(occupancyFreshFor(fresh)).toBe(11_000)
    expect(
      occupancyFreshFor(
        makeOccupancy({
          updatedAt: '2026-12-08T10:00:00Z',
          serverTime: '2026-12-08T10:00:25Z'
        })
      )
    ).toBe(0)

    const degraded = occupancySnapshot(fresh, true)
    expect(degraded.stale).toBe(true)
    expect(degraded.freeCount).toBe(0)
    expect(degraded.occupiedCount).toBe(0)
    expect(degraded.unknownCount).toBe(3)
    expect(degraded.slots.every((s) => s.state === 'UNKNOWN')).toBe(true)
    expect(degraded.slots[0].reportedState).toBe('OCCUPIED')
    expect(degraded.slots[0].reportedAt).toBe('2026-12-08T10:00:00Z')
  })
})
