import { EditorSelection, type SelectionRange } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { isSeparator } from './blank-lines.ts'

/** Pixels inside a line's own box, so a coordinate there cannot fall on the neighbouring line. */
const INSIDE = 1

/** Where `range` lands going past the break next to it, at its column, or `null` if it stays clear of one. */
const pastBreak = (view: EditorView, range: SelectionRange, forward: boolean): SelectionRange | null => {
  const { state } = view
  const { doc } = state
  const from = doc.lineAt(range.head).number
  const step = forward ? 1 : -1
  const beyond = from + step + step
  if (beyond < 1 || beyond > doc.lines || !isSeparator(state, from + step)) return null
  if (doc.lineAt(view.moveVertically(range, forward).head).number === from) return null
  const content = view.contentDOM.getBoundingClientRect()
  const goal =
    range.goalColumn ??
    (view.coordsAtPos(range.head, range.assoc === 0 ? 1 : range.assoc)?.left ?? content.left) - content.left
  const block = view.lineBlockAt(doc.line(beyond).from)
  const y = view.documentTop + (forward ? block.top + INSIDE : block.bottom - INSIDE)
  const head = view.posAtCoords({ x: content.left + goal, y }, false)
  return EditorSelection.range(head, head, goal)
}

/**
 * Up or Down over a break. The break is one unit to the caret, so CodeMirror's own move snaps to
 * an edge of it and loses the column. Everything else is left to CodeMirror's keymap.
 */
export const crossBreak =
  (forward: boolean, extend: boolean) =>
  (view: EditorView): boolean => {
    const main = view.state.selection.main
    if (view.state.selection.ranges.length > 1 || (!extend && !main.empty)) return false
    const target = pastBreak(view, main, forward)
    if (!target) return false
    view.dispatch({
      // A whole selection: a bare range would be read as an anchor and head, dropping the column.
      selection: EditorSelection.create([
        extend ? EditorSelection.range(main.anchor, target.head, target.goalColumn) : target,
      ]),
      userEvent: 'select',
      scrollIntoView: true,
    })
    return true
  }
