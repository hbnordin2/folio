import { type HTMLAttributes, type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { cn } from '../lib/cn.ts'
import { TooltipProvider } from './tooltip.tsx'

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), [role="button"]:not([aria-disabled="true"])'

const controlsOf = (toolbar: HTMLElement): HTMLElement[] => [
  ...toolbar.querySelectorAll<HTMLElement>(`:scope ${FOCUSABLE}`),
]

/**
 * The WAI-ARIA toolbar pattern: the toolbar is one tab stop, and the arrow keys, Home and End move
 * focus between its controls. Focus starts on the first control.
 */
const moveFocus = (toolbar: HTMLElement, event: KeyboardEvent): void => {
  const controls = controlsOf(toolbar)
  const active = document.activeElement
  const current = active instanceof HTMLElement ? controls.indexOf(active) : -1
  if (current === -1) return
  const last = controls.length - 1
  const target: Readonly<Record<string, number>> = {
    ArrowRight: current === last ? 0 : current + 1,
    ArrowLeft: current === 0 ? last : current - 1,
    Home: 0,
    End: last,
  }
  const next = target[event.key]
  if (next === undefined) return
  event.preventDefault()
  for (const el of controls) el.tabIndex = -1
  const focus = controls[next]
  if (!focus) return
  focus.tabIndex = 0
  focus.focus()
}

export interface ToolbarProps extends HTMLAttributes<HTMLDivElement> {
  readonly variant?: 'fixed' | 'floating'
}

export const Toolbar = ({ variant = 'fixed', className, children, ...props }: ToolbarProps): ReactNode => {
  const ref = useRef<HTMLDivElement>(null)
  // One tab stop: unless a control inside already holds it, the first control does.
  useLayoutEffect(() => {
    const toolbar = ref.current
    if (!toolbar) return
    const controls = controlsOf(toolbar)
    const holder = controls.find(el => el.tabIndex === 0 && el === document.activeElement) ?? controls[0]
    for (const el of controls) el.tabIndex = el === holder ? 0 : -1
  })
  // @justified intent
  // Native listeners rather than JSX handlers: focus stays on the controls (roving tabindex), so
  // the toolbar itself must not become focusable, which a JSX key handler on it would demand.
  useEffect(() => {
    const toolbar = ref.current
    if (!toolbar) return
    const onKeyDown = (event: KeyboardEvent): void => {
      moveFocus(toolbar, event)
    }
    // Entering the toolbar: make the entered control the one tab stop.
    const onFocusIn = (event: FocusEvent): void => {
      const entered = event.target
      if (!(entered instanceof HTMLElement)) return
      for (const el of controlsOf(toolbar)) el.tabIndex = -1
      entered.tabIndex = 0
    }
    toolbar.addEventListener('keydown', onKeyDown)
    toolbar.addEventListener('focusin', onFocusIn)
    return () => {
      toolbar.removeEventListener('keydown', onKeyDown)
      toolbar.removeEventListener('focusin', onFocusIn)
    }
  }, [])
  return (
    <TooltipProvider>
      <div
        ref={ref}
        role="toolbar"
        className={cn('folio-theme folio-ui-toolbar', className)}
        data-variant={variant}
        {...props}
      >
        {children}
      </div>
    </TooltipProvider>
  )
}

export const ToolbarGroup = ({ children }: { readonly children: ReactNode }): ReactNode => {
  return <div className="folio-ui-toolbar-group">{children}</div>
}

export const ToolbarSeparator = (): ReactNode => {
  return <div className="folio-ui-separator" role="separator" aria-orientation="vertical" />
}

export const Spacer = (): ReactNode => {
  return <div className="folio-ui-spacer" />
}
