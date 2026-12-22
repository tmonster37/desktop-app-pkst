import { useEffect, useId, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Controls'

export function DetailPane({
  open,
  title,
  subtitle,
  onClose,
  headerActions,
  footer,
  children
}: {
  open: boolean
  title: string
  subtitle?: ReactNode
  onClose: () => void
  headerActions?: ReactNode
  footer?: ReactNode
  children: ReactNode
}): React.JSX.Element | null {
  const titleId = useId()

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <>
      <div className="ws-detail-backdrop" aria-hidden="true" onClick={onClose} />
      <aside className="ws-detail-pane" role="region" aria-labelledby={titleId}>
        <header className="ws-detail-header">
          <div className="ws-detail-heading">
            <h2 id={titleId}>{title}</h2>
            {subtitle && <div className="ws-detail-subtitle">{subtitle}</div>}
          </div>
          <div className="ws-detail-header-actions">
            {headerActions}
            <Button
              variant="ghost"
              size="sm"
              className="ws-detail-close"
              aria-label="Đóng chi tiết"
              onClick={onClose}
              icon={<X size={16} />}
            >
              Đóng
            </Button>
          </div>
        </header>
        <div className="ws-detail-body">{children}</div>
        {footer && <footer className="ws-detail-footer">{footer}</footer>}
      </aside>
    </>
  )
}
