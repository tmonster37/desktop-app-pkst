export interface DeviceAlertDescriptor {
  code: string
  status: 'ONLINE' | 'OFFLINE' | 'NEVER_SEEN'
  title: string
  body: string
  speech: string
  dedupeKey: string
  cooldownMs: number
}

export interface DenyScanAlertDescriptor {
  id: string
  gate: 'IN' | 'OUT'
  cardUid: string
  reason: string
  observedPlate: string | null | undefined
  title: string
  body: string
  speech: string
  dedupeKey: string
  cooldownMs: number
}

const DENY_REASON_LABELS: Record<string, string> = {
  PLATE_MISMATCH: 'Sai biển số so với lượt vào',
  CARD_BLOCKED: 'Thẻ đang bị khóa',
  CARD_EXPIRED: 'Thẻ đã hết hạn',
  PARKING_FULL: 'Bãi đỗ đã đầy',
  UNKNOWN_CARD: 'Thẻ chưa đăng ký',
  NO_OPEN_SESSION: 'Chưa có phiên vào cổng',
  CAMERA_UNAVAILABLE: 'Camera AI không khả dụng',
  CAMERA_BUSY: 'Camera đang phục vụ cổng khác',
  PLATE_NO_ENTRY: 'Thiếu biển số lúc vào',
  PLATE_AMBIGUOUS: 'Có nhiều biển số trong khung hình',
  PLATE_UNREADABLE: 'Không đọc được biển số'
}

export function describeDenyReason(reason: string | null | undefined): string {
  if (!reason) return 'Từ chối truy cập'
  return DENY_REASON_LABELS[reason] ?? reason
}

export function diffDeviceAlerts(
  prevMap: Map<string, string>,
  devices: Array<{ code: string; status: 'ONLINE' | 'OFFLINE' | 'NEVER_SEEN' }>,
  seeded: boolean
): DeviceAlertDescriptor[] {
  const alerts: DeviceAlertDescriptor[] = []
  for (const device of devices) {
    const previous = prevMap.get(device.code)
    prevMap.set(device.code, device.status)
    if (!seeded || previous === undefined || previous === device.status) continue

    if (device.status === 'OFFLINE' && previous === 'ONLINE') {
      alerts.push({
        code: device.code,
        status: device.status,
        title: `Thiết bị ${device.code} mất kết nối`,
        body: `ESP32 ${device.code} đã chuyển sang trạng thái OFFLINE.`,
        speech: `Cảnh báo, thiết bị ${device.code} đã mất kết nối.`,
        dedupeKey: `device:offline:${device.code}`,
        cooldownMs: 60_000
      })
    } else if (device.status === 'ONLINE' && previous === 'OFFLINE') {
      alerts.push({
        code: device.code,
        status: device.status,
        title: `Thiết bị ${device.code} đã kết nối lại`,
        body: `ESP32 ${device.code} đã hoạt động ONLINE trở lại.`,
        speech: `Thiết bị ${device.code} đã kết nối lại.`,
        dedupeKey: `device:online:${device.code}`,
        cooldownMs: 30_000
      })
    }
  }
  return alerts
}

export function diffDenyScanAlerts(
  seenIds: Set<string>,
  scans: Array<{
    id: string
    gate: 'IN' | 'OUT'
    cardUid: string
    decision: 'ALLOW' | 'DENY'
    reason: string
    observedPlate?: string | null
  }>,
  seeded: boolean
): DenyScanAlertDescriptor[] {
  const alerts: DenyScanAlertDescriptor[] = []
  for (const scan of scans) {
    if (scan.decision !== 'DENY') continue
    if (seenIds.has(scan.id)) continue
    seenIds.add(scan.id)
    if (!seeded) continue

    const reasonText = describeDenyReason(scan.reason)
    const gateLabel = scan.gate === 'IN' ? 'cổng vào' : 'cổng ra'
    const plateNote = scan.observedPlate ? ` · Biển số ${scan.observedPlate}` : ''
    alerts.push({
      id: scan.id,
      gate: scan.gate,
      cardUid: scan.cardUid,
      reason: scan.reason,
      observedPlate: scan.observedPlate,
      title: `Từ chối qua ${gateLabel}: ${reasonText}`,
      body: `Thẻ ${scan.cardUid}${plateNote}.`,
      speech: `Cảnh báo tại ${gateLabel}: ${reasonText}.`,
      dedupeKey: `scan:${scan.id}`,
      cooldownMs: 15_000
    })
  }
  if (seenIds.size > 200) {
    const keep = Array.from(seenIds).slice(-120)
    seenIds.clear()
    for (const id of keep) seenIds.add(id)
  }
  return alerts
}
