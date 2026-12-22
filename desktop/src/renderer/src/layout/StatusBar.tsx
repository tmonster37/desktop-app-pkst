import { Activity, Monitor } from 'lucide-react'
import { useMonitoringStore } from '../stores/monitoringStore'

export function StatusBar({
  version
}: {
  version: string | null
  backend?: unknown
}): React.JSX.Element {
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const parkingIntervalMs = useMonitoringStore((state) => state.parkingIntervalMs)
  const connectionRestoredAt = useMonitoringStore((state) => state.connectionRestoredAt)

  return (
    <footer className="shell-status" data-status-bar>
      <span>
        <Monitor size={14} aria-hidden="true" />
        Ứng dụng cục bộ
      </span>
      <span>
        <Activity size={14} aria-hidden="true" />
        {autoRefresh ? `Tự làm mới: ${parkingIntervalMs / 1000}s` : 'Tự làm mới: Tạm dừng'}
        {connectionRestoredAt !== null ? ' · Đã khôi phục' : ''}
      </span>
      <div className="shell-status-end">
        <span>{import.meta.env.DEV ? 'Chế độ phát triển' : 'Bản cục bộ'}</span>
        <span>{version ? `v${version}` : 'Phiên bản chưa rõ'}</span>
      </div>
    </footer>
  )
}
