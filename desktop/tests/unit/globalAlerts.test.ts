import { describe, expect, it } from 'vitest'
import {
  describeDenyReason,
  diffDenyScanAlerts,
  diffDeviceAlerts
} from '../../src/renderer/src/hooks/globalAlerts'

describe('globalAlerts helpers', () => {
  it('maps known deny reason codes to Vietnamese descriptions', () => {
    expect(describeDenyReason('PLATE_MISMATCH')).toBe('Sai biển số so với lượt vào')
    expect(describeDenyReason('CARD_BLOCKED')).toBe('Thẻ đang bị khóa')
    expect(describeDenyReason('PARKING_FULL')).toBe('Bãi đỗ đã đầy')
    expect(describeDenyReason('CUSTOM_CODE')).toBe('CUSTOM_CODE')
    expect(describeDenyReason(null)).toBe('Từ chối truy cập')
  })

  it('seeds device state silently and alerts only on ONLINE <-> OFFLINE transitions', () => {
    const map = new Map<string, string>()

    const initial = diffDeviceAlerts(map, [{ code: 'ESP32-MAIN', status: 'ONLINE' }], false)
    expect(initial).toEqual([])
    expect(map.get('ESP32-MAIN')).toBe('ONLINE')

    const steady = diffDeviceAlerts(map, [{ code: 'ESP32-MAIN', status: 'ONLINE' }], true)
    expect(steady).toEqual([])

    const wentOffline = diffDeviceAlerts(map, [{ code: 'ESP32-MAIN', status: 'OFFLINE' }], true)
    expect(wentOffline).toHaveLength(1)
    expect(wentOffline[0].dedupeKey).toBe('device:offline:ESP32-MAIN')

    const stillOffline = diffDeviceAlerts(map, [{ code: 'ESP32-MAIN', status: 'OFFLINE' }], true)
    expect(stillOffline).toEqual([])

    const recovered = diffDeviceAlerts(map, [{ code: 'ESP32-MAIN', status: 'ONLINE' }], true)
    expect(recovered).toHaveLength(1)
    expect(recovered[0].dedupeKey).toBe('device:online:ESP32-MAIN')
  })

  it('seeds DENY scans silently, ignores ALLOW, and deduplicates subsequent scans', () => {
    const seen = new Set<string>()
    const seed = diffDenyScanAlerts(
      seen,
      [
        {
          id: 's1',
          gate: 'IN',
          cardUid: 'AA11BB22',
          decision: 'DENY',
          reason: 'CARD_BLOCKED'
        }
      ],
      false
    )
    expect(seed).toEqual([])

    const batch = diffDenyScanAlerts(
      seen,
      [
        {
          id: 's1',
          gate: 'IN',
          cardUid: 'AA11BB22',
          decision: 'DENY',
          reason: 'CARD_BLOCKED'
        },
        {
          id: 's2',
          gate: 'OUT',
          cardUid: 'CC33DD44',
          decision: 'ALLOW',
          reason: 'OK'
        },
        {
          id: 's3',
          gate: 'OUT',
          cardUid: 'EE55FF66',
          decision: 'DENY',
          reason: 'PLATE_MISMATCH',
          observedPlate: '51A-12345'
        }
      ],
      true
    )
    expect(batch).toHaveLength(1)
    expect(batch[0].id).toBe('s3')
    expect(batch[0].dedupeKey).toBe('scan:s3')
    expect(batch[0].title).toContain('Sai biển số so với lượt vào')
    expect(batch[0].body).toContain('51A-12345')

    const duplicate = diffDenyScanAlerts(seen, [batch[0] && {
      id: 's3',
      gate: 'OUT',
      cardUid: 'EE55FF66',
      decision: 'DENY',
      reason: 'PLATE_MISMATCH'
    }], true)
    expect(duplicate).toEqual([])
  })
})
