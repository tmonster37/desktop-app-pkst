export type LotNodeId = string

export interface LotEdge {
  to: LotNodeId
  weight: number
}

export interface RouteResult {
  from: LotNodeId
  to: LotNodeId
  targetSlotId: string
  mode: 'entry' | 'exit'
  nodes: LotNodeId[]
  slotOrder: string[]
  distanceMeters: number
  instructions: string[]
  summary: string
}

export const DEFAULT_SLOT_CODES = ['S1', 'S2', 'S3'] as const

const SLOT_CODE_PATTERN = /^S[1-9]\d*$/

export function compareSlotCodes(a: string, b: string): number {
  const ma = SLOT_CODE_PATTERN.test(a) ? Number(a.slice(1)) : Number.NaN
  const mb = SLOT_CODE_PATTERN.test(b) ? Number(b.slice(1)) : Number.NaN
  if (Number.isFinite(ma) && Number.isFinite(mb)) return ma - mb
  return a.localeCompare(b)
}

export function normalizeSlotOrder(slotIds?: readonly string[]): string[] {
  if (!slotIds || slotIds.length === 0) return [...DEFAULT_SLOT_CODES]
  const unique = new Set<string>()
  for (const id of slotIds) {
    if (typeof id === 'string' && SLOT_CODE_PATTERN.test(id)) unique.add(id)
  }
  return unique.size > 0 ? Array.from(unique).sort(compareSlotCodes) : [...DEFAULT_SLOT_CODES]
}

export function isKnownSlotId(
  value: string | null | undefined,
  slotIds?: readonly string[]
): value is string {
  if (typeof value !== 'string' || !SLOT_CODE_PATTERN.test(value)) return false
  if (slotIds && slotIds.length > 0) return slotIds.includes(value)
  return true
}

export function buildLotGraph(slotIds?: readonly string[]): Record<string, LotEdge[]> {
  const order = normalizeSlotOrder(slotIds)
  const graph: Record<string, LotEdge[]> = {
    GATE_IN: [],
    GATE_OUT: []
  }

  for (let i = 0; i < order.length; i++) {
    const lane = `LANE_${i + 1}`
    const slot = order[i]
    graph[lane] = [{ to: slot, weight: 3 }]
    graph[slot] = [{ to: lane, weight: 3 }]

    if (i === 0) {
      graph.GATE_IN.push({ to: lane, weight: 4 })
      graph[lane].push({ to: 'GATE_IN', weight: 4 })
    } else {
      const prevLane = `LANE_${i}`
      graph[prevLane].push({ to: lane, weight: 5 })
      graph[lane].push({ to: prevLane, weight: 5 })
    }

    if (i === order.length - 1) {
      graph[lane].push({ to: 'GATE_OUT', weight: 4 })
      graph.GATE_OUT.push({ to: lane, weight: 4 })
    }
  }

  return graph
}

export const LOT_GRAPH: Record<LotNodeId, LotEdge[]> = buildLotGraph(DEFAULT_SLOT_CODES)

export function computeShortestPath(
  from: LotNodeId,
  to: LotNodeId,
  blocked: ReadonlySet<LotNodeId> = new Set(),
  slotIds?: readonly string[]
): { nodes: LotNodeId[]; distanceMeters: number } | null {
  const graph = buildLotGraph(slotIds)
  if (!graph[from] || !graph[to]) return null
  if (from === to) return { nodes: [from], distanceMeters: 0 }
  if (blocked.has(from) || blocked.has(to)) return null

  const distances = new Map<LotNodeId, number>()
  const previous = new Map<LotNodeId, LotNodeId>()
  const unvisited = new Set<LotNodeId>(Object.keys(graph))

  for (const node of unvisited) distances.set(node, Infinity)
  distances.set(from, 0)

  while (unvisited.size > 0) {
    let current: LotNodeId | null = null
    let best = Infinity
    for (const node of unvisited) {
      const dist = distances.get(node) ?? Infinity
      if (dist < best) {
        best = dist
        current = node
      }
    }
    if (!current || best === Infinity) break
    if (current === to) break
    unvisited.delete(current)

    for (const edge of graph[current] ?? []) {
      if (!unvisited.has(edge.to) || blocked.has(edge.to)) continue
      const candidate = best + edge.weight
      if (candidate < (distances.get(edge.to) ?? Infinity)) {
        distances.set(edge.to, candidate)
        previous.set(edge.to, current)
      }
    }
  }

  const total = distances.get(to)
  if (total === undefined || total === Infinity) return null

  const nodes: LotNodeId[] = []
  let cursor: LotNodeId | undefined = to
  while (cursor) {
    nodes.unshift(cursor)
    if (cursor === from) break
    cursor = previous.get(cursor)
  }
  return nodes[0] === from ? { nodes, distanceMeters: total } : null
}

