import type { ReactNode } from 'react'

/** One key of a shortcut. */
export const Kbd = ({ children }: { readonly children: ReactNode }): ReactNode => {
  return <kbd className="folio-ui-kbd">{children}</kbd>
}
