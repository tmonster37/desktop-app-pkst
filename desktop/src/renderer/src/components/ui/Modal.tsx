import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { Button } from './Controls'

export function Modal({
  open,
  title,
  description,
  children,
  footer,
  onClose
}: {
  open: boolean
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  onClose: () => void
}): React.JSX.Element {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useLayoutEffect(() => {
    const node = dialog.current
    if (!open || !node) return
    const previous = document.activeElement
    node.showModal()
    return () => {
      node.close()
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="ds-modal"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <header className="ds-card-header">
        <div>
          <h2 id={titleId}>{title}</h2>
          {description && <p id={descriptionId}>{description}</p>}
        </div>
        <Button variant="ghost" size="sm" onClick={onClose}>
          Đóng
        </Button>
      </header>
      <div className="ds-card-body">{children}</div>
      {footer && <footer className="ds-card-footer">{footer}</footer>}
    </dialog>
  )
}
