import { useEffect, useRef } from 'react'
import { CarFront, Navigation } from 'lucide-react'
import type { BackendData } from '../../../../shared/apiContracts'
import type { RouteResult } from '../../utils/parkingNavigation'
import { Badge, type Tone } from '../../components/ui/Display'

export type Slot = BackendData['occupancy']['slots'][number]
const states = {
  FREE: { label: 'Còn trống', tone: 'success' },
  OCCUPIED: { label: 'Đang sử dụng', tone: 'danger' },
  UNKNOWN: { label: 'Chưa xác định', tone: 'neutral' }
} satisfies Record<Slot['state'], { label: string; tone: Tone }>

function buildOverlayCoords(slotOrder: string[]): {
  width: number
  coords: Record<string, [number, number]>
} {
  const count = Math.max(1, slotOrder.length)
  const step = count <= 4 ? 130 : 112
  const firstSlotX = 180
  const lastSlotX = firstSlotX + (count - 1) * step
  const width = Math.max(640, lastSlotX + 180)
  const coords: Record<string, [number, number]> = {
    GATE_IN: [56, 92],
    GATE_OUT: [width - 56, 92]
  }
  const offset = (width - (lastSlotX + firstSlotX)) / 2
  for (let i = 0; i < slotOrder.length; i++) {
    const x = firstSlotX + i * step + offset
    coords[`LANE_${i + 1}`] = [x, 92]
    coords[slotOrder[i]] = [x, 32]
  }
  return { width, coords }
}

export function SlotStatus({ state }: { state: Slot['state'] }): React.JSX.Element {
  const { tone, label } = states[state]
  return <Badge tone={tone}>{label}</Badge>
}

function DijkstraRouteOverlay({ route }: { route: RouteResult }): React.JSX.Element {
  const { width, coords } = buildOverlayCoords(route.slotOrder)
  const points = route.nodes
    .map((id) => coords[id])
    .filter((pt): pt is [number, number] => Boolean(pt))
    .map((pt) => pt.join(','))
    .join(' ')
  const isExit = route.mode === 'exit'
  const color = isExit ? '#d97706' : 'var(--primary)'
  const [tx, ty] = coords[route.to] ?? [56, 92]
  const gateOutX = coords.GATE_OUT[0]
  return (
    <div className="parking-route-banner" data-mode={route.mode}>
      <div className="parking-route-head">
        <span className="parking-route-title">
          <Navigation size={14} aria-hidden="true" />
          <strong>{isExit ? 'Lộ trình lấy xe ra cổng' : 'Chỉ dẫn đỗ xe (Dijkstra)'}</strong>
        </span>
        <Badge tone={isExit ? 'warning' : 'success'}>{route.summary}</Badge>
      </div>
      <svg
        viewBox={`0 0 ${width} 124`}
        className="parking-route-svg"
        role="img"
        aria-label={`Sơ đồ lộ trình ${route.summary}`}
      >
        {/* Main lane & slot branches */}
        <line x1="56" y1="92" x2={gateOutX} y2="92" className="parking-route-base" />
        {route.slotOrder.map((code) => {
          const [cx] = coords[code] ?? [0, 0]
          return (
            <line
              key={`branch-${code}`}
              x1={cx}
              y1="32"
              x2={cx}
              y2="92"
              className="parking-route-base"
            />
          )
        })}

        {/* Active shortest path */}
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="parking-route-path"
        />

        {/* Gates & slots */}
        <circle cx="56" cy="92" r="7" fill="var(--surface)" stroke="var(--primary)" strokeWidth="3" />
        <text x="56" y="116" textAnchor="middle" className="parking-route-label">
          VÀO
        </text>
        <circle cx={gateOutX} cy="92" r="7" fill="var(--surface)" stroke="#d97706" strokeWidth="3" />
        <text x={gateOutX} y="116" textAnchor="middle" className="parking-route-label">
          RA
        </text>
        {route.slotOrder.map((code) => {
          const [cx, cy] = coords[code] ?? [0, 0]
          const active = route.targetSlotId === code
          return (
            <g key={code}>
              <rect
                x={cx - 22}
                y={cy - 14}
                width="44"
                height="26"
                rx="6"
                fill={active ? color : 'var(--surface)'}
                stroke={active ? color : 'var(--control-border)'}
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                className="parking-route-slot-text"
                fill={active ? '#ffffff' : 'var(--text)'}
              >
                {code}
              </text>
            </g>
          )
        })}
        <circle cx={tx} cy={ty} r="5" fill="#ffffff" stroke={color} strokeWidth="2.5" opacity="0.9" />
      </svg>
      <ol className="parking-route-steps">
        {route.instructions.map((step, index) => (
          <li key={index}>{step}</li>
        ))}
      </ol>
    </div>
  )
}

function ParkingSlot({
  slot,
  selected,
  highlighted,
  guided,
  onSelect
}: {
  slot: Slot
  selected: boolean
  highlighted: boolean
  guided: boolean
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
      className={`parking-slot${highlighted ? ' is-highlighted' : ''}${guided ? ' is-guided' : ''}`}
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
  route = null,
  onSelect
}: {
  slots: Slot[]
  visibleIds: Set<string>
  selectedId: string | null
  highlightedId?: string | null
  route?: RouteResult | null
  onSelect: (id: string) => void
}): React.JSX.Element {
  return (
    <>
      {route && <DijkstraRouteOverlay route={route} />}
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
                guided={route?.targetSlotId === slot.slotId}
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
