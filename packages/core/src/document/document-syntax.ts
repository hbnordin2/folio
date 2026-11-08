import { syntaxTree } from '@codemirror/language'
import type { ChangeSpec, EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import { type Hidden, hiddenRanges, type ResolvedPreview } from '../preview/preview-plugin.ts'

export type { Hidden } from '../preview/preview-plugin.ts'

/** Nodes that hold blocks or a block's text: formatting lives below them. */
const BLOCK =
  /^(?:Document|Paragraph|(?:ATX|Setext)Heading\d|Table|TableHeader|TableRow|TableCell|Task|ListItem|BulletList|OrderedList|Blockquote|Callout|FencedCode|CodeBlock|HTMLBlock|BlockMath|LinkReference)$/

/** Nodes whose text is literal: typing there is never escaped or reformatted. */
const LITERAL = /^(?:InlineCode|FencedCode|CodeBlock|InlineMath|BlockMath|HTMLBlock|CommentBlock)$/

/** Block markers at the start of a line: indentation, then `#`s, `>`s, a list bullet or number, a task box. */
const LINE_PREFIX = /^(?:[ \t]*(?:#{1,6}(?: |$)|>[ \t]?|[-*+] \[[ x]\](?: |$)|[-*+](?: |$)|\d{1,9}[.)](?: |$)))*/i

/** Block markers with the space after them, as typing a shortcut writes them: `# `, `- `, `1. `, `> `. */
const TYPED_PREFIX = /^(?:[ \t]*(?:#{1,6} |> ?|[-*+] \[[ x]\] |[-*+] |\d{1,9}[.)] ))*/i

/** The length of the block markers, each with its space, that start `text`. */
export const typedPrefixLength = (text: string): number => TYPED_PREFIX.exec(text)?.[0].length ?? 0

/** The length of the block markers that start `text`. */
export const prefixLength = (text: string): number => LINE_PREFIX.exec(text)?.[0].length ?? 0

/** A run of formatting syntax, such as `**`, `](url)` or `## `, that document mode never shows. */
export interface Run {
  readonly from: number
  readonly to: number
}

/** What document mode hides between `from` and `to`, with adjacent syntax merged into runs. */
export const hiddenIn = (state: EditorState, resolved: ResolvedPreview, from: number, to: number): Hidden[] =>
  hiddenRanges(state, resolved, Math.max(0, from), Math.min(state.doc.length, to))

const mergeRuns = (hidden: readonly Hidden[]): Run[] => {
  const runs: { from: number; to: number }[] = []
  for (const h of hidden) {
    if (h.widget) continue
    const last = runs.at(-1)
    if (last && h.from <= last.to) last.to = Math.max(last.to, h.to)
    else runs.push({ from: h.from, to: h.to })
  }
  return runs
}

const containsURL = (state: EditorState, run: Run): boolean => {
  let found = false
  syntaxTree(state).iterate({
    from: run.from,
    to: run.to,
    enter: n => {
      found ||= n.name === 'URL' && n.from >= run.from && n.to <= run.to
      return !found
    },
  })
  return found
}

/**
 * Where text typed at `pos` goes, so it takes the formatting of the character before it: before a
 * hidden run touching the cursor (`bold|**` stays inside, `x|**bold**` stays outside), but after a
 * link's address, and after the markers at the start of a block, where it takes the formatting of
 * what follows.
 */
export const insertionPoint = (state: EditorState, resolved: ResolvedPreview, pos: number): number => {
  const line = state.doc.lineAt(pos)
  const hidden = hiddenIn(state, resolved, line.from, line.to)
  const run = mergeRuns(hidden).find(r => r.from <= pos && pos <= r.to)
  if (!run) return pos
  if (containsURL(state, run)) return run.to
  const covered = (p: number): boolean => hidden.some(h => h.from <= p && p < h.to)
  for (let p = line.from; p < run.from; p++) {
    if (!covered(p) && !/\s/.test(state.sliceDoc(p, p + 1))) return run.from
  }
  return run.to
}

/** Whether `pos` is inside literal text, such as code, where typing stays as typed. */
export const isLiteral = (state: EditorState, pos: number): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1); n; n = n.parent) {
    if (LITERAL.test(n.name) && n.from < pos && pos < n.to) return true
  }
  return false
}

/** The closing mark of a delimited node: the next child named like its opening one. */
const closingMark = (node: SyntaxNode): SyntaxNode | null => {
  const open = node.firstChild
  if (open?.name.endsWith('Mark') !== true) return null
  for (let c = open.nextSibling; c; c = c.nextSibling) if (c.name === open.name) return c
  return null
}

/** Formatting nodes, such as `StrongEmphasis` or `Link`: delimited by marks, below the block. */
export const isFormatting = (node: SyntaxNode): boolean =>
  !BLOCK.test(node.name) && node.name !== 'Image' && closingMark(node) !== null

/** The formatting whose text holds `pos` (between its opening and closing marks), innermost first. */
export const formattingAt = (state: EditorState, pos: number): SyntaxNode[] => {
  const out: SyntaxNode[] = []
  for (const side of [1, -1] as const) {
    for (const n of inlineAncestors(state, pos, side)) {
      const seen = out.some(o => o.from === n.from && o.to === n.to)
      if (!seen && holdsText(n, pos)) out.push(n)
    }
  }
  return out
}

/** The nodes around `pos` below its block, innermost first. */
const inlineAncestors = (state: EditorState, pos: number, side: -1 | 1): SyntaxNode[] => {
  const out: SyntaxNode[] = []
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, side); n && !BLOCK.test(n.name); n = n.parent) {
    out.push(n)
  }
  return out
}

