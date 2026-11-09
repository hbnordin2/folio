import { indentLess } from '@codemirror/commands'
import { deleteMarkupBackward } from '@codemirror/lang-markdown'
import { syntaxTree } from '@codemirror/language'
import { type ChangeSpec, EditorSelection, type EditorState, findClusterBreak } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { ResolvedPreview } from '../preview/preview-plugin.ts'
import { revealInOpenBlock } from '../preview/reveal.ts'
import { isEmptyParagraph, isSeparator } from './blank-lines.ts'
import { deleteChars, deleteSelection } from './deletion.ts'
import {
  delimitersOf,
  formattingAt,
  type Hidden,
  hiddenIn,
  insertionPoint,
  isLiteral,
  prefixLength,
} from './document-syntax.ts'

/** Blocks whose lines Enter and Backspace leave to the list and code keymaps. */
const OWN_KEYS = /^(?:ListItem|Blockquote|Callout|FencedCode|CodeBlock|Table|BlockMath|HTMLBlock)$/

/** Blocks a paragraph can be joined into by Backspace: those whose last line is text. */
const JOINABLE = /^(?:Paragraph|(?:ATX|Setext)Heading\d|ListItem|BulletList|OrderedList|Blockquote|Callout)$/

const inside = (state: EditorState, pos: number, pattern: RegExp): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, -1); n; n = n.parent) {
    if (pattern.test(n.name)) return true
  }
  return false
}

/** The top-level block holding `pos`. */
const topBlock = (state: EditorState, pos: number): SyntaxNode | null => {
  let node = syntaxTree(state).resolveInner(pos, 1)
  while (node.parent && node.parent.name !== 'Document') node = node.parent
  return node.parent ? node : null
}

const dispatchChanges = (view: EditorView, changes: readonly ChangeSpec[], cursor: (s: EditorState) => number) => {
  const set = view.state.changes(changes)
  const next = view.state.update({ changes: set }).state
  view.dispatch({
    changes: set,
    selection: EditorSelection.cursor(cursor(next)),
    userEvent: 'delete',
    scrollIntoView: true,
  })
}

/**
 * Enter or Backspace on an empty list item ends the list, as in Docs: a nested item moves out a
 * level; a top-level one becomes an empty paragraph after a blank line. False when the cursor is
 * not on an empty list item.
 */
const endEmptyItem = (view: EditorView): boolean => {
  const { state } = view
  const line = state.doc.lineAt(state.selection.main.head)
  const prefix = prefixLength(line.text)
  const isItem = /^[ \t]*(?:[-*+]|\d{1,9}[.)])(?: \[[ x]\])?(?: |$)/i.test(line.text)
  if (!isItem || prefix === 0 || line.text.slice(prefix).trim() !== '') return false
  if (/^[ \t]+/.test(line.text)) return indentLess(view)
  const previous = line.number > 1 ? state.doc.line(line.number - 1).text.trim() : ''
  const insert = previous === '' ? '' : '\n'
  view.dispatch({
    changes: { from: line.from, to: line.to, insert },
    selection: { anchor: line.from + insert.length },
    userEvent: 'input',
  })
  return true
}

/**
 * Backspace on a block's marker: an empty list item ends the list, a list item outdents or loses
 * its marker, and a heading or quote becomes a paragraph.
 */
const removeMarker = (view: EditorView, line: { readonly from: number; readonly text: string }, prefix: number) => {
  if (line.text.slice(prefix).trim() === '' && endEmptyItem(view)) return true
  if (/^[ \t]*[-*+\d]/.test(line.text) && deleteMarkupBackward(view)) return true
  dispatchChanges(view, [{ from: line.from, to: line.from + prefix }], () => line.from)
  return true
}

/** Backspace on an empty paragraph: remove it, the caret on the empty one above or on the text. */
const removeEmptyParagraph = (view: EditorView, line: { readonly number: number; readonly to: number }): boolean => {
  const { state } = view
  const previous = state.doc.line(line.number - 1)
  if (!isSeparator(state, line.number - 1)) {
    dispatchChanges(view, [{ from: previous.to, to: line.to }], () => previous.to)
    return true
  }
  const text = state.doc.line(line.number - 2)
  // The last line of the document: nothing follows for the break to separate, so it goes too.
  const from = line.number === state.doc.lines ? text.to : previous.to
  dispatchChanges(view, [{ from, to: line.to }], () => text.to)
  return true
}

