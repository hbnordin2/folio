import type { SlashItem } from '@folio-editor/core'
import { SuggestionMenuStore } from './suggestion-menu-store.ts'

/** Connects `SlashCommand` to React. */
export const SlashMenuStore = SuggestionMenuStore<SlashItem>
export type SlashMenuStore = SuggestionMenuStore<SlashItem>
