import { autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/react'
import type { SuggestionProps } from '@folio-editor/core'
import { type CSSProperties, useEffect, useState } from 'react'

/** The gap between the cursor and the menu, in pixels. */
const MENU_OFFSET = 6

export interface CaretMenu {
  readonly setFloating: (element: HTMLDivElement | null) => void
  readonly style: CSSProperties
  /** Set on the menu's element once it is placed, so its entrance starts where it belongs. */
  readonly positioned: '' | undefined
}

/** Keep a suggestion's menu below its trigger, hidden until it has been placed there. */
export const useCaretMenu = <Item>(props: SuggestionProps<Item> | null): CaretMenu => {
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
  return {
    setFloating,
    style: isPositioned ? floatingStyles : { ...floatingStyles, visibility: 'hidden' },
    positioned: isPositioned ? '' : undefined,
  }
}
