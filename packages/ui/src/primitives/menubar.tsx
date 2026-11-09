import { formatShortcut } from '@folio-editor/react'
import * as RadixMenubar from '@radix-ui/react-menubar'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import type { DropdownMenuItemProps } from './menu.tsx'

/**
 * A row of text menus, as Docs' File, Edit, View: one tab stop, the arrow keys move along it and
 * into the open menu. `value` is the open menu's label, empty when none is open.
 */
export const Menubar = ({
  label,
  value,
  onValueChange,
  children,
}: {
  readonly label: string
  readonly value: string
  readonly onValueChange: (value: string) => void
  readonly children: ReactNode
}): ReactNode => (
  <RadixMenubar.Root className="folio-ui-menubar" aria-label={label} value={value} onValueChange={onValueChange}>
    {children}
  </RadixMenubar.Root>
)

/** One menu of the bar: its title and its panel. */
export const MenubarMenu = ({
  label,
  children,
}: {
  readonly label: string
  readonly children: ReactNode
}): ReactNode => (
  <RadixMenubar.Menu value={label}>
    <RadixMenubar.Trigger className="folio-ui-menubar-trigger">{label}</RadixMenubar.Trigger>
    <RadixMenubar.Portal>
      <RadixMenubar.Content
        className="folio-theme folio-ui-menu"
        data-menubar=""
        align="start"
        sideOffset={4}
        aria-label={label}
      >
        {children}
      </RadixMenubar.Content>
    </RadixMenubar.Portal>
  </RadixMenubar.Menu>
)

/** An item with its icon, label and shortcut; with `checked`, a check item such as "Show outline". */
export const MenubarItem = ({
  label,
  icon,
  shortcut,
  active,
  disabled,
  onSelect,
}: DropdownMenuItemProps): ReactNode => (
  <RadixMenubar.Item
    className="folio-ui-menu-item"
    data-active={active === true ? 'true' : undefined}
    disabled={disabled}
    onSelect={onSelect}
  >
    <Icon name={icon} />
    <span className="folio-ui-menu-label">{label}</span>
    {shortcut === undefined ? null : <span className="folio-ui-menu-shortcut">{formatShortcut(shortcut)}</span>}
    {active === true ? <Icon name="check" className="folio-ui-menu-check" /> : null}
  </RadixMenubar.Item>
)

/** An item that opens a submenu to its side, as Docs' "Download ▸". */
export const MenubarSub = ({
  label,
  icon,
  children,
}: {
  readonly label: string
  readonly icon?: string | undefined
  readonly children: ReactNode
}): ReactNode => (
  <RadixMenubar.Sub>
    <RadixMenubar.SubTrigger className="folio-ui-menu-item">
      <Icon name={icon} />
      <span className="folio-ui-menu-label">{label}</span>
      <Icon name="chevron-right" className="folio-ui-menu-shortcut" />
    </RadixMenubar.SubTrigger>
    <RadixMenubar.Portal>
      <RadixMenubar.SubContent className="folio-theme folio-ui-menu" data-menubar="" sideOffset={2} aria-label={label}>
        {children}
      </RadixMenubar.SubContent>
    </RadixMenubar.Portal>
  </RadixMenubar.Sub>
)

/** A line between groups of items. */
export const MenubarSeparator = (): ReactNode => <RadixMenubar.Separator className="folio-ui-menu-separator" />
