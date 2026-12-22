import { useEffect, useRef } from 'react'
import { CarFront } from 'lucide-react'
import type { BackendData } from '../../../../shared/apiContracts'
import { Badge, type Tone } from '../../components/ui/Display'

export type Slot = BackendData['occupancy']['slots'][number]
const states = {
  FREE: { label: 'Còn trống', tone: 'success' },
  OCCUPIED: { label: 'Đang sử dụng', tone: 'danger' },
  UNKNOWN: { label: 'Chưa xác định', tone: 'neutral' }
} satisfies Record<Slot['state'], { label: string; tone: Tone }>

export function SlotStatus({ state }: { state: Slot['state'] }): React.JSX.Element {
  const { tone, label } = states[state]
  return <Badge tone={tone}>{label}</Badge>
}

function ParkingSlot({
  slot,
  selected,
  highlighted,
  onSelect
}: {
  slot: Slot
  selected: boolean
  highlighted: boolean
  onSelect: (id: string) => void
}): React.JSX.Element {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (highlighted && ref.current && typeof ref.current.scrollIntoView === 'function') {
      ref.current.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [highlighted])

  return (
    <button
      ref={ref}
      type="button"
      className={`parking-slot${highlighted ? ' is-highlighted' : ''}`}
      data-state={slot.state}
      aria-pressed={selected}
      onClick={() => onSelect(slot.slotId)}
    >
      <strong>{slot.slotId}</strong>
      <span className="parking-slot-mark" aria-hidden="true">
        {slot.state === 'OCCUPIED' ? <CarFront size={26} /> : slot.state === 'UNKNOWN' ? '?' : 'P'}
      </span>
      <SlotStatus state={slot.state} />
    </button>
  )
}

export function ParkingMap({
  slots,
  visibleIds,
  selectedId,
  highlightedId = null,
  onSelect
}: {
  slots: Slot[]
  visibleIds: Set<string>
  selectedId: string | null
  highlightedId?: string | null
  onSelect: (id: string) => void
}): React.JSX.Element {
  return (
    <>
      <div className="parking-lane" aria-hidden="true">
        <span>↑ Cổng vào</span>
        <span>Làn xe chính · Sơ đồ logic</span>
        <span>Cổng ra ↑</span>
      </div>
      <ul className="parking-map" aria-label="Sơ đồ vị trí đỗ">
        {slots.map((slot) => (
          <li key={slot.slotId}>
            {visibleIds.has(slot.slotId) ? (
              <ParkingSlot
                slot={slot}
                selected={selectedId === slot.slotId}
                highlighted={highlightedId === slot.slotId}
                onSelect={onSelect}
              />
            ) : (
              <div className="parking-slot parking-slot-filtered" aria-hidden="true">
                {slot.slotId}
              </div>
            )}
          </li>
        ))}
      </ul>
      <ul className="parking-legend" aria-label="Chú thích trạng thái vị trí đỗ">
        <li>
          <SlotStatus state="FREE" />
        </li>
        <li>
          <SlotStatus state="OCCUPIED" />
        </li>
        <li>
          <SlotStatus state="UNKNOWN" />
        </li>
      </ul>
    </>
  )
}
