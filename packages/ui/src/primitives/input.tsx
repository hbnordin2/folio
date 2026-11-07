import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from '../lib/cn.ts'

/** A borderless input for popovers, as in TipTap's link popover. */
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...props },
  ref,
): ReactNode {
  return <input ref={ref} className={cn('folio-ui-input', className)} {...props} />
})
