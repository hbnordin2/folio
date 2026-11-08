import { syntaxTree } from '@codemirror/language'
import { type ChangeSpec, EditorSelection, type EditorState, type Line, type TransactionSpec } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import { isFormatting, prefixLength } from '../document/document-syntax.ts'

interface Part {
  readonly from: number
  readonly to: number
}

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

/** Whether the mark's text holds all of `part`. */
const covers = (instance: Instance, part: Part): boolean =>
  instance.contentFrom <= part.from && instance.contentTo >= part.to

/** `from`–`to` without whitespace at its ends, which a delimiter cannot sit against. */
const trimmed = (state: EditorState, from: number, to: number): { from: number; to: number } => {
  const text = state.sliceDoc(from, to)
  const start = text.length - text.trimStart().length
  const end = text.trimEnd().length
  return end <= start ? { from, to } : { from: from + start, to: from + end }
}

/** The first mark other than `node` that `part` holds only one end of. */
const cutMark = (state: EditorState, node: string, { from, to }: Part): SyntaxNode | null => {
  let cut: SyntaxNode | null = null
  syntaxTree(state).iterate({
    from,
    to,
    enter: ref => {
      if (cut || ref.name === node || !isFormatting(ref.node)) return !cut
      const startsInside = ref.from >= from && ref.from < to
      const endsInside = ref.to > from && ref.to <= to
      if (startsInside !== endsInside) cut = ref.node
      return !cut
    },
  })
  return cut
}

/**
 * `part`, grown over any other mark it cuts through. Markdown marks nest and cannot overlap, and at
 * a cut inside a word there is no way to close one and reopen it.
 */
const takingInCutMarks = (state: EditorState, node: string, part: Part): Part => {
  const cut = cutMark(state, node, part)
  if (!cut) return part
  return takingInCutMarks(state, node, { from: Math.min(part.from, cut.from), to: Math.max(part.to, cut.to) })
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
  const { from, to } = takingInCutMarks(state, mark.node, trimmed(state, range.from, range.to))
  const found = instances(state, mark.node, from, to)
  const inside = found.find(i => covers(i, { from, to }))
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

/** Blocks a mark cannot enter: their text is literal, or is not a line of text. */
const NO_MARKS = /^(?:FencedCode|CodeBlock|BlockMath|HTMLBlock|CommentBlock|Table|HorizontalRule)$/

const isMarkable = (state: EditorState, pos: number): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1); n; n = n.parent) {
    if (NO_MARKS.test(n.name)) return false
  }
  return true
}

/** Where a line's own text starts: after its block markers and any callout's `[!type]`, or `null` for a setext underline. */
const textStart = (state: EditorState, line: Line): number | null => {
  const start = line.from + prefixLength(line.text)
  const head = syntaxTree(state).resolveInner(start, 1)
  if (head.name === 'HeaderMark') return null
  return head.name === 'CalloutMark' ? head.to : start
}

/** The selected text of each line that can hold a mark. */
const markableParts = (state: EditorState, range: { readonly from: number; readonly to: number }): Part[] => {
  const parts: Part[] = []
  for (let n = state.doc.lineAt(range.from).number; n <= state.doc.lineAt(range.to).number; n++) {
    const line = state.doc.line(n)
    const first = line.from + line.text.search(/\S|$/)
    const start = first === line.to || !isMarkable(state, first) ? null : textStart(state, line)
    if (start !== null) {
      const part = trimmed(state, Math.max(range.from, start), Math.min(range.to, line.to))
      if (part.from < part.to && state.sliceDoc(part.from, part.to).trim() !== '') parts.push(part)
    }
  }
  return parts
}

const isMarked = (state: EditorState, node: string, part: Part): boolean =>
  instances(state, node, part.from, part.to).some(i => covers(i, part))

/** `part` less the delimiters of a mark that holds all of it, as when a selection takes in `**`. */
const insideDelimiters = (state: EditorState, node: string, part: Part): Part => {
  const holder = instances(state, node, part.from, part.to).find(i => i.node.from <= part.from && i.node.to >= part.to)
  return holder ? { from: Math.max(part.from, holder.contentFrom), to: Math.min(part.to, holder.contentTo) } : part
}

/**
 * Toggle the mark over a selection of several lines. Markdown cannot carry a mark across a blank
 * line, so each line's text gets its own. One mark already covering the whole selection is taken
 * off as one; otherwise the selection loses the mark only when every line has it.
 */
export const toggleMarkLines = (
  state: EditorState,
  mark: { readonly node: string; readonly delimiter: string },
  range: { readonly from: number; readonly to: number },
): TransactionSpec => {
  const whole = insideDelimiters(state, mark.node, trimmed(state, range.from, range.to))
  if (isMarked(state, mark.node, whole)) return toggleMarkSpec(state, mark, whole)
  const parts = markableParts(state, range).map(part => insideDelimiters(state, mark.node, part))
  const unmarked = parts.filter(part => !isMarked(state, mark.node, part))
  const acted = unmarked.length === 0 ? parts : unmarked
  const changes = acted.map(part => toggleMarkSpec(state, mark, part).changes ?? [])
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
