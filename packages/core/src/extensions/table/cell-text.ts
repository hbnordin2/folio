import { Annotation } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/** Marks a cell editor's transaction as coming from the table, so it is not written back. */
export const fromTable: ReturnType<typeof Annotation.define<boolean>> = Annotation.define<boolean>()

/**
 * Bring the cell editor to `text`, changing only the part that differs so the caret stays. A table
 * stores a cell trimmed, so a space just typed at the cell's edge is not a difference.
 */
export const syncCellText = (view: EditorView, text: string): void => {
  const current = view.state.doc.toString()
  if (current.trim() === text) return
  let from = 0
  while (from < current.length && from < text.length && current[from] === text[from]) from++
  let tail = 0
  while (
    tail < current.length - from &&
    tail < text.length - from &&
    current[current.length - 1 - tail] === text[text.length - 1 - tail]
  ) {
    tail++
  }
  view.dispatch({
    changes: { from, to: current.length - tail, insert: text.slice(from, text.length - tail) },
    annotations: fromTable.of(true),
  })
}
