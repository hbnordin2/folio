import type { EmojiItem } from '@folio-editor/emoji'
import type { ReactNode } from 'react'
import { SuggestionList } from './suggestion-list.tsx'
import type { SuggestionMenuStore } from './suggestion-menu-store.ts'

/** The `:` list: emoji matching what follows the colon. */
export const EmojiMenu = ({ store }: { readonly store: SuggestionMenuStore<EmojiItem> }): ReactNode => (
  <SuggestionList
    store={store}
    label="Emoji"
    keyOf={item => item.emoji}
    renderItem={item => (
      <>
        <span aria-hidden="true">{item.emoji}</span>
        <span className="folio-ui-menu-label">{item.shortcode}</span>
      </>
    )}
  />
)
