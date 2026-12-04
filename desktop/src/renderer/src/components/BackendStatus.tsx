import type { BackendConnection } from '../api/useBackendConnection'
import { Badge, StatusIndicator } from './ui/Display'

export function BackendStatus({
  status,
  announce = false
}: {
  status: BackendConnection['status']
  announce?: boolean
}): React.JSX.Element {
  return (
    <span className="shell-connection" aria-live={announce ? 'polite' : undefined}>
      Backend{' '}
      {status.tone === 'success' ? (
        <StatusIndicator status="online" label={status.label} />
      ) : (
        <Badge tone={status.tone}>{status.label}</Badge>
      )}
    </span>
  )
}
