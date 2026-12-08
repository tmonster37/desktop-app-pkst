import type { ReactNode } from 'react'
import { Button, LoadingSpinner } from './Controls'

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export function Card({
  title,
  description,
  header,
  footer,
  children,
  className = ''
}: {
  title?: ReactNode
  description?: ReactNode
  header?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <div className={`ds-card ${className}`}>
      {(title || description || header) && (
        <header className="ds-card-header">
          <div>
            {title && <h2>{title}</h2>}
            {description && <p>{description}</p>}
          </div>
          {header}
        </header>
      )}
      <div className="ds-card-body">{children}</div>
      {footer && <footer className="ds-card-footer">{footer}</footer>}
    </div>
  )
}

export function Badge({
  tone = 'neutral',
  children
}: {
  tone?: Tone
  children: ReactNode
}): React.JSX.Element {
  return (
    <span className="ds-badge" data-tone={tone}>
      {children}
    </span>
  )
}

const statuses = {
  available: ['Còn chỗ', 'success'],
  occupied: ['Đã đỗ', 'info'],
  online: ['Trực tuyến', 'success'],
  offline: ['Ngoại tuyến', 'danger'],
  active: ['Hoạt động', 'success'],
  expired: ['Hết hạn', 'warning'],
  locked: ['Bị khóa', 'danger'],
  unknown: ['Chưa xác định', 'neutral']
} satisfies Record<string, [string, Tone]>

export type DisplayStatus = keyof typeof statuses

export function StatusIndicator({
  status,
  label
}: {
  status: DisplayStatus
  label?: string
}): React.JSX.Element {
  const [defaultLabel, tone] = statuses[status]
  return (
    <Badge tone={tone}>
      <span className="ds-dot" aria-hidden="true" />
      {label ?? defaultLabel}
    </Badge>
  )
}

type StateProps = { title: string; description?: string; icon?: ReactNode }

export function EmptyState({
  title,
  description,
  icon,
  action
}: StateProps & { action?: ReactNode }): React.JSX.Element {
  return (
    <div className="ds-state" role="status">
      {icon && (
        <span className="ds-state-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <p>
        <strong>{title}</strong>
      </p>
      {description && <p>{description}</p>}
      {action}
    </div>
  )
}

export function ErrorState({
  title,
  description,
  icon,
  onRetry
}: StateProps & { onRetry?: () => void }): React.JSX.Element {
  return (
    <div className="ds-state ds-error" role="alert">
      {icon && (
        <span className="ds-state-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <p>
        <strong>{title}</strong>
      </p>
      {description && <p>{description}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  )
}

export function StatCard({
  title,
  value,
  icon,
  tone = 'neutral',
  description,
  loading = false
}: {
  title: string
  value: ReactNode
  icon?: ReactNode
  tone?: Tone
  description?: string
  loading?: boolean
}): React.JSX.Element {
  return (
    <article className="ds-stat" data-tone={tone}>
      <div className="ds-stat-head">
        <h2>{title}</h2>
        {icon && <span aria-hidden="true">{icon}</span>}
      </div>
      <div className="ds-stat-value" aria-busy={loading || undefined}>
        {loading ? <LoadingSpinner label={`Đang tải ${title}`} /> : value}
      </div>
      {description && <p>{description}</p>}
    </article>
  )
}
