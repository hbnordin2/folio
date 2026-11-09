import { type ChangeSet, EditorSelection } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { ResolvedPreview } from '../preview/preview-plugin.ts'
import { afterEmptying } from './blank-lines.ts'
import { deleteVisibleChanges, emptyFormattingChanges, growOverEmptied } from './document-syntax.ts'

interface Range {
  readonly from: number
  readonly to: number
}

/**
 * Dispatch `set`, a deletion starting at `from` in the current state, and remove formatting it left
 * empty. A deletion that took text and left its line blank gives back that line's blank line.
 */
const finishDeletion = (view: EditorView, set: ChangeSet, range: Range, userEvent: string): void => {
  const { state } = view
  const mid = state.update({ changes: set }).state
  const at = set.mapPos(range.from, -1)
  const cleanup = mid.changes(emptyFormattingChanges(mid, at))
  const tidied = mid.update({ changes: cleanup }).state
  const pos = cleanup.mapPos(at, -1)
  const tookText = state.sliceDoc(range.from, range.to).trim() !== ''
  const { changes, cursor } = tookText ? afterEmptying(tidied, pos) : { changes: [], cursor: pos }
  view.dispatch({
    changes: set.compose(cleanup).compose(tidied.changes(changes)),
    selection: EditorSelection.cursor(cursor),
    userEvent,
    scrollIntoView: true,
  })
}

/** Delete what the reader sees in the selection, keeping formatting that continues outside it. */
export const deleteSelection = (
  view: EditorView,
  resolved: ResolvedPreview,
  userEvent = 'delete.selection',
): boolean => {
  const selected = view.state.selection.main
  const range = growOverEmptied(view.state, selected.from, selected.to)
  finishDeletion(
    view,
    view.state.changes(deleteVisibleChanges(view.state, resolved, range.from, range.to)),
    range,
    userEvent,
  )
  return true
}

/** Delete `range` grown over formatting it empties, then remove formatting left empty. */
export const deleteChars = (view: EditorView, range: Range, userEvent: string): void => {
  const grown = growOverEmptied(view.state, range.from, range.to)
  finishDeletion(view, view.state.changes(grown), grown, userEvent)
}
