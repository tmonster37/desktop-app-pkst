import { Activity, Clock, Monitor } from 'lucide-react'
import type { BackendConnection } from '../api/useBackendConnection'
import { BackendStatus } from '../components/BackendStatus'
import { useMonitoringStore } from '../stores/monitoringStore'

const shortTime = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
})

export function StatusBar({
  version,
  backend
}: {
  version: string | null
  backend: BackendConnection['status']
}): React.JSX.Element {
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const lastUpdatedAt = useMonitoringStore((state) => state.lastUpdatedAt)
  const connectionRestoredAt = useMonitoringStore((state) => state.connectionRestoredAt)

  return (
    <footer className="shell-status" data-status-bar>
      <span>
        <Monitor size={14} aria-hidden="true" />
        Ứng dụng cục bộ
      </span>
      <BackendStatus status={backend} />
      <span>
        <Activity size={14} aria-hidden="true" />
        {autoRefresh ? `Tự làm mới: ${parkingIntervalMs / 1000}s` : 'Tự làm mới: Tạm dừng'}
        {connectionRestoredAt !== null ? ' · Đã khôi phục' : ''}
      </span>
      {lastUpdatedAt !== null && (
        <span>
          <Clock size={14} aria-hidden="true" />
          Cập nhật: {shortTime.format(new Date(lastUpdatedAt))}
        </span>
      )}
      <div className="shell-status-end">
        <span>{import.meta.env.DEV ? 'Chế độ phát triển' : 'Bản cục bộ'}</span>
        <span>{version ? `v${version}` : 'Phiên bản chưa rõ'}</span>
      </div>
    </footer>
  )
}
