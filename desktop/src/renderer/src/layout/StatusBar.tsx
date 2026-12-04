import { Monitor } from 'lucide-react'
import type { BackendConnection } from '../api/useBackendConnection'
import { BackendStatus } from '../components/BackendStatus'

export function StatusBar({
  version,
  backend
}: {
  version: string | null
  backend: BackendConnection['status']
}): React.JSX.Element {
  return (
    <footer className="shell-status" data-status-bar>
      <span>
        <Monitor size={14} aria-hidden="true" />
        Ứng dụng cục bộ
      </span>
      <BackendStatus status={backend} />
      <div className="shell-status-end">
        {import.meta.env.DEV && <span>Chế độ phát triển</span>}
        <span>{version ? `v${version}` : 'Phiên bản chưa rõ'}</span>
      </div>
    </footer>
  )
}
