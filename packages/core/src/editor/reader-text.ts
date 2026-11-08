import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'

/** Lezer nodes that are syntax, not text a reader sees. `getText()` drops them. */
const SYNTAX_NODES = new Set([
  'HeaderMark',
  'QuoteMark',
  'ListMark',
  'TaskMarker',
  'EmphasisMark',
  'CodeMark',
  'CodeInfo',
  'LinkMark',
  'URL',
  'LinkTitle',
  'StrikethroughMark',
  'HighlightMark',
  'CalloutMark',
  'TableDelimiter',
  'HTMLTag',
  'Escape',
])

/** Marks that the space after them belongs to. */
const SPACED_MARKS = new Set(['HeaderMark', 'QuoteMark', 'ListMark', 'TaskMarker', 'CalloutMark'])

/** The text a reader sees between `from` and `to`: the Markdown with its syntax characters removed. */
export const readerText = (state: EditorState, from = 0, to: number = state.doc.length): string => {
  const cut: [number, number][] = []
  syntaxTree(state).iterate({
    from,
    to,
    enter: node => {
      if (!SYNTAX_NODES.has(node.name)) return true
      let end = node.to
      if (SPACED_MARKS.has(node.name) && state.sliceDoc(end, end + 1) === ' ') end++
      cut.push([Math.max(node.from, from), Math.min(end, to)])
      return false
    },
  })
  const ordered = cut.toSorted((a, b) => a[0] - b[0])
  let out = ''
  let pos = from
  for (const [start, end] of ordered) {
    if (start > pos) out += state.sliceDoc(pos, start)
    pos = Math.max(pos, end)
  }
  if (pos < to) out += state.sliceDoc(pos, to)
  return out.replaceAll(/\(\s*\)/g, '')
}
