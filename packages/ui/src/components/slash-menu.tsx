import { autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/react'
import type { SlashItem } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from '../icons.tsx'
import type { SlashMenuStore } from './slash-menu-store.ts'

const ICON_FOR: Readonly<Record<string, string>> = {
  Text: 'pilcrow',
  'Heading 1': 'heading-1',
  'Heading 2': 'heading-2',
  'Heading 3': 'heading-3',
  'Bullet list': 'list',
  'Numbered list': 'list-ordered',
  'Task list': 'list-todo',
  Quote: 'text-quote',
  Callout: 'info',
  Toggle: 'info',
  'Code block': 'square-code',
  Table: 'table',
  Divider: 'minus',
}

/** The gap between the cursor and the menu, in pixels. */
const MENU_OFFSET = 6

/** Each item with the group heading to show above it: the first item of each group has one. */
const withHeadings = (items: readonly SlashItem[]): { readonly item: SlashItem; readonly heading: string | null }[] => {
  let group = ''
  return items.map(item => {
    const heading = item.group !== undefined && item.group !== group ? item.group : null
    if (heading !== null) group = heading
    return { item, heading }
  })
}

/** The `/` menu: grouped blocks, filtered as you type, chosen with the arrow keys and Enter. */
export const SlashMenu = ({ store }: { readonly store: SlashMenuStore }): ReactNode => {
  const { props, selected } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const editor = useCurrentEditor()
  const [floating, setFloating] = useState<HTMLDivElement | null>(null)
  const { refs, floatingStyles, isPositioned } = useFloating({
    open: props !== null,
    placement: 'bottom-start',
    // `transform` is left to the menu's entrance, which would otherwise override where this puts it.
    transform: false,
    middleware: [offset(MENU_OFFSET), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
    elements: { floating },
  })
  useEffect(() => {
    refs.setPositionReference(props ? { getBoundingClientRect: () => props.clientRect() ?? new DOMRect() } : null)
  }, [props, refs])
  useEffect(() => {
    document.querySelector('.folio-ui-slash [data-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  if (!props || !editor) return null
  return createPortal(
    <div
      ref={setFloating}
      style={isPositioned ? floatingStyles : { ...floatingStyles, visibility: 'hidden' }}
      data-positioned={isPositioned ? '' : undefined}
      className="folio-theme folio-ui-menu folio-ui-slash"
      role="listbox"
      aria-label="Insert block"
    >
      {props.items.length === 0 ? <div className="folio-ui-slash-empty">No matching blocks</div> : null}
      {withHeadings(props.items).map(({ item, heading }, index) => (
        <div key={item.title}>
          {heading === null ? null : <div className="folio-ui-menu-heading">{heading}</div>}
          <div
            role="option"
            tabIndex={-1}
            aria-selected={index === selected}
            data-selected={index === selected ? 'true' : undefined}
            className="folio-ui-menu-item"
            onMouseDown={event => {
              event.preventDefault()
              store.choose(index)
            }}
          >
            <Icon name={ICON_FOR[item.title] ?? 'pilcrow'} />
            <span className="folio-ui-menu-label">{item.title}</span>
            {item.markdown === undefined || editor.markdownShortcuts === 'none' ? null : (
              <span className="folio-ui-menu-shortcut" aria-hidden="true">
                {item.markdown}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>,
    document.body,
  )
}
