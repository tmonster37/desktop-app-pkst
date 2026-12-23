import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  computeEntryGuidance,
  computeExitGuidance,
  computeShortestPath,
  formatElapsedDuration,
  resolveGuidanceSlot
} from '../../src/renderer/src/utils/parkingNavigation'
import {
  formatPlateForSpeech,
  resetVoiceDeduplication,
  speakVietnamese
} from '../../src/renderer/src/utils/voiceGuide'

afterEach(() => {
  vi.unstubAllGlobals()
  resetVoiceDeduplication()
})

describe('Dijkstra parking navigation', () => {
  it('computes shortest entry paths from GATE_IN to S1, S2, S3', () => {
    const s1 = computeEntryGuidance('S1')
    const s2 = computeEntryGuidance('S2')
    const s3 = computeEntryGuidance('S3')

    expect(s1?.nodes).toEqual(['GATE_IN', 'LANE_1', 'S1'])
    expect(s1?.distanceMeters).toBe(7)
    expect(s2?.nodes).toEqual(['GATE_IN', 'LANE_1', 'LANE_2', 'S2'])
    expect(s2?.distanceMeters).toBe(12)
    expect(s3?.nodes).toEqual(['GATE_IN', 'LANE_1', 'LANE_2', 'LANE_3', 'S3'])
    expect(s3?.distanceMeters).toBe(17)
  })

  it('computes shortest exit paths from S1, S2, S3 to GATE_OUT', () => {
    expect(computeExitGuidance('S1')?.distanceMeters).toBe(17)
    expect(computeExitGuidance('S2')?.distanceMeters).toBe(12)
    expect(computeExitGuidance('S3')?.distanceMeters).toBe(7)
    expect(computeExitGuidance('INVALID')).toBeNull()
  })

  it('returns null when required corridor node is blocked', () => {
    expect(computeShortestPath('GATE_IN', 'S3', new Set(['LANE_2']))).toBeNull()
  })

  it('scales Dijkstra paths dynamically when slots expand to S1..S5', () => {
    const fiveSlots = ['S1', 'S2', 'S3', 'S4', 'S5']
    const entryS4 = computeEntryGuidance('S4', fiveSlots)
    const entryS5 = computeEntryGuidance('S5', fiveSlots)
    const exitS4 = computeExitGuidance('S4', fiveSlots)

    expect(entryS4?.slotOrder).toEqual(fiveSlots)
    expect(entryS4?.nodes).toEqual(['GATE_IN', 'LANE_1', 'LANE_2', 'LANE_3', 'LANE_4', 'S4'])
    expect(entryS4?.distanceMeters).toBe(22)
    expect(entryS5?.nodes).toEqual(['GATE_IN', 'LANE_1', 'LANE_2', 'LANE_3', 'LANE_4', 'LANE_5', 'S5'])
    expect(entryS5?.distanceMeters).toBe(27)
    expect(exitS4?.nodes).toEqual(['S4', 'LANE_4', 'LANE_5', 'GATE_OUT'])
    expect(exitS4?.distanceMeters).toBe(12)
  })

  it('only resolves suggestedSlot when occupancy is fresh, known, and FREE', () => {
    const base = {
      stale: false,
      unknownCount: 0,
      suggestedSlot: 'S2',
      slots: [
        { slotId: 'S1', state: 'OCCUPIED' },
        { slotId: 'S2', state: 'FREE' },
        { slotId: 'S3', state: 'FREE' }
      ]
    }
    expect(resolveGuidanceSlot(base)).toBe('S2')
    expect(
      resolveGuidanceSlot({
        ...base,
        suggestedSlot: 'S4',
        slots: [...base.slots, { slotId: 'S4', state: 'FREE' }]
      })
    ).toBe('S4')
    expect(resolveGuidanceSlot({ ...base, stale: true })).toBeNull()
    expect(resolveGuidanceSlot({ ...base, unknownCount: 1 })).toBeNull()
    expect(
      resolveGuidanceSlot({
        ...base,
        slots: [{ slotId: 'S2', state: 'OCCUPIED' }]
      })
    ).toBeNull()
  })

  it('formats elapsed parked duration accurately', () => {
    const now = Date.parse('2026-12-23T12:00:00Z')
    expect(formatElapsedDuration('2026-12-23T11:35:00Z', now)).toBe('25 phút')
    expect(formatElapsedDuration('2026-12-23T09:45:00Z', now)).toBe('2 giờ 15 phút')
    expect(formatElapsedDuration('2026-12-21T10:00:00Z', now)).toBe('2 ngày 2 giờ')
  })
})

describe('Vietnamese voice guidance helper', () => {
  it('formats Vietnamese license plates for clear digit-by-digit TTS', () => {
    expect(formatPlateForSpeech('30F71578')).toBe('30 F, 7 1 5 7 8')
    expect(formatPlateForSpeech('29-A1 123.45')).toBe('29 A 1, 1 2 3 4 5')
    expect(formatPlateForSpeech(null)).toBe('')
  })

  it('deduplicates repeated announcements within cooldown and falls back safely', () => {
    expect(speakVietnamese('Xin chào')).toBe(false)

    const speak = vi.fn()
    const cancel = vi.fn()
    const getVoices = vi.fn().mockReturnValue([{ lang: 'vi-VN', name: 'Vietnamese' }])
    class MockUtterance {
      text: string
      lang = ''
      rate = 1
      voice: unknown = null
      constructor(text: string) {
        this.text = text
      }
    }
    vi.stubGlobal('speechSynthesis', { speak, cancel, getVoices })
    vi.stubGlobal('SpeechSynthesisUtterance', MockUtterance)

    expect(speakVietnamese('Gợi ý ô S1', { dedupeKey: 's1', nowMs: 1000 })).toBe(true)
    expect(speakVietnamese('Gợi ý ô S1', { dedupeKey: 's1', nowMs: 2500 })).toBe(false)
    expect(speakVietnamese('Gợi ý ô S1', { dedupeKey: 's1', nowMs: 6000 })).toBe(true)
    expect(speak).toHaveBeenCalledTimes(2)
  })
})
