import type { ReactNode } from 'react'
import { SuggestionList } from './suggestion-list.tsx'
import type { SuggestionMenuStore } from './suggestion-menu-store.ts'

/** The `@` list: people matching what follows the at sign. */
export const MentionMenu = ({ store }: { readonly store: SuggestionMenuStore<string> }): ReactNode => (
  <SuggestionList
    store={store}
    label="People"
    keyOf={name => name}
    renderItem={name => <span className="folio-ui-menu-label">{name}</span>}
  />
)
