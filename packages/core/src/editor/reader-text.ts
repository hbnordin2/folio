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
const SPACED_MARKS = new Set(['HeaderMark', 'QuoteMark', 'ListMark', 'TaskMarker'])

/** The text a reader sees: the Markdown with its syntax characters removed. */
export const readerText = (state: EditorState): string => {
  const cut: [number, number][] = []
  syntaxTree(state).iterate({
    enter: node => {
      if (!SYNTAX_NODES.has(node.name)) return true
      let to = node.to
      if (SPACED_MARKS.has(node.name) && state.sliceDoc(to, to + 1) === ' ') to++
      cut.push([node.from, to])
      return false
    },
  })
  const ordered = cut.toSorted((a, b) => a[0] - b[0])
  let out = ''
  let pos = 0
  for (const [from, to] of ordered) {
    if (from > pos) out += state.sliceDoc(pos, from)
    pos = Math.max(pos, to)
  }
  out += state.sliceDoc(pos)
  return out.replaceAll(/\(\s*\)/g, '')
}
