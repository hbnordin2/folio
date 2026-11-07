import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from 'react'
import { cn } from '../lib/cn.ts'
import { Tooltip } from './tooltip.tsx'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows the button as pressed, and sets `aria-pressed`. */
  readonly active?: boolean
  readonly size?: 'small' | 'medium'
  /** A tooltip label. The button's accessible name is `aria-label`, or this label. */
  readonly tooltip?: string
  readonly shortcut?: string | undefined
}

/**
 * TipTap's toolbar button: 32px, 12px radius, a ghost background that eases in on hover. It keeps
 * focus in the editor when pressed with the mouse, so a click does not lose the selection.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { active, size = 'medium', tooltip, shortcut, className, children, onMouseDown, ...props },
  ref,
): ReactNode {
  const button = (
    <button
      ref={ref}
      type="button"
      className={cn('folio-ui-button', className)}
      data-size={size}
      data-active={active === true ? 'true' : undefined}
      aria-pressed={active}
      aria-label={props['aria-label'] ?? tooltip}
      onMouseDown={event => {
        event.preventDefault()
        onMouseDown?.(event)
      }}
      {...props}
    >
      {children}
    </button>
  )
  return tooltip === undefined ? (
    button
  ) : (
    <Tooltip label={tooltip} shortcut={shortcut}>
      {button}
    </Tooltip>
  )
})
