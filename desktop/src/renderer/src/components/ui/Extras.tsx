import { useId, useState, type ReactNode } from 'react'
import { Button, Input, type InputProps } from './Controls'
import { Modal } from './Modal'

export function SearchInput(props: Omit<InputProps, 'type'>): React.JSX.Element {
  return <Input {...props} type="search" />
}

export function Pagination({
  page,
  pageCount,
  onChange
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}): React.JSX.Element | null {
  if (pageCount < 2) return null

  return (
    <nav className="ds-pagination" aria-label="Phân trang">
      <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Trước
      </Button>
      <span aria-live="polite">
        Trang {page}/{pageCount}
      </span>
      <Button
        size="sm"
        variant="outline"
        disabled={page >= pageCount}
        onClick={() => onChange(page + 1)}
      >
        Sau
      </Button>
    </nav>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  children,
  onClose,
  onConfirm
}: {
  open: boolean
  title: string
  description?: string
  children: ReactNode
  onClose: () => void
  onConfirm: () => void
}): React.JSX.Element {
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Hủy
          </Button>
          <Button onClick={onConfirm}>Xác nhận</Button>
        </>
      }
    >
      {children}
    </Modal>
  )
}

export function Toast({
  message,
  onDismiss
}: {
  message: string
  onDismiss: () => void
}): React.JSX.Element | null {
  if (!message) return null
  return (
    <div className="ds-toast">
      <span role="status">{message}</span>
      <Button size="sm" variant="ghost" onClick={onDismiss}>
        Đóng
      </Button>
    </div>
  )
}

export function Skeleton(): React.JSX.Element {
  return <span className="ds-skeleton" aria-hidden="true" />
}

export function Tooltip({ label, text }: { label: string; text: string }): React.JSX.Element {
  const [dismissed, setDismissed] = useState(false)
  const id = useId()
  return (
    <span
      className="ds-tooltip"
      data-dismissed={dismissed}
      onPointerEnter={() => setDismissed(false)}
      onFocus={() => setDismissed(false)}
      onKeyDown={(event) => {
        if (event.key === 'Escape') setDismissed(true)
      }}
    >
      <Button
        variant="ghost"
        size="sm"
        aria-label={label}
        aria-describedby={dismissed ? undefined : id}
      >
        ?
      </Button>
      <span className="ds-tooltip-content" id={id} role="tooltip">
        {text}
      </span>
    </span>
  )
}

export function PageHeader({
  title,
  description,
  actions,
  className = ''
}: {
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <header className={`ds-page-header ${className}`}>
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions}
    </header>
  )
}
