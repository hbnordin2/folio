import { formatShortcut, useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Input } from '../primitives/input.tsx'
import { Modal } from '../primitives/modal.tsx'
import { flattenMenus, type MenuAction, type TopMenu } from './menu-tree.ts'

/** How many matches the search lists. */
const SHOWN = 8

/** The matching items, each a button that runs it. */
const Results = ({
  matches,
  run,
}: {
  readonly matches: readonly { readonly path: string; readonly action: MenuAction }[]
  readonly run: (index: number) => void
}): ReactNode => (
  <ul className="folio-ui-menu-search" aria-label="Menu items">
    {matches.map(({ path, action }, i) => (
      <li key={path}>
        <button
          type="button"
          className="folio-ui-menu-search-item"
          onClick={() => {
            run(i)
          }}
        >
          <span>{path}</span>
          {action.shortcut === undefined ? null : <kbd className="folio-ui-kbd">{formatShortcut(action.shortcut)}</kbd>}
        </button>
      </li>
    ))}
  </ul>
)

/**
 * Docs' "Search the menus" (Alt+/): every menu item, found by any word of its path, such as
 * "strike" for Format › Text › Strikethrough. Enter runs the first match.
 */
export const MenuSearch = ({ menus }: { readonly menus: () => readonly TopMenu[] }): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  useEffect(
    () =>
      editor?.on('dialog', ({ name }) => {
        if (name === 'menuSearch') setOpen(true)
      }),
    [editor],
  )
  if (!editor || !open) return null
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = flattenMenus(menus())
    .filter(({ path, action }) => action.disabled !== true && words.every(w => path.toLowerCase().includes(w)))
    .slice(0, SHOWN)
  const close = (): void => {
    setOpen(false)
    setQuery('')
  }
  const run = (index: number): void => {
    const match = matches[index]
    close()
    match?.action.run()
  }
  return (
    <Modal label="Search the menus" onClose={close}>
      <form
        onSubmit={event => {
          event.preventDefault()
          run(0)
        }}
      >
        <Input
          aria-label="Search the menus"
          placeholder="Search the menus"
          value={query}
          onChange={event => {
            setQuery(event.target.value)
          }}
        />
      </form>
      {words.length === 0 ? null : <Results matches={matches} run={run} />}
    </Modal>
  )
}
