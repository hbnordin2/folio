import type { ReactNode } from 'react'
import { DropdownMenuItem, DropdownMenuSeparator, DropdownMenuSub } from '../primitives/menu.tsx'
import { MenubarItem, MenubarSeparator, MenubarSub } from '../primitives/menubar.tsx'
import type { MenuNode } from './menu-tree.ts'

/** The primitives a menu tree draws with: the menu bar's or a dropdown's. */
interface MenuKit {
  readonly Item: typeof DropdownMenuItem
  readonly Sub: typeof MenubarSub
  readonly Separator: () => ReactNode
}

const MENUBAR: MenuKit = { Item: MenubarItem, Sub: MenubarSub, Separator: MenubarSeparator }
const DROPDOWN: MenuKit = { Item: DropdownMenuItem, Sub: DropdownMenuSub, Separator: DropdownMenuSeparator }

const renderNodes = (kit: MenuKit, items: readonly MenuNode[], close: () => void, path: string): ReactNode[] =>
  items.map((node, i) => {
    const key = `${path}/${String(i)}`
    if (node.kind === 'separator') return <kit.Separator key={key} />
    if (node.kind === 'custom') return <div key={key}>{node.render(close)}</div>
    if (node.kind === 'sub') {
      return (
        <kit.Sub key={key} label={node.label} icon={node.icon}>
          {renderNodes(kit, node.items, close, key)}
        </kit.Sub>
      )
    }
    return (
      <kit.Item
        key={key}
        label={node.label}
        icon={node.icon}
        shortcut={node.shortcut}
        active={node.checked === true}
        disabled={node.disabled === true}
        onSelect={node.run}
      />
    )
  })

/** A menu tree's items, drawn with the menu bar's primitives. `close` closes the open menu. */
export const MenubarNodes = ({
  items,
  close,
}: {
  readonly items: readonly MenuNode[]
  readonly close: () => void
}): ReactNode => renderNodes(MENUBAR, items, close, 'm')

/** A menu tree's items, drawn with a dropdown's primitives. `close` closes the dropdown. */
export const DropdownNodes = ({
  items,
  close,
}: {
  readonly items: readonly MenuNode[]
  readonly close: () => void
}): ReactNode => renderNodes(DROPDOWN, items, close, 'd')
