import type { SuggestionProps, SuggestionRenderer } from '@folio-editor/core'

export interface SuggestionMenuState<Item> {
  readonly props: SuggestionProps<Item> | null
  readonly selected: number
}

/**
 * Connects a suggestion to React. The renderer callbacks write here, a menu reads with
 * `useSyncExternalStore`, and arrow keys and Enter arrive through `onKeyDown`.
 */
export class SuggestionMenuStore<Item> {
  #state: SuggestionMenuState<Item> = { props: null, selected: 0 }
  readonly #listeners = new Set<() => void>()

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  readonly getSnapshot = (): SuggestionMenuState<Item> => this.#state

  readonly choose = (index: number): void => {
    const item = this.#state.props?.items[index]
    if (item !== undefined) this.#state.props?.command(item)
  }

  /** The renderer to pass to the suggestion's `render` option. */
  readonly renderer = (): SuggestionRenderer<Item> => ({
    onStart: props => {
      this.#set({ props, selected: 0 })
    },
    onUpdate: props => {
      this.#set({ props, selected: Math.min(this.#state.selected, Math.max(0, props.items.length - 1)) })
    },
    onExit: () => {
      this.#set({ props: null, selected: 0 })
    },
    onKeyDown: ({ event }) => {
      const count = this.#state.props?.items.length ?? 0
      if (count === 0) return false
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const step = event.key === 'ArrowDown' ? 1 : -1
        this.#set({ ...this.#state, selected: (this.#state.selected + step + count) % count })
        return true
      }
      if (event.key === 'Enter' || event.key === 'Tab') {
        this.choose(this.#state.selected)
        return true
      }
      return false
    },
  })

  #set(state: SuggestionMenuState<Item>): void {
    this.#state = state
    for (const listener of this.#listeners) listener()
  }
}
