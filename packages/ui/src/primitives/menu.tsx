import { formatShortcut } from '@folio-editor/react'
import * as RadixMenu from '@radix-ui/react-dropdown-menu'
import * as RadixPopover from '@radix-ui/react-popover'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'

export const DropdownMenu: typeof RadixMenu.Root = RadixMenu.Root
export const DropdownMenuTrigger: typeof RadixMenu.Trigger = RadixMenu.Trigger

/** A menu panel: fades and zooms in over 150ms, from the side it opens on. */
export const DropdownMenuContent = ({
  children,
  label,
}: {
  readonly children: ReactNode
  readonly label: string
}): ReactNode => {
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content className="folio-theme folio-ui-menu" align="start" sideOffset={6} aria-label={label}>
        {children}
      </RadixMenu.Content>
    </RadixMenu.Portal>
  )
}

export interface DropdownMenuItemProps {
  readonly label: string
  readonly icon?: string | undefined
  readonly shortcut?: string | undefined
  readonly active?: boolean
  readonly disabled?: boolean
  readonly onSelect: () => void
}

/** An item with its icon, label, shortcut, and a check when it is the active choice. */
export const DropdownMenuItem = ({
  label,
  icon,
  shortcut,
  active,
  disabled,
  onSelect,
}: DropdownMenuItemProps): ReactNode => {
  return (
    <RadixMenu.Item
      className="folio-ui-menu-item"
      data-active={active === true ? 'true' : undefined}
      disabled={disabled}
      onSelect={onSelect}
    >
      <Icon name={icon} />
      <span className="folio-ui-menu-label">{label}</span>
      {shortcut === undefined ? null : <span className="folio-ui-menu-shortcut">{formatShortcut(shortcut)}</span>}
      {active === true ? <Icon name="check" className="folio-ui-menu-check" /> : null}
    </RadixMenu.Item>
  )
}

export const DropdownMenuLabel = ({ children }: { readonly children: ReactNode }): ReactNode => {
  return <RadixMenu.Label className="folio-ui-menu-heading">{children}</RadixMenu.Label>
}

export const Popover: typeof RadixPopover.Root = RadixPopover.Root
export const PopoverTrigger: typeof RadixPopover.Trigger = RadixPopover.Trigger
export const PopoverAnchor: typeof RadixPopover.Anchor = RadixPopover.Anchor

/** A popover panel with the menu's motion. Focus moves into it when it opens. */
export const PopoverContent = ({
  children,
  label,
}: {
  readonly children: ReactNode
  readonly label: string
}): ReactNode => {
  return (
    <RadixPopover.Portal>
      <RadixPopover.Content className="folio-theme folio-ui-popover" align="start" sideOffset={6} aria-label={label}>
        {children}
      </RadixPopover.Content>
    </RadixPopover.Portal>
  )
}
