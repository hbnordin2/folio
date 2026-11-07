import { shortcutKeys } from '@folio-editor/react'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import { createContext, type ReactElement, type ReactNode, useContext } from 'react'
import { Kbd } from './kbd.tsx'

/** Whether a `TooltipProvider` is above, so a lone tooltip knows to bring its own. */
const ProvidedContext = createContext(false)

/** Wrap a toolbar or app once, so tooltips share one open delay as the pointer moves between them. */
export const TooltipProvider = ({ children }: { readonly children: ReactNode }): ReactNode => {
  return (
    <ProvidedContext.Provider value>
      <RadixTooltip.Provider delayDuration={300} skipDelayDuration={200}>
        {children}
      </RadixTooltip.Provider>
    </ProvidedContext.Provider>
  )
}

export interface TooltipProps {
  readonly label: ReactNode
  /** A CodeMirror key name such as `Mod-b`, shown in the platform's form. */
  readonly shortcut?: string | undefined
  /** The element the tooltip describes. It must accept a ref, as a `Button` does. */
  readonly children: ReactElement
}

/** A dark label with the shortcut, after TipTap's tooltip. */
export const Tooltip = ({ label, shortcut, children }: TooltipProps): ReactNode => {
  const provided = useContext(ProvidedContext)
  const tooltip = (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content className="folio-theme folio-ui-tooltip" side="bottom" sideOffset={6}>
          <span>{label}</span>
          {shortcut === undefined ? null : (
            <span className="folio-ui-tooltip-keys">
              {shortcutKeys(shortcut).map(key => (
                <Kbd key={key}>{key}</Kbd>
              ))}
            </span>
          )}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  )
  return provided ? tooltip : <TooltipProvider>{tooltip}</TooltipProvider>
}
