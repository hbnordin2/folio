import { type ReactNode, useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useCaretMenu } from './caret-menu.ts'
import type { SuggestionMenuStore } from './suggestion-menu-store.ts'

export interface SuggestionListProps<Item> {
  readonly store: SuggestionMenuStore<Item>
  readonly label: string
  readonly keyOf: (item: Item) => string
  readonly renderItem: (item: Item) => ReactNode
}

/** A typed trigger's matches at the caret, chosen with the arrow keys and Enter. Empty, it is not shown. */
export const SuggestionList = <Item,>({ store, label, keyOf, renderItem }: SuggestionListProps<Item>): ReactNode => {
  const { props, selected } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const { setFloating, style, positioned } = useCaretMenu(props)
  useEffect(() => {
    document.querySelector('.folio-ui-suggestion [data-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  if (!props || props.items.length === 0) return null
  return createPortal(
    <div
      ref={setFloating}
      style={style}
      data-positioned={positioned}
      className="folio-theme folio-ui-menu folio-ui-slash folio-ui-suggestion"
      role="listbox"
      aria-label={label}
    >
      {props.items.map((item, index) => (
        <div
          key={keyOf(item)}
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
          {renderItem(item)}
        </div>
      ))}
    </div>,
    document.body,
  )
}
