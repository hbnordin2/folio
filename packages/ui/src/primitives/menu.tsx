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
  onCloseAutoFocus,
}: {
  readonly children: ReactNode
  readonly label: string
  /** Where focus goes on close, when the trigger cannot take it. */
  readonly onCloseAutoFocus?: (event: Event) => void
}): ReactNode => {
  return (
    <RadixMenu.Portal>
      <RadixMenu.Content
        className="folio-theme folio-ui-menu"
        align="start"
        sideOffset={6}
        aria-label={label}
        {...(onCloseAutoFocus && { onCloseAutoFocus })}
      >
        {children}
      </RadixMenu.Content>
    </RadixMenu.Portal>
  )
}

export interface DropdownMenuItemProps {
  readonly label: string
  readonly icon?: string | undefined
  readonly shortcut?: string | undefined
  /** A short line under the label, for choices that need telling apart. */
  readonly description?: string | undefined
  readonly active?: boolean
  readonly disabled?: boolean
  readonly onSelect: () => void
}

/** An item with its icon, label, shortcut, and a check when it is the active choice. */
export const DropdownMenuItem = ({
  label,
  icon,
  shortcut,
  description,
  active,
  disabled,
  onSelect,
}: DropdownMenuItemProps): ReactNode => {
  return (
    <RadixMenu.Item
      className="folio-ui-menu-item"
      data-active={active === true ? 'true' : undefined}
      data-described={description === undefined ? undefined : ''}
      disabled={disabled}
      onSelect={onSelect}
    >
      <Icon name={icon} />
      <span className="folio-ui-menu-label">
        {label}
        {description === undefined ? null : <span className="folio-ui-menu-description">{description}</span>}
      </span>
      {shortcut === undefined ? null : <span className="folio-ui-menu-shortcut">{formatShortcut(shortcut)}</span>}
      {active === true ? <Icon name="check" className="folio-ui-menu-check" /> : null}
    </RadixMenu.Item>
  )
}

/** An item that opens a submenu to its side, as Docs' "Format options ▸". */
export const DropdownMenuSub = ({
  label,
  icon,
  children,
}: {
  readonly label: string
  readonly icon?: string | undefined
  readonly children: ReactNode
}): ReactNode => (
  <RadixMenu.Sub>
    <RadixMenu.SubTrigger className="folio-ui-menu-item">
      <Icon name={icon} />
      <span className="folio-ui-menu-label">{label}</span>
      <Icon name="chevron-right" className="folio-ui-menu-shortcut" />
    </RadixMenu.SubTrigger>
    <RadixMenu.Portal>
      <RadixMenu.SubContent className="folio-theme folio-ui-menu" sideOffset={2} aria-label={label}>
        {children}
      </RadixMenu.SubContent>
    </RadixMenu.Portal>
  </RadixMenu.Sub>
)

/** A line between groups of items. */
export const DropdownMenuSeparator = (): ReactNode => <RadixMenu.Separator className="folio-ui-menu-separator" />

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
