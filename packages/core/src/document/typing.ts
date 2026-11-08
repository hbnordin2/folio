import type { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { DocumentModeOptions } from '../editor/types.ts'
import type { ResolvedPreview } from '../preview/preview-plugin.ts'
import { revealInOpenBlock } from '../preview/reveal.ts'
import {
  deleteVisibleChanges,
  delimitersOf,
  emptyFormattingChanges,
  formattingAt,
  growOverEmptied,
  hiddenIn,
  insertionPoint,
  isLiteral,
} from './document-syntax.ts'
import { Edit } from './edit.ts'
import { setPending, setTypedSyntax, typedSyntax } from './pending.ts'
import { delimiterRanges, type Typed, type WriteOptions, withPending, write } from './write.ts'

/** A block marker once its backslashes are gone: `#`s, a bullet, `>` or a number with `.` or `)`. */
const MARKER = /^(?:#{1,6}|[-*+>]|\d{1,9}[.)])$/

/** The escaped marker the line holds before `at` (`\-`, `\##`, `1\.`), unescaped, or `null`. */
const escapedMarker = (state: EditorState, at: number): { from: number; text: string } | null => {
  const line = state.doc.lineAt(at)
  const before = state.sliceDoc(line.from, at)
  const indent = /^[ \t]*/.exec(before)?.[0] ?? ''
  const marker = before.slice(indent.length).replaceAll('\\', '')
  if (!before.includes('\\') || !MARKER.test(marker)) return null
  return { from: line.from, text: indent + marker }
}

/** Delete the selection's visible text. Returns where typing continues. */
const replaceSelection = (edit: Edit, range: { from: number; to: number }, resolved: ResolvedPreview): number => {
  if (range.to <= range.from) return range.from
  const grown = growOverEmptied(edit.state, range.from, range.to)
  edit.apply(deleteVisibleChanges(edit.state, resolved, grown.from, grown.to))
  edit.apply(emptyFormattingChanges(edit.state, edit.changes.mapPos(range.from, -1)))
  return edit.changes.mapPos(range.from, -1)
}

/** Text typed on an empty line becomes its own paragraph, with blank lines to the blocks around it. */
const ownParagraph = (edit: Edit, pos: number): number => {
  const { doc } = edit.state
  const line = doc.lineAt(pos)
  if (line.text !== '') return pos
  const after = line.number < doc.lines && doc.line(line.number + 1).text.trim() !== ''
  const before = line.number > 1 && doc.line(line.number - 1).text.trim() !== ''
  edit.apply({ from: line.from, insert: `${before ? '\n' : ''}${after ? '\n' : ''}` })
  return line.from + (before ? 1 : 0)
}

/**
 * When the typed text broke the formatting around it: write it after that formatting, which stays
 * pending, or, where Markdown cannot write the formatting next to this text (`*\**a` does not
 * close), keep the text exactly and drop the formatting around it.
 */
const writeOutside = (view: EditorView, edit: Edit, typed: Typed, options: WriteOptions): void => {
  const around = formattingAt(edit.state, typed.at)
  let outside = typed.at
  for (const node of around) outside = Math.max(outside, node.to)
  const plain = { ...typed, before: '', after: '', formatting: [] }
  const retry = new Edit(edit.state)
  const placed = write(retry, { ...plain, at: outside }, options)
  if (placed >= 0) {
    edit.absorb(retry)
    view.dispatch(
      edit.finish(
        placed,
        around.map(n => ({ ...delimitersOf(edit.state, n), node: n.name })),
      ),
    )
    return
  }
  const unformat = new Edit(edit.state)
  unformat.apply(around.flatMap(n => delimiterRanges(n)))
  const last = write(unformat, { ...plain, at: unformat.changes.mapPos(typed.at, -1) }, options)
  edit.absorb(unformat)
  view.dispatch(edit.finish(last < 0 ? -1 - last : last, []))
}

/**
 * Document mode's typing: replace the selection's visible text, insert where formatting follows
 * the character before, apply pending marks, and keep typed characters literal.
 */
export const typeText = (
  view: EditorView,
  range: { readonly from: number; readonly to: number },
  text: string,
  context: { readonly resolved: ResolvedPreview; readonly options: DocumentModeOptions },
): boolean => {
  const { state } = view
  if (revealInOpenBlock(state, range.from, range.to)) return false
  const options: WriteOptions = { resolved: context.resolved, shortcuts: context.options.markdownShortcuts ?? 'blocks' }
  const edit = new Edit(state)
  const pos = ownParagraph(edit, replaceSelection(edit, range, options.resolved))
  const afterSyntax = state.field(typedSyntax, false) === true && range.from === range.to
  const at = afterSyntax ? pos : insertionPoint(edit.state, options.resolved, pos)
  const marker = text === ' ' && options.shortcuts !== 'none' ? escapedMarker(edit.state, at) : null
  if (marker) {
    // The space after a typed `-`, `#` or `1.`: the marker becomes a block, as Docs autoformats.
    edit.apply({ from: marker.from, to: at, insert: `${marker.text} ` })
    view.dispatch(edit.finish(marker.from + marker.text.length + 1, []))
    return true
  }
  if (isLiteral(edit.state, at)) {
    edit.apply({ from: at, insert: text })
    view.dispatch(edit.finish(at + text.length, []))
    return true
  }
  const typed = withPending(edit.state, at, text)
  const base = new Edit(edit.state)
  const cursor = write(base, typed, options)
  if (cursor < 0) {
    writeOutside(view, edit, typed, options)
    return true
  }
  edit.absorb(base)
  const hiddenNow =
    options.shortcuts === 'all' &&
    hiddenIn(edit.state, options.resolved, cursor - 1, cursor).some(h => !h.widget && h.from < cursor && h.to >= cursor)
  view.dispatch({
    ...edit.finish(cursor, typed.pending, text.trim() === '' && /\S/.test(state.sliceDoc(at - 1, at))),
    effects: [setPending.of(typed.pending), setTypedSyntax.of(hiddenNow)],
  })
  return true
}
