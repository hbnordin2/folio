import type { Editor } from '@folio-editor/core'
import type { ReactNode } from 'react'

/** An item that runs something: a command, a dialog, a setting. */
export interface MenuAction {
  readonly kind: 'item'
  readonly label: string
  readonly icon?: string | undefined
  readonly shortcut?: string | undefined
  /** A check item's state, such as "Show outline", or the chosen one of a set, such as a mode. */
  readonly checked?: boolean
  readonly disabled?: boolean
  readonly run: () => void
}

/** A menu node: an action, a submenu, a separator, or custom content such as the table grid. */
export type MenuNode =
  | MenuAction
  | { readonly kind: 'sub'; readonly label: string; readonly icon?: string | undefined; readonly items: MenuNode[] }
  | { readonly kind: 'separator' }
  | { readonly kind: 'custom'; readonly label: string; readonly render: (close: () => void) => ReactNode }

/** One menu of the bar, such as File. */
export interface TopMenu {
  readonly label: string
  readonly items: MenuNode[]
}

export const separator: MenuNode = { kind: 'separator' }

/**
 * An action for an installed feature, with its metadata's icon and shortcut, or nothing when no
 * extension describes it. `label` replaces the feature's own name where Docs words it differently.
 */
export const featureItem = (
  editor: Editor,
  feature: string,
  run: () => void,
  overrides: { readonly label?: string; readonly checked?: boolean } = {},
): MenuAction[] => {
  const meta = editor.getMeta(feature)
  if (!meta) return []
  return [
    { kind: 'item', label: overrides.label ?? meta.label, icon: meta.icon, shortcut: meta.shortcut, run, ...overrides },
  ]
}

/** A submenu, or nothing when none of its items is installed. */
export const submenu = (label: string, items: MenuNode[], icon?: string): MenuNode[] =>
  items.some(i => i.kind !== 'separator') ? [{ kind: 'sub', label, icon, items: tidy(items) }] : []

/** `items` without separators at either end or next to each other. */
export const tidy = (items: readonly MenuNode[]): MenuNode[] => {
  const out: MenuNode[] = []
  for (const item of items) {
    const last = out.at(-1)
    if (item.kind === 'separator' && (last === undefined || last.kind === 'separator')) continue
    out.push(item)
  }
  while (out.at(-1)?.kind === 'separator') out.pop()
  return out
}

/** Every action in `menus` with the path to it, such as "Format › Text › Strikethrough". */
export const flattenMenus = (menus: readonly TopMenu[]): { readonly path: string; readonly action: MenuAction }[] => {
  const out: { path: string; action: MenuAction }[] = []
  const walk = (items: readonly MenuNode[], path: string): void => {
    for (const item of items) {
      if (item.kind === 'item') out.push({ path: `${path} › ${item.label}`, action: item })
      else if (item.kind === 'sub') walk(item.items, `${path} › ${item.label}`)
    }
  }
  for (const menu of menus) walk(menu.items, menu.label)
  return out
}
