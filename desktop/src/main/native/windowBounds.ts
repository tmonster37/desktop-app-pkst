import type { WindowBounds } from '../../shared/nativeTypes'

export interface WorkArea {
  x: number
  y: number
  width: number
  height: number
}

const DEFAULT_MIN_SIZE = { width: 1024, height: 700 }

function overlapArea(a: WindowBounds, b: WorkArea): number {
  const xOverlap = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
  const yOverlap = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))
  return xOverlap * yOverlap
}

export function validateWindowBounds(
  saved: WindowBounds | null | undefined,
  workAreas: WorkArea[],
  minSize: { width: number; height: number } = DEFAULT_MIN_SIZE
): WindowBounds | null {
  if (!saved || workAreas.length === 0) return null
  if (
    !Number.isFinite(saved.x) ||
    !Number.isFinite(saved.y) ||
    !Number.isFinite(saved.width) ||
    !Number.isFinite(saved.height)
  ) {
    return null
  }

  const normalized: WindowBounds = {
    x: Math.round(saved.x),
    y: Math.round(saved.y),
    width: Math.max(Math.round(saved.width), minSize.width),
    height: Math.max(Math.round(saved.height), minSize.height),
    maximized: Boolean(saved.maximized)
  }

  let bestArea: WorkArea | null = null
  let maxOverlap = 0
  for (const area of workAreas) {
    const overlap = overlapArea(normalized, area)
    if (overlap > maxOverlap) {
      maxOverlap = overlap
      bestArea = area
    }
  }

  if (!bestArea || maxOverlap < 10_000) {
    const primary = workAreas[0]
    const width = Math.min(normalized.width, primary.width)
    const height = Math.min(normalized.height, primary.height)
    return {
      x: Math.round(primary.x + Math.max(0, (primary.width - width) / 2)),
      y: Math.round(primary.y + Math.max(0, (primary.height - height) / 2)),
      width,
      height,
      maximized: normalized.maximized
    }
  }

  const width = Math.min(normalized.width, bestArea.width)
  const height = Math.min(normalized.height, bestArea.height)
  const maxX = bestArea.x + Math.max(0, bestArea.width - width)
  const maxY = bestArea.y + Math.max(0, bestArea.height - height)

  return {
    x: Math.min(Math.max(normalized.x, bestArea.x), maxX),
    y: Math.min(Math.max(normalized.y, bestArea.y), maxY),
    width,
    height,
    maximized: normalized.maximized
  }
}
