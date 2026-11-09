import type { EmojiItem } from '@folio-editor/emoji'
import { type ReactNode, useEffect, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useCaretMenu } from './caret-menu.ts'
import type { SuggestionMenuStore } from './suggestion-menu-store.ts'

/** The `:` list: emoji matching what follows the colon, chosen with the arrow keys and Enter. */
export const EmojiMenu = ({ store }: { readonly store: SuggestionMenuStore<EmojiItem> }): ReactNode => {
  const { props, selected } = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const { setFloating, style, positioned } = useCaretMenu(props)
  useEffect(() => {
    document.querySelector('.folio-ui-emoji-menu [data-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [selected])
  if (!props || props.items.length === 0) return null
  return createPortal(
    <div
      ref={setFloating}
      style={style}
      data-positioned={positioned}
      className="folio-theme folio-ui-menu folio-ui-slash folio-ui-emoji-menu"
      role="listbox"
      aria-label="Emoji"
    >
      {props.items.map((item, index) => (
        <div
          key={item.emoji}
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
          <span aria-hidden="true">{item.emoji}</span>
          <span className="folio-ui-menu-label">{item.shortcode}</span>
        </div>
      ))}
    </div>,
    document.body,
  )
}
