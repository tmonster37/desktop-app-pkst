import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ParkingDigitalTwin3D from '../../src/renderer/src/pages/parking/ParkingDigitalTwin3D'
import { buildDigitalTwinSlots } from '../../src/renderer/src/pages/parking/digitalTwinModel'
import { computeEntryGuidance } from '../../src/renderer/src/utils/parkingNavigation'

describe('ParkingDigitalTwin3D', () => {
  it('maps real occupancy states faithfully without fabricating free slots', () => {
    const route = computeEntryGuidance('S2')
    const models = buildDigitalTwinSlots(
      [
        { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: null },
        { slotId: 'S2', state: 'FREE', reportedState: 'FREE', reportedAt: null },
        { slotId: 'S3', state: 'UNKNOWN', reportedState: 'UNKNOWN', reportedAt: null }
      ],
      'S1',
      route
    )

    expect(models).toEqual([
      {
        slotId: 'S1',
        state: 'OCCUPIED',
        reportedState: 'OCCUPIED',
        selected: true,
        guided: false,
        carVisible: true
      },
      {
        slotId: 'S2',
        state: 'FREE',
        reportedState: 'FREE',
        selected: false,
        guided: true,
        carVisible: false
      },
      {
        slotId: 'S3',
        state: 'UNKNOWN',
        reportedState: 'UNKNOWN',
        selected: false,
        guided: false,
        carVisible: false
      }
    ])
  })

  it('degrades gracefully when WebGL is unavailable in headless environments', () => {
    render(
      <ParkingDigitalTwin3D
        slots={[
          { slotId: 'S1', state: 'OCCUPIED', reportedState: 'OCCUPIED', reportedAt: null },
          { slotId: 'S2', state: 'FREE', reportedState: 'FREE', reportedAt: null }
        ]}
        selectedId="S2"
        route={computeEntryGuidance('S2')}
        onSelect={vi.fn()}
      />
    )

    expect(screen.getByRole('button', { name: 'Tổng thể' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Từ trên' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cổng vào' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cổng ra' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Thử mở barie \(Demo\)/i })).toBeInTheDocument()
    expect(screen.getByText('Chế độ 3D tạm không khả dụng')).toBeInTheDocument()
    expect(screen.getByText('S1: OCCUPIED')).toBeInTheDocument()
    expect(screen.getByText('S2: FREE')).toBeInTheDocument()
  })

  it('renders expanded dynamic slots (S1..S4) cleanly in model and fallback UI', () => {
    const slots = [
      { slotId: 'S1', state: 'OCCUPIED' as const, reportedState: 'OCCUPIED' as const, reportedAt: null },
      { slotId: 'S2', state: 'FREE' as const, reportedState: 'FREE' as const, reportedAt: null },
      { slotId: 'S3', state: 'FREE' as const, reportedState: 'FREE' as const, reportedAt: null },
      { slotId: 'S4', state: 'FREE' as const, reportedState: 'FREE' as const, reportedAt: null }
    ]
    const route = computeEntryGuidance('S4', ['S1', 'S2', 'S3', 'S4'])
    const models = buildDigitalTwinSlots(slots, 'S4', route)

    expect(models).toHaveLength(4)
    expect(models[3]).toMatchObject({ slotId: 'S4', state: 'FREE', selected: true, guided: true })

    render(<ParkingDigitalTwin3D slots={slots} selectedId="S4" route={route} onSelect={vi.fn()} />)
    expect(screen.getByText('S4: FREE')).toBeInTheDocument()
    expect(screen.getByText(/S1–S4 \(4 ô\)/i)).toBeInTheDocument()
  })
})
