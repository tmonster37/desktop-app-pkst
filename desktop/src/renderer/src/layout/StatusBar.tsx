import { Monitor, Unplug } from 'lucide-react'
import { backendStatus } from './layoutPreferences'

export function StatusBar({ version }: { version: string | null }): React.JSX.Element {
  return (
    <footer className="shell-status" data-status-bar>
      <span>
        <Monitor size={14} aria-hidden="true" />
        Ứng dụng cục bộ
      </span>
      <span>
        <Unplug size={14} aria-hidden="true" />
        Backend: {backendStatus}
      </span>
      <div className="shell-status-end">
        {import.meta.env.DEV && <span>Chế độ phát triển</span>}
        <span>{version ? `v${version}` : 'Phiên bản chưa rõ'}</span>
      </div>
    </footer>
  )
}
