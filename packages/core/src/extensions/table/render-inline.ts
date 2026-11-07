import type { SyntaxNode } from '@lezer/common'
import { parser as baseParser, GFM, type MarkdownParser } from '@lezer/markdown'
import { highlightSyntax } from '../../syntax/highlight.ts'

/**
 * Renders one table cell's inline Markdown to DOM nodes with the same `folio-` classes the editor
 * uses. It reads the Lezer tree, so a cell renders exactly as the same text would in a paragraph.
 */
const cellParser: MarkdownParser = baseParser.configure([GFM, highlightSyntax])

const CLASS_BY_NODE: Readonly<Record<string, { tag: string; className: string }>> = {
  StrongEmphasis: { tag: 'strong', className: 'folio-strong' },
  Emphasis: { tag: 'em', className: 'folio-em' },
  Strikethrough: { tag: 's', className: 'folio-strike' },
  Highlight: { tag: 'mark', className: 'folio-highlight' },
  InlineCode: { tag: 'code', className: 'folio-code' },
}

const DELIMITERS = new Set([
  'EmphasisMark',
  'StrikethroughMark',
  'HighlightMark',
  'CodeMark',
  'LinkMark',
  'URL',
  'Escape',
])

const renderNode = (node: SyntaxNode, text: string, into: ParentNode): void => {
  let pos = node.from
  for (let child = node.firstChild; child; child = child.nextSibling) {
    if (child.from > pos) into.append(document.createTextNode(text.slice(pos, child.from)))
    pos = child.to
    if (child.name === 'Escape') {
      into.append(document.createTextNode(text.slice(child.from + 1, child.to)))
      continue
    }
    if (DELIMITERS.has(child.name)) continue
    const spec = CLASS_BY_NODE[child.name]
    if (spec) {
      const el = document.createElement(spec.tag)
      el.className = spec.className
      renderNode(child, text, el)
      into.append(el)
    } else if (child.name === 'Link') {
      const url = child.getChild('URL')
      const a = document.createElement('a')
      a.className = 'folio-link'
      if (url) a.dataset['href'] = text.slice(url.from, url.to)
      renderNode(child, text, a)
      into.append(a)
    } else {
      renderNode(child, text, into)
    }
  }
  if (node.to > pos) into.append(document.createTextNode(text.slice(pos, node.to)))
}

export const renderInline = (markdown: string, into: HTMLElement): void => {
  into.replaceChildren()
  const paragraph = cellParser.parse(markdown).topNode.firstChild
  if (!paragraph) {
    into.append(document.createElement('br'))
    return
  }
  renderNode(paragraph, markdown, into)
}
