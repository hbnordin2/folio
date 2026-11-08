import { syntaxTree } from '@codemirror/language'
import type { ChangeSpec, EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import type { ResolvedPreview } from '../preview/preview-plugin.ts'
import {
  delimitersOf,
  formattingAt,
  hiddenIn,
  paragraphAt,
  typedPrefixLength,
  VISIBLE_SEPARATOR,
  type Visible,
  visibleText,
} from './document-syntax.ts'
import { Edit } from './edit.ts'
import { type PendingMark, pendingMarks } from './pending.ts'

/** ASCII punctuation, which CommonMark lets a backslash escape. */
const ESCAPABLE = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/

/** Characters that can be part of inline syntax: emphasis, strikethrough, highlight, code, links. */
const DELIMITER = /[*_~=`[\]\\]/

/** What a typing step is about to write, before the checks. */
export interface Typed {
  readonly text: string
  readonly at: number
  /** The text written in front of `text`, such as pending marks' opening delimiters. */
  readonly before: string
  readonly after: string
  /** Names of the formatting the typed text should have. */
  readonly formatting: readonly string[]
  readonly pending: readonly PendingMark[]
}

export interface WriteOptions {
  readonly resolved: ResolvedPreview
  readonly shortcuts: 'blocks' | 'all' | 'none'
}

const sorted = (names: readonly string[]): string => names.toSorted((a, b) => a.localeCompare(b)).join(',')

/**
 * The visible text of the paragraph around `pos`, up to `end` (default: the paragraph's end). With
 * `skipPrefix`, the block markers at its lines' starts are left out, so a typed `- ` may format.
 */
const paragraphText = (
  state: EditorState,
  resolved: ResolvedPreview,
  at: { readonly pos: number; readonly end?: number },
  skipPrefix: boolean,
): Visible[] => {
  const { from, to } = paragraphAt(state, at.pos)
  const end = at.end ?? to
  const out: Visible[] = []
  for (let n = state.doc.lineAt(from).number; n <= state.doc.lineAt(end).number; n++) {
    const line = state.doc.line(n)
    const start = skipPrefix ? line.from + typedPrefixLength(line.text) : line.from
    if (start < Math.min(line.to, end)) out.push(...visibleText(state, resolved, start, Math.min(line.to, end)))
  }
  return out
}

/** The kind of top-level block on the line holding `pos`, a blank line counting as a paragraph. */
const blockKind = (state: EditorState, pos: number): string => {
  const line = state.doc.lineAt(pos)
  if (line.text.trim() === '') return 'Paragraph'
  let node = syntaxTree(state).resolveInner(line.from + line.text.search(/\S/), 1)
  while (node.parent && node.parent.name !== 'Document') node = node.parent
  return node.name
}

/** How the pending marks change the formatting at the insertion point, and the text they write. */
export const withPending = (state: EditorState, at: number, text: string): Typed => {
  const around = formattingAt(state, at)
  const formatting = new Set(around.map(n => n.name))
  const pending = state.field(pendingMarks, false) ?? []
  if (text.trim() === '' || pending.length === 0) {
    return { text, at, before: '', after: '', formatting: [...formatting], pending: text.trim() === '' ? pending : [] }
  }
  let before = ''
  let after = ''
  for (const mark of pending) {
    const inside = around.find(n => n.name === mark.node)
    if (inside) {
      // Off inside the run: close it before the text and open it again after.
      const { open, close } = delimitersOf(state, inside)
      before = close + before
      after += open
      formatting.delete(mark.node)
    } else {
      before += mark.open
      after = mark.close + after
      formatting.add(mark.node)
    }
  }
  return { text, at, before, after, formatting: [...formatting], pending: [] }
}

/** Whether the character at `pos` is escaped: an odd number of backslashes come right before it. */
const isEscaped = (state: EditorState, pos: number): boolean => {
  let start = pos
  while (start > 0 && state.sliceDoc(start - 1, start) === '\\') start--
  return (pos - start) % 2 === 1
}

/** The positions of the escapable characters in the marks `marks`, outside `range`. */
const escapableIn = (
  state: EditorState,
  marks: readonly SyntaxNode[],
  range: { from: number; to: number },
): number[] => {
  const out: number[] = []
  for (const mark of marks) {
    for (let pos = mark.from; pos < mark.to; pos++) {
      const outside = pos < range.from || pos >= range.to
      const escaped = isEscaped(state, pos)
      if (outside && !escaped && ESCAPABLE.test(state.sliceDoc(pos, pos + 1))) out.push(pos)
    }
  }
  return out
}

/**
 * Unescaped punctuation in the syntax the typed `range` completed: the other marks of every node
 * with a mark inside the range, as a code span's opening backtick.
 */
const completedSyntax = (state: EditorState, range: { readonly from: number; readonly to: number }): number[] => {
  const out = new Set<number>()
  syntaxTree(state).iterate({
    from: range.from,
    to: range.to,
    enter: ref => {
      const marks = ref.node.getChildren(ref.node.firstChild?.name ?? '').filter(m => m.name.endsWith('Mark'))
      const touched = marks.some(m => m.from < range.to && m.to > range.from)
      if (touched) for (const pos of escapableIn(state, marks, range)) out.add(pos)
      return true
    },
  })
  return [...out].toSorted((a, b) => a - b)
}

/** `text` with each escapable character escaped. */
const escapeAll = (text: string): string => {
  let out = ''
  for (const ch of text) out += ESCAPABLE.test(ch) ? `\\${ch}` : ch
  return out
}

/**
 * Write `typed` into `edit`, escaping as little as keeps what the reader sees what was typed. Level
 * 0 writes the text as typed, 1 escapes the typed punctuation, 2 also escapes the syntax the text
 * completed. Returns where the cursor goes, or `-1 - cursor` when no level gave the intended result.
 */
export const write = (edit: Edit, typed: Typed, { resolved, shortcuts }: WriteOptions): number => {
  const { text, at, before, after } = typed
  const skip = shortcuts !== 'none'
  const expected = paragraphText(edit.state, resolved, { pos: at }, skip)
  const index = paragraphText(edit.state, resolved, { pos: at, end: at }, skip).length
  const typedVisible = Array.from(text, ch => `${ch}${VISIBLE_SEPARATOR}${sorted(typed.formatting)}`)
  const attempt = (level: 0 | 1 | 2): { trial: Edit; cursor: number } => {
    const trial = new Edit(edit.state)
    // A backslash already before the cursor would otherwise escape what is written next, its own escape included.
    const pair = level > 0 && isEscaped(edit.state, at) ? '\\' : ''
    const written = level > 0 ? escapeAll(text) : text
    trial.apply({ from: at, insert: pair + before + written + after })
    const end = at + pair.length + before.length + written.length
    if (level < 2) return { trial, cursor: end }
    const escapes = completedSyntax(trial.state, { from: at, to: end }).map(pos => ({ from: pos, insert: '\\' }))
    const set = trial.state.changes(escapes)
    trial.apply(set)
    return { trial, cursor: set.mapPos(end, -1) }
  }
  // Typed characters that became a block marker, such as a typed `- `, are not text to compare.
  const wanted = (trial: Edit): string => {
    const line = trial.state.doc.lineAt(at)
    const inMarker = skip
      ? Math.max(0, Math.min(line.from + typedPrefixLength(line.text) - at - before.length, text.length))
      : 0
    return [...expected.slice(0, index), ...typedVisible.slice(inMarker), ...expected.slice(index)].join('\n')
  }
  const kind = blockKind(edit.state, at)
  // The typed text may change the line's block only by completing a marker shortcut, such as `- `,
  // or by landing after four spaces of indent, where code keeps every character as typed.
  const sameBlock = (trial: Edit): boolean => {
    const line = trial.state.doc.lineAt(at)
    const block = blockKind(trial.state, at)
    return block === kind || block === 'CodeBlock' || (skip && typedPrefixLength(line.text) > 0)
  }
  const matches = (trial: Edit): boolean =>
    shortcuts === 'all' ||
    (sameBlock(trial) && paragraphText(trial.state, resolved, { pos: at }, skip).join('\n') === wanted(trial))
  // Punctuation typed against hidden syntax is escaped from the start: unescaped, a later letter can
  // change the flanking rules and turn it, or the syntax beside it, into something else.
  const againstSyntax =
    shortcuts !== 'all' &&
    DELIMITER.test(text) &&
    hiddenIn(edit.state, resolved, at - 1, at + 1).some(h => !h.widget && (h.from === at || h.to === at))
  let result = attempt(againstSyntax ? 1 : 0)
  // With every shortcut on, typed syntax is meant to format, so it is never escaped.
  if (!matches(result.trial)) result = attempt(1)
  if (!matches(result.trial)) result = attempt(2)
  edit.absorb(result.trial)
  return matches(result.trial) ? result.cursor : -1 - result.cursor
}

/** The opening and closing marks of a formatting node, as deletions. */
export const delimiterRanges = (node: SyntaxNode): ChangeSpec[] => {
  const open = node.firstChild
  const close = open ? node.getChildren(open.name).at(-1) : undefined
  if (!open || !close || close === open) return []
  return [
    { from: node.from, to: open.to },
    { from: close.from, to: node.to },
  ]
}
