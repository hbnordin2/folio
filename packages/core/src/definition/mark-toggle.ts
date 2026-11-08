import { syntaxTree } from '@codemirror/language'
import { type ChangeSpec, EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

/** The text of a mark between its opening and closing delimiters. */
interface Instance {
  readonly node: SyntaxNode
  readonly contentFrom: number
  readonly contentTo: number
}

/** Every `node` mark overlapping `from`–`to`, with where its text starts and ends. */
const instances = (state: EditorState, node: string, from: number, to: number): Instance[] => {
  const out: Instance[] = []
  syntaxTree(state).iterate({
    from,
    to,
    enter: ref => {
      if (ref.name !== node) return true
      const open = ref.node.firstChild
      const close = open ? ref.node.getChildren(open.name).at(-1) : undefined
      if (open && close && close !== open && ref.to > from && ref.from < to) {
        out.push({ node: ref.node, contentFrom: open.to, contentTo: close.from })
      }
      return true
    },
  })
  return out
}

/** `from`–`to` without whitespace at its ends, which a delimiter cannot sit against. */
const trimmed = (state: EditorState, from: number, to: number): { from: number; to: number } => {
  const text = state.sliceDoc(from, to)
  const start = text.length - text.trimStart().length
  const end = text.trimEnd().length
  return end <= start ? { from, to } : { from: from + start, to: from + end }
}

const deleteDelimiters = (i: Instance): ChangeSpec[] => [
  { from: i.node.from, to: i.contentFrom },
  { from: i.contentTo, to: i.node.to },
]

/**
 * Toggle the mark `node`, written `delimiter`…`delimiter`, over the selection, as Docs does. When
 * every selected character already has the mark, the selection loses it, splitting the mark around
 * it. Otherwise the whole selection gets the mark once: marks inside it are unwrapped first, and
 * marks it cuts into are merged in.
 */
export const toggleMarkSpec = (
  state: EditorState,
  mark: { readonly node: string; readonly delimiter: string },
  range: { readonly from: number; readonly to: number },
): TransactionSpec => {
  const { from, to } = trimmed(state, range.from, range.to)
  const found = instances(state, mark.node, from, to)
  const inside = found.find(i => i.contentFrom <= from && i.contentTo >= to)
  const d = mark.delimiter
  if (inside) {
    // The parts kept on either side end at text, not space, so their delimiters still close.
    let leftEnd = from
    while (leftEnd > inside.contentFrom && /\s/.test(state.sliceDoc(leftEnd - 1, leftEnd))) leftEnd--
    let rightStart = to
    while (rightStart < inside.contentTo && /\s/.test(state.sliceDoc(rightStart, rightStart + 1))) rightStart++
    const changes: ChangeSpec[] = [
      leftEnd > inside.contentFrom ? { from: leftEnd, insert: d } : { from: inside.node.from, to: inside.contentFrom },
      rightStart < inside.contentTo ? { from: rightStart, insert: d } : { from: inside.contentTo, to: inside.node.to },
    ]
    return { changes, userEvent: 'input.format', selection: selectionAfter(state, changes, range) }
  }
  const start = Math.min(from, ...found.map(i => i.node.from))
  const end = Math.max(to, ...found.map(i => i.node.to))
  const changes: ChangeSpec[] = [
    { from: start, insert: d },
    ...found.flatMap(i => deleteDelimiters(i)),
    { from: end, insert: d },
  ]
  return { changes, userEvent: 'input.format', selection: selectionAfter(state, changes, range) }
}

/** The original selection, mapped through `changes`. */
const selectionAfter = (
  state: EditorState,
  changes: readonly ChangeSpec[],
  range: { readonly from: number; readonly to: number },
): EditorSelection => {
  const set = state.changes(changes)
  return EditorSelection.single(set.mapPos(range.from, 1), set.mapPos(range.to, -1))
}

/** The word holding `pos` strictly inside it, or `null` at a word's edge or between words. */
export const wordAround = (state: EditorState, pos: number): { from: number; to: number } | null => {
  const word = state.wordAt(pos)
  return word && word.from < pos && pos < word.to ? { from: word.from, to: word.to } : null
}
