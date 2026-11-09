import { language } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { readerText } from '../editor/reader-text.ts'
import type { ResolvedPreview } from '../preview/preview-plugin.ts'
import { serializeState } from '../render/serialize.ts'
import { paragraphBreaks } from './blank-lines.ts'
import { deleteSelection } from './deletion.ts'
import { delimitersOf, formattingAt, prefixLength } from './document-syntax.ts'
import { enter } from './keys.ts'
import { type DocumentPaste, FOLIO_MARKDOWN } from './paste-hook.ts'
import { typeText } from './typing.ts'

/**
 * The Markdown of `from`–`to` with the formatting it sits in: delimiters cut by the range are added
 * back, and a range starting at a block's text keeps the block's marker.
 */
const markdownSlice = (state: EditorState, from: number, to: number): string => {
  const start = state.doc.lineAt(from)
  const blockStart = from <= start.from + prefixLength(start.text) ? start.from : from
  let opens = ''
  for (const node of formattingAt(state, from)) if (node.from < from) opens = delimitersOf(state, node).open + opens
  let closes = ''
  for (const node of formattingAt(state, to)) if (node.to > to) closes += delimitersOf(state, node).close
  return opens + state.sliceDoc(blockStart, to) + closes
}

/** Put the selection on the clipboard as rendered HTML, reader text and Folio Markdown. */
export const copySelection = (view: EditorView, resolved: ResolvedPreview, event: ClipboardEvent): boolean => {
  const data = event.clipboardData
  const { from, to, empty } = view.state.selection.main
  if (!data || empty) return false
  const markdown = markdownSlice(view.state, from, to)
  const lang = view.state.facet(language)
  const slice = EditorState.create({ doc: markdown, extensions: lang ? [lang.extension] : [] })
  data.setData('text/html', serializeState(slice, view, resolved))
  data.setData('text/plain', readerText(view.state, from, to))
  data.setData(FOLIO_MARKDOWN, markdown)
  return true
}

/** The paste handler document mode provides. */
export const pasteHandler =
  (resolved: ResolvedPreview, options: Parameters<typeof typeText>[3]['options']): DocumentPaste =>
  (view, { markdown, converted, folio }) => {
    if (folio !== '' || converted) {
      if (!view.state.selection.main.empty) deleteSelection(view, resolved)
      const at = view.state.selection.main.head
      const { before, after } = paragraphBreaks(view.state, at, false)
      const text = `${before}${folio === '' ? markdown : folio}`
      view.dispatch({
        changes: { from: at, insert: `${text}${after}` },
        selection: { anchor: at + text.length },
        userEvent: 'input.paste',
        scrollIntoView: true,
      })
      return true
    }
    // Plain text: each line is a paragraph, and nothing in it formats.
    const lines = markdown.split(/\r\n?|\n/).filter(line => line.trim() !== '')
    for (const [i, line] of lines.entries()) {
      if (i > 0) enter(view, resolved)
      const { from, to } = view.state.selection.main
      typeText(view, { from, to }, line, { resolved, options })
    }
    return true
  }
