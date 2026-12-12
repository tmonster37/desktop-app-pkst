import { Activity, AlertTriangle, CheckCircle2, Clock, Lock, Pause, RefreshCw } from 'lucide-react'
import type { MonitoringUiState } from '../api/pollingPolicy'
import { Badge, type Tone } from './ui/Display'

const metaByState: Record<
  MonitoringUiState,
  { label: string; tone: Tone; icon: typeof Activity }
> = {
  live: { label: 'Đang giám sát', tone: 'success', icon: Activity },
  refreshing: { label: 'Đang làm mới…', tone: 'info', icon: RefreshCw },
  waiting: { label: 'Đang chờ dữ liệu', tone: 'neutral', icon: Clock },
  paused: { label: 'Tạm dừng', tone: 'neutral', icon: Pause },
  stale: { label: 'Dữ liệu cũ', tone: 'warning', icon: AlertTriangle },
  failed: { label: 'Cập nhật thất bại', tone: 'danger', icon: AlertTriangle },
  denied: { label: 'Không có quyền', tone: 'warning', icon: Lock },
  restored: { label: 'Đã khôi phục kết nối', tone: 'success', icon: CheckCircle2 }
}

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short',
  timeStyle: 'medium'
})

function formatMonitoringTime(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Chưa ghi nhận'
  return timeFormatter.format(new Date(value))
}

export function LiveStatusBadge({
  state,
  intervalMs
}: {
  state: MonitoringUiState
  intervalMs?: number
}): React.JSX.Element {
  const { label, tone, icon: Icon } = metaByState[state]
  const suffix = state === 'live' && intervalMs ? ` · ${intervalMs / 1000}s` : ''
  return (
    <Badge tone={tone}>
      <Icon size={13} aria-hidden="true" />
      <span>
        {label}
        {suffix}
      </span>
    </Badge>
  )
}

export function LastUpdatedText({
  fetchedAt,
  sensorAt,
  className = 'dashboard-updated'
}: {
  fetchedAt: number
  sensorAt?: string | null
  className?: string
}): React.JSX.Element {
  return (
    <p className={className} role="status">
      Cập nhật Desktop: {fetchedAt > 0 ? formatMonitoringTime(fetchedAt) : 'Chưa có dữ liệu'}
      {sensorAt !== undefined ? ` · Cảm biến báo cuối: ${formatMonitoringTime(sensorAt)}` : ''}
    </p>
  )
}

export function StaleDataWarning({
  isError,
  isStale,
  recentlyRestored,
  hasSnapshot
}: {
  isError: boolean
  isStale: boolean
  recentlyRestored?: boolean
  hasSnapshot: boolean
}): React.JSX.Element | null {
  if (recentlyRestored && !isError && !isStale) {
    return (
      <p className="parking-notice" role="status">
        Đã khôi phục kết nối máy chủ. Tiếp tục đồng bộ theo chu kỳ đã cấu hình.
      </p>
    )
  }
  if (!isError && !isStale) return null
  return (
    <p className="parking-notice" role="status">
      {isError ? 'Không thể cập nhật. ' : ''}
      {hasSnapshot
        ? 'Trạng thái hiện tại chưa được xác minh. Đang giữ dữ liệu thành công gần nhất.'
        : 'Chưa nhận được dữ liệu mới từ cảm biến.'}
    </p>
  )
}