/** Whether `node` is formatting whose text, between its opening and closing marks, holds `pos`. */
const holdsText = (node: SyntaxNode, pos: number): boolean => {
  const open = node.firstChild
  const close = isFormatting(node) ? closingMark(node) : null
  return open !== null && close !== null && open.to <= pos && pos <= close.from
}

/** The opening and closing syntax of a formatting node, such as `**` and `**`, or `[` and `](url)`. */
export const delimitersOf = (state: EditorState, node: SyntaxNode): { open: string; close: string } => {
  const open = node.firstChild
  const close = closingMark(node)
  return {
    open: open ? state.sliceDoc(node.from, open.to) : '',
    close: close ? state.sliceDoc(close.from, node.to) : '',
  }
}

/** Between a visible character and the names of the formatting around it. */
export const VISIBLE_SEPARATOR = '\u{0}'

/** One visible character with the formatting around it: the character, the separator, the names. */
export type Visible = string

/** The visible characters between `from` and `to`, each with the names of the formatting around it. */
export const visibleText = (state: EditorState, resolved: ResolvedPreview, from: number, to: number): Visible[] => {
  const hidden = hiddenIn(state, resolved, from, to)
  const out: Visible[] = []
  let h = 0
  for (let pos = from; pos < to; pos++) {
    while (h < hidden.length && (hidden[h]?.to ?? 0) <= pos) h++
    if ((hidden[h]?.from ?? Number.POSITIVE_INFINITY) <= pos) continue
    const names = formattingAt(state, pos + 1)
      .filter(n => n.from <= pos && pos < n.to)
      .map(n => n.name)
      .toSorted((a, b) => a.localeCompare(b))
    out.push(`${state.sliceDoc(pos, pos + 1)}${VISIBLE_SEPARATOR}${names.join(',')}`)
  }
  return out
}

/** The paragraph around `pos`: its lines up to the blank lines around it. */
export const paragraphAt = (state: EditorState, pos: number): Run => {
  const { doc } = state
  let first = doc.lineAt(pos).number
  let last = first
  while (first > 1 && doc.line(first - 1).text.trim() !== '') first--
  while (last < doc.lines && doc.line(last + 1).text.trim() !== '') last++
  return { from: doc.line(first).from, to: doc.line(last).to }
}

/**
 * The edits that delete what the reader sees between `from` and `to`, keeping the syntax of
 * formatting that continues outside the range. Block markers of lines joined into the first are
 * deleted with their line break, so the joined text takes the first block's kind.
 */
export const deleteVisibleChanges = (
  state: EditorState,
  resolved: ResolvedPreview,
  from: number,
  to: number,
): ChangeSpec[] => {
  const keep: Run[] = []
  const whole = formattingWithin(state, from, to)
  for (const h of hiddenIn(state, resolved, from, to)) {
    if (h.widget || h.to <= from || h.from >= to) continue
    // The syntax of formatting deleted whole goes with it.
    if (whole.some(n => n.from <= h.from && h.to <= n.to)) continue
    const line = state.doc.lineAt(h.from)
    const joined = line.from > from && h.from < line.from + prefixLength(line.text)
    if (!joined) keep.push({ from: Math.max(h.from, from), to: Math.min(h.to, to) })
  }
  const changes: ChangeSpec[] = []
  let pos = from
  for (const k of keep) {
    if (k.from > pos) changes.push({ from: pos, to: k.from })
    pos = Math.max(pos, k.to)
  }
  if (pos < to) changes.push({ from: pos, to })
  return changes
}

/** Formatting nodes that lie wholly between `from` and `to`. */
const formattingWithin = (state: EditorState, from: number, to: number): Run[] => {
  const out: Run[] = []
  syntaxTree(state).iterate({
    from,
    to,
    enter: ref => {
      if (ref.from >= from && ref.to <= to && isFormatting(ref.node)) out.push({ from: ref.from, to: ref.to })
      return true
    },
  })
  return out
}

/** The edits that remove formatting left with no text near `pos`, such as `****` or `[](url)`. */
export const emptyFormattingChanges = (state: EditorState, pos: number): ChangeSpec[] => {
  const changes: ChangeSpec[] = []
  syntaxTree(state).iterate({
    from: Math.max(0, pos - 1),
    to: Math.min(state.doc.length, pos + 1),
    enter: ref => {
      if (BLOCK.test(ref.name)) return true
      const node = ref.node
      const open = node.firstChild
      const close = isFormatting(node) ? closingMark(node) : null
      if (!open || !close || open.to !== close.from) return true
      changes.push({ from: node.from, to: node.to })
      return false
    },
  })
  return changes
}

/**
 * `from`–`to`, grown to cover any formatting whose whole text it deletes, so deleting the last
 * letter of `**b**` removes the delimiters too instead of leaving `****`.
 */
export const growOverEmptied = (state: EditorState, from: number, to: number): Run => {
  let range = { from, to }
  for (let next = emptiedBy(state, range); next; next = emptiedBy(state, range)) range = next
  return range
}

/** `range` grown over the first formatting node whose whole text it covers, or `null` when none. */
const emptiedBy = (state: EditorState, range: Run): Run | null => {
  for (const node of [...formattingAt(state, range.from), ...formattingAt(state, range.to)]) {
    const open = node.firstChild
    const close = closingMark(node)
    const emptied = open !== null && close !== null && open.to >= range.from && close.from <= range.to
    if (emptied && (node.from < range.from || node.to > range.to)) {
      return { from: Math.min(range.from, node.from), to: Math.max(range.to, node.to) }
    }
  }
  return null
}
