import { syntaxTree } from '@codemirror/language'
import type { ChangeSpec, EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

/** Blocks whose blank lines are content, not spacing between blocks. */
const KEEPS_BLANK_LINES = /^(?:FencedCode|CodeBlock|BlockMath|HTMLBlock|Table|CommentBlock)$/

export const insideBlankKeepingBlock = (state: EditorState, pos: number): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1); n; n = n.parent) {
    if (KEEPS_BLANK_LINES.test(n.name)) return true
  }
  return false
}

const isBlank = (state: EditorState, n: number): boolean => state.doc.line(n).text.trim() === ''

/** Whether line `n` is a break: blank and following a line with text, so one paragraph break. */
export const isSeparator = (state: EditorState, n: number): boolean =>
  n > 1 && isBlank(state, n) && !isBlank(state, n - 1) && !insideBlankKeepingBlock(state, state.doc.line(n).from)

/** Whether line `n` is an empty paragraph: any blank line between blocks that is not a break. */
export const isEmptyParagraph = (state: EditorState, n: number): boolean =>
  isBlank(state, n) && (n === 1 || isBlank(state, n - 1)) && !insideBlankKeepingBlock(state, state.doc.line(n).from)

/** Whether a line with text lies anywhere below line `n`. */
const blockBelow = (state: EditorState, n: number): boolean => {
  for (let below = n + 1; below <= state.doc.lines; below++) if (!isBlank(state, below)) return true
  return false
}

/**
 * The line breaks that make the blank line at `pos` a paragraph of its own once it has text, or
 * none on any other line. A run of blank lines shows one empty paragraph fewer than it has lines,
 * so giving one text takes one more line, wherever a block lies below. `replaced` says the text
 * takes the place of a selection, which already gave back the lines it held: then only text on
 * the very next line needs one.
 */
export const paragraphBreaks = (
  state: EditorState,
  pos: number,
  replaced: boolean,
): { before: string; after: string } => {
  const line = state.doc.lineAt(pos)
  if (line.text.trim() !== '' || insideBlankKeepingBlock(state, line.from)) return { before: '', after: '' }
  const nextHasText = line.number < state.doc.lines && !isBlank(state, line.number + 1)
  return {
    before: line.number > 1 && !isBlank(state, line.number - 1) ? '\n' : '',
    after: (replaced ? nextHasText : blockBelow(state, line.number)) ? '\n' : '',
  }
}

/**
 * The edit that follows deleting text and leaving line `pos` blank: the inverse of
 * `paragraphBreaks`. A line left where a break belongs goes, with the caret on the text above.
 */
export const afterEmptying = (state: EditorState, pos: number): { changes: ChangeSpec; cursor: number } => {
  const line = state.doc.lineAt(pos)
  const unchanged = { changes: [], cursor: pos }
  if (line.text.trim() !== '' || line.number === state.doc.lines) return unchanged
  if (isSeparator(state, line.number)) {
    const above = state.doc.line(line.number - 1)
    return { changes: { from: above.to, to: line.to }, cursor: above.to }
  }
  if (!isBlank(state, line.number + 1) || !blockBelow(state, line.number)) return unchanged
  if (insideBlankKeepingBlock(state, line.from)) return unchanged
  return { changes: { from: line.to, to: line.to + 1 }, cursor: pos }
}
