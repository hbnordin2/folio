import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

/**
 * Lezer nodes that are syntax, not text a reader sees. `getText()` drops them. Raw HTML is not
 * among them: Folio shows it as flagged text and never renders it.
 */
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
  'Escape',
  'Frontmatter',
])

/**
 * A bracket of `[text]` with no address. Lezer parses it as a link, but without a reference it is
 * literal text, and Folio draws it as text.
 */
const isLiteralBracket = (node: SyntaxNode): boolean =>
  node.name === 'LinkMark' && node.parent?.name === 'Link' && node.parent.getChild('URL') === null

/** Marks that the space after them belongs to. */
const SPACED_MARKS = new Set(['HeaderMark', 'QuoteMark', 'ListMark', 'TaskMarker', 'CalloutMark'])

/** The syntax ranges between `from` and `to` that a reader does not see, in order. */
const syntaxRanges = (state: EditorState, from: number, to: number): [number, number][] => {
  const cut: [number, number][] = []
  syntaxTree(state).iterate({
    from,
    to,
    enter: node => {
      if (!SYNTAX_NODES.has(node.name) || isLiteralBracket(node.node)) return true
      // An escape hides only its backslash: `\*` reads as `*`.
      let end = node.name === 'Escape' ? node.from + 1 : node.to
      if (SPACED_MARKS.has(node.name) && state.sliceDoc(end, end + 1) === ' ') end++
      // Nothing is left above the text, not even the blank lines that set frontmatter apart.
      if (node.name === 'Frontmatter') while (state.sliceDoc(end, end + 1) === '\n') end++
      cut.push([Math.max(node.from, from), Math.min(end, to)])
      return false
    },
  })
  return cut.toSorted((a, b) => a[0] - b[0])
}

/** The reader's text between `from` and `to`, with the document position of each of its characters. */
export const readerTextWithPositions = (
  state: EditorState,
  from = 0,
  to: number = state.doc.length,
): { text: string; positions: number[] } => {
  let text = ''
  const positions: number[] = []
  const take = (start: number, end: number): void => {
    text += state.sliceDoc(start, end)
    for (let p = start; p < end; p++) positions.push(p)
  }
  let pos = from
  for (const [start, end] of syntaxRanges(state, from, to)) {
    if (start > pos) take(pos, start)
    pos = Math.max(pos, end)
  }
  if (pos < to) take(pos, to)
  return { text, positions }
}

/** The text a reader sees between `from` and `to`: the Markdown with its syntax characters removed. */
export const readerText = (state: EditorState, from = 0, to: number = state.doc.length): string =>
  readerTextWithPositions(state, from, to).text
