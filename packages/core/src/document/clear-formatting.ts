import { syntaxTree } from '@codemirror/language'
import type { ChangeSpec, EditorState } from '@codemirror/state'
import { delimitersOf } from './document-syntax.ts'

/**
 * The edits that remove inline formatting from `from`–`to`, keeping the text, as Docs' clear
 * formatting does. Formatting that reaches outside the range keeps its outside parts.
 */
export const clearFormattingChanges = (state: EditorState, from: number, to: number): ChangeSpec[] => {
  const changes: ChangeSpec[] = []
  syntaxTree(state).iterate({
    from,
    to,
    enter: ref => {
      const open = ref.node.firstChild
      const close = open ? ref.node.getChildren(open.name).at(-1) : undefined
      const delimited = close !== undefined && close !== open && open?.name.endsWith('Mark') === true
      if (!delimited || ref.to <= from || ref.from >= to) return true
      const marks = delimitersOf(state, ref.node)
      // Only marks written the same on both sides, such as `**` or `~~`: links keep their address.
      if (marks.open !== marks.close) return true
      // The parts kept outside the range end at text, not space, so their delimiters still close.
      let left = Math.max(from, open.to)
      while (left > open.to && /\s/.test(state.sliceDoc(left - 1, left))) left--
      let right = Math.min(to, close.from)
      while (right < close.from && /\s/.test(state.sliceDoc(right, right + 1))) right++
      changes.push(
        left > open.to ? { from: left, insert: marks.close } : { from: ref.from, to: open.to },
        right < close.from ? { from: right, insert: marks.open } : { from: close.from, to: ref.to },
      )
      return true
    },
  })
  return changes
}