/** Backspace at the start of a block: remove its marker, then the block's join to the one before. */
const backspaceAtBlockStart = (view: EditorView, pos: number): boolean => {
  const { state } = view
  const line = state.doc.lineAt(pos)
  const prefix = prefixLength(line.text)
  if (prefix > 0) return removeMarker(view, line, prefix)
  if (line.number === 1) return true
  const previous = state.doc.line(line.number - 1)
  if (line.text.trim() === '' && previous.text.trim() === '') return removeEmptyParagraph(view, line)
  if (previous.text.trim() !== '') {
    // A line of the same paragraph, after a soft or hard break: join the lines.
    const from = previous.text.endsWith('\\') ? previous.to - 1 : previous.to
    dispatchChanges(view, [{ from, to: pos }], () => from)
    return true
  }
  if (isEmptyParagraph(state, previous.number)) {
    dispatchChanges(view, [{ from: previous.from, to: pos }], () => previous.from)
    return true
  }
  const target = state.doc.line(line.number - 2)
  const kind = topBlock(state, target.from)?.name ?? ''
  if (!JOINABLE.test(kind) || inside(state, target.to, /^(?:FencedCode|CodeBlock|Table)$/)) return true
  dispatchChanges(view, [{ from: target.to, to: pos }], () => target.to)
  return true
}

/** `pos` moved back over the hidden syntax runs that end at it, such as a closing `**`. */
const backOverSyntax = (hidden: readonly Hidden[], pos: number): number => {
  let q = pos
  const ending = (): Hidden | undefined => hidden.find(h => !h.widget && h.to === q && h.from < q)
  for (let run = ending(); run; run = ending()) q = run.from
  return q
}

/** `pos` moved forward over the hidden syntax runs that start at it. */
const forwardOverSyntax = (hidden: readonly Hidden[], pos: number): number => {
  let q = pos
  const starting = (): Hidden | undefined => hidden.find(h => !h.widget && h.from === q && h.to > q)
  for (let run = starting(); run; run = starting()) q = run.to
  return q
}

/** A note's marker is drawn as its number, which stays until the reference to it goes. */
const NOTE_MARKER = /^ {0,3}\[\^[^\]\s]+\]:[ \t]?/

const inNote = (state: EditorState, pos: number): boolean => inside(state, pos, /^FootnoteDefinition$/)

/** Whether `pos` is where a note's text starts, just after its marker. */
const atNoteStart = (state: EditorState, pos: number): boolean => {
  const line = state.doc.lineAt(pos)
  return inNote(state, pos) && pos === line.from + (NOTE_MARKER.exec(line.text)?.[0].length ?? -1)
}

/** Document mode's Backspace: delete the visible character before the cursor, or unwind a block. */
export const backspace = (view: EditorView, resolved: ResolvedPreview): boolean => {
  const { state } = view
  const sel = state.selection.main
  if (revealInOpenBlock(state, sel.from, sel.to)) return false
  if (!sel.empty) return deleteSelection(view, resolved)
  if (isLiteral(state, sel.head)) return false
  if (atNoteStart(state, sel.head)) return true
  const line = state.doc.lineAt(sel.head)
  const hidden = hiddenIn(state, resolved, line.from, line.to)
  const q = backOverSyntax(hidden, sel.head)
  if (q <= line.from + prefixLength(line.text)) {
    if (inside(state, sel.head, /^(?:FencedCode|CodeBlock|Table|BlockMath)$/)) return false
    return backspaceAtBlockStart(view, q)
  }
  const widget = hidden.find(h => h.widget && h.to === q)
  const from = widget ? widget.from : line.from + findClusterBreak(line.text, q - line.from, false)
  deleteChars(view, { from, to: q }, 'delete.backward')
  return true
}

/** Delete at the end of a line: remove the empty paragraph next to it, or join what follows. */
const joinNext = (view: EditorView, number: number): boolean => {
  const { state } = view
  const { doc } = state
  if (number === doc.lines) return true
  const line = doc.line(number)
  if (line.text.trim() === '') {
    dispatchChanges(view, [{ from: line.to, to: line.to + 1 }], () => line.to)
    return true
  }
  const below = number + 1
  const beyond = below + 1
  const afterBreak = beyond <= doc.lines && isSeparator(state, below)
  if (afterBreak && isEmptyParagraph(state, beyond)) {
    const empty = doc.line(beyond)
    const from = beyond === doc.lines ? line.to : doc.line(below).to
    dispatchChanges(view, [{ from, to: empty.to }], () => line.to)
    return true
  }
  const next = doc.line(afterBreak ? beyond : below)
  const literal = inside(state, next.from, /^(?:FencedCode|CodeBlock|Table|BlockMath|HTMLBlock|FootnoteDefinition)$/)
  if (literal || next.text.trim() === '') return true
  dispatchChanges(view, [{ from: line.to, to: next.from + prefixLength(next.text) }], () => line.to)
  return true
}