function buildEntryInstructions(
  slotId: string,
  passCount: number,
  distanceMeters: number
): string[] {
  const laneStep =
    passCount === 0
      ? 'Đi thẳng vào làn chính tới nhánh đầu tiên.'
      : `Đi thẳng qua ${passCount} nhánh rẽ đầu tiên trên làn chính.`
  return [
    'Từ Cổng vào, di chuyển chậm vào làn xe chính.',
    laneStep,
    `Rẽ phải vào ô ${slotId} (tổng quãng đường khoảng ${distanceMeters} m).`
  ]
}

function buildExitInstructions(
  slotId: string,
  isLast: boolean,
  distanceMeters: number
): string[] {
  const laneStep = isLast
    ? 'Đi thẳng tới Cổng ra phía cuối làn.'
    : 'Rẽ phải theo làn chính hướng về Cổng ra.'
  return [
    `Rời ô ${slotId} ra làn xe chính.`,
    laneStep,
    `Quẹt thẻ RFID tại Cổng ra (tổng quãng đường khoảng ${distanceMeters} m).`
  ]
}

export function computeEntryGuidance(
  slotId: string | null | undefined,
  slotIds?: readonly string[]
): RouteResult | null {
  const order = normalizeSlotOrder(slotIds)
  if (!isKnownSlotId(slotId, order)) return null
  const result = computeShortestPath('GATE_IN', slotId, new Set(), order)
  if (!result) return null
  const passCount = order.indexOf(slotId)
  return {
    from: 'GATE_IN',
    to: slotId,
    targetSlotId: slotId,
    mode: 'entry',
    nodes: result.nodes,
    slotOrder: order,
    distanceMeters: result.distanceMeters,
    instructions: buildEntryInstructions(slotId, passCount, result.distanceMeters),
    summary: `Cổng vào → ${slotId} (~${result.distanceMeters} m)`
  }
}

export function computeExitGuidance(
  slotId: string | null | undefined,
  slotIds?: readonly string[]
): RouteResult | null {
  const order = normalizeSlotOrder(slotIds)
  if (!isKnownSlotId(slotId, order)) return null
  const result = computeShortestPath(slotId, 'GATE_OUT', new Set(), order)
  if (!result) return null
  const isLast = order.indexOf(slotId) === order.length - 1
  return {
    from: slotId,
    to: 'GATE_OUT',
    targetSlotId: slotId,
    mode: 'exit',
    nodes: result.nodes,
    slotOrder: order,
    distanceMeters: result.distanceMeters,
    instructions: buildExitInstructions(slotId, isLast, result.distanceMeters),
    summary: `${slotId} → Cổng ra (~${result.distanceMeters} m)`
  }
}

export function resolveGuidanceSlot(
  occupancy:
    | {
        stale?: boolean
        unknownCount?: number
        suggestedSlot?: string | null
        slots?: Array<{ slotId: string; state: string }>
      }
    | undefined
): string | null {
  if (!occupancy || occupancy.stale || (occupancy.unknownCount ?? 0) > 0) return null
  const suggested = occupancy.suggestedSlot
  if (!isKnownSlotId(suggested)) return null
  const slot = occupancy.slots?.find((s) => s.slotId === suggested)
  return slot && slot.state === 'FREE' ? suggested : null
}

export function formatElapsedDuration(entryIso: string, nowMs = Date.now()): string {
  const start = Date.parse(entryIso)
  if (!Number.isFinite(start)) return '—'
  const diffMin = Math.max(0, Math.floor((nowMs - start) / 60_000))
  const days = Math.floor(diffMin / 1440)
  const hours = Math.floor((diffMin % 1440) / 60)
  const mins = diffMin % 60
  if (days > 0) return `${days} ngày ${hours} giờ`
  if (hours > 0) return `${hours} giờ ${mins} phút`
  return `${mins} phút`
}
