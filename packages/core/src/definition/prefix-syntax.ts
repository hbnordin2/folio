import { tags } from '@lezer/highlight'
import type { BlockContext, Line, MarkdownConfig } from '@lezer/markdown'

/**
 * How many characters of `line` from its current position are the marker: the whole `prefix`, or
 * the prefix without its trailing space on an otherwise blank line. Zero when it is not there.
 */
const markerLength = (line: Line, prefix: string): number => {
  const rest = line.text.slice(line.pos)
  if (rest.startsWith(prefix)) return prefix.length
  const bare = prefix.trimEnd()
  return bare !== '' && rest.trimEnd() === bare ? rest.length : 0
}

/**
 * A block whose every line starts with `prefix`, such as `%% `. It is a composite block, so its
 * lines hold ordinary Markdown and the same block nests inside itself, as quotes do. Each line's
 * marker is a `<name>Mark` node.
 */
export const prefixSyntax = (name: string, prefix: string): MarkdownConfig => {
  const mark = `${name}Mark`
  const marker = (cx: BlockContext, line: Line, length: number) =>
    cx.elt(mark, cx.lineStart + line.pos, cx.lineStart + line.pos + length)
  return {
    defineNodes: [
      {
        name,
        block: true,
        style: tags.quote,
        composite: (cx, line) => {
          const length = markerLength(line, prefix)
          if (length === 0) return false
          line.addMarker(marker(cx, line, length))
          line.moveBase(line.pos + length)
          return true
        },
      },
      { name: mark, style: tags.processingInstruction },
    ],
    parseBlock: [
      {
        name,
        before: 'Blockquote',
        parse(cx, line) {
          const length = markerLength(line, prefix)
          if (length === 0) return false
          cx.startComposite(name, line.pos)
          cx.addElement(marker(cx, line, length))
          line.moveBase(line.pos + length)
          return null
        },
        // A marker starts the block even straight after a paragraph line, as `>` does.
        endLeaf: (_cx, line) => markerLength(line, prefix) > 0,
      },
    ],
  }
}