/** Document mode's Delete: delete the visible character after the cursor, or join the next block. */
export const deleteForward = (view: EditorView, resolved: ResolvedPreview): boolean => {
  const { state } = view
  const sel = state.selection.main
  if (revealInOpenBlock(state, sel.from, sel.to)) return false
  if (!sel.empty) return deleteSelection(view, resolved)
  if (isLiteral(state, sel.head)) return false
  const line = state.doc.lineAt(sel.head)
  const hidden = hiddenIn(state, resolved, line.from, line.to)
  const q = forwardOverSyntax(hidden, sel.head)
  if (q >= line.to) return inNote(state, sel.head) ? true : joinNext(view, line.number)
  const widget = hidden.find(h => h.widget && h.from === q)
  const to = widget ? widget.to : line.from + findClusterBreak(line.text, q - line.from, true)
  deleteChars(view, { from: q, to }, 'delete.forward')
  return true
}

/**
 * Document mode's Enter: start a new paragraph, splitting formatting around the cursor so both
 * halves keep it. Lists, quotes, callouts, code and tables keep their own Enter.
 */
export const enter = (view: EditorView, resolved: ResolvedPreview): boolean => {
  const { state } = view
  const sel = state.selection.main
  if (revealInOpenBlock(state, sel.from, sel.to)) return false
  if (sel.empty && endEmptyItem(view)) return true
  if (inside(state, sel.head, OWN_KEYS)) return false
  if (inNote(state, sel.head)) return true
  if (!sel.empty) deleteSelection(view, resolved)
  const now = view.state
  const line = now.doc.lineAt(now.selection.main.head)
  if (line.text.trim() === '') {
    // An empty paragraph: another one.
    const at = now.selection.main.head
    view.dispatch({ changes: { from: at, insert: '\n' }, selection: { anchor: at + 1 }, userEvent: 'input' })
    return true
  }
  const at = insertionPoint(now, resolved, now.selection.main.head)
  if (onlySyntax(hiddenIn(now, resolved, at, line.to), at, line.to)) {
    // At the end of the text: a new paragraph after it, or the empty one after the next blank line.
    const insert = line.number < now.doc.lines ? '\n' : '\n\n'
    view.dispatch({ changes: { from: line.to, insert }, selection: { anchor: line.to + 2 }, userEvent: 'input' })
    return true
  }
  const { closes, opens } = splitFormatting(now, at)
  const heading = /^#{1,6} /.exec(line.text)?.[0] ?? ''
  const insert = `${closes}\n\n${heading}${opens}`
  view.dispatch({
    changes: { from: at, insert },
    selection: { anchor: at + insert.length },
    userEvent: 'input',
    scrollIntoView: true,
  })
  return true
}

/** Whether everything from `from` to `to` is hidden syntax. */
const onlySyntax = (hidden: readonly Hidden[], from: number, to: number): boolean => {
  for (let p = from; p < to; p++) if (hidden.every(h => p < h.from || p >= h.to)) return false
  return true
}

/** The delimiters that close the formatting around `at` before a split, and open it again after. */
const splitFormatting = (state: EditorState, at: number): { closes: string; opens: string } => {
  let closes = ''
  let opens = ''
  for (const node of formattingAt(state, at)) {
    const { open, close } = delimitersOf(state, node)
    closes += close
    opens = open + opens
  }
  return { closes, opens }
}

/** Shift+Enter: a hard line break inside the paragraph, written as a backslash at the line's end. */
export const hardBreak = (view: EditorView, resolved: ResolvedPreview): boolean => {
  const { state } = view
  const sel = state.selection.main
  if (revealInOpenBlock(state, sel.from, sel.to) || isLiteral(state, sel.head)) return false
  if (/^#{1,6}(?: |$)/.test(state.doc.lineAt(sel.head).text)) return enter(view, resolved)
  const at = insertionPoint(state, resolved, sel.head)
  view.dispatch({ changes: { from: at, insert: '\\\n' }, selection: { anchor: at + 2 }, userEvent: 'input' })
  return true
}
