import { type ReactNode, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

export interface ModalProps {
  readonly label: string
  readonly onClose: () => void
  readonly children: ReactNode
}

/**
 * A dialog over the page, as Docs draws its dialogs: a dimmed backdrop, a titled panel, Escape or a
 * click outside to close, and focus inside while it is open, back where it was after.
 */
export const Modal = ({ label, onClose, children }: ModalProps): ReactNode => {
  const panel = useRef<HTMLDivElement>(null)
  // The latest `onClose`, so a parent that makes a new one each render does not reset focus.
  const close = useRef(onClose)
  useEffect(() => {
    close.current = onClose
  })
  useEffect(() => {
    const before = document.activeElement
    // The first field of the body, ahead of the close button in the head.
    const body = panel.current?.querySelector<HTMLElement>(
      ':scope > :not(.folio-ui-modal-head):is(input, button, [tabindex]), :scope > :not(.folio-ui-modal-head) :is(input, button, [tabindex])',
    )
    const first = body ?? panel.current?.querySelector<HTMLElement>('input, button, [tabindex]')
    first?.focus()
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') close.current()
    }
    const onPointer = (event: MouseEvent): void => {
      if (event.target instanceof Node && panel.current?.contains(event.target) !== true) close.current()
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onPointer)
      if (before instanceof HTMLElement) before.focus()
    }
  }, [])
  return createPortal(
    <div className="folio-theme folio-ui-modal-backdrop">
      <div ref={panel} className="folio-ui-modal" role="dialog" aria-modal="true" aria-label={label}>
        <div className="folio-ui-modal-head">
          <h2 className="folio-ui-modal-title">{label}</h2>
          <button type="button" className="folio-ui-view-button" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
