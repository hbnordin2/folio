import { tags } from '@lezer/highlight'
import type { BlockContext, MarkdownConfig } from '@lezer/markdown'

/**
 * The containers each parse has seen close. A container's composite value is its start position
 * times `ID_STEP` plus its fence length, which names it uniquely within the parse.
 */
const closed = new WeakMap<BlockContext, Set<number>>()
const ID_STEP = 1000

/** The length of the run of `char` at the start of `text`. */
const runLength = (text: string, char: string): number => {
  let n = 0
  while (text.charAt(n) === char) n++
  return n
}

/**
 * A container between fence lines, such as `:::details Title` … `:::`. The opening line is at
 * least `fence` and an info string that `info` matches; the container ends at a bare fence at least
 * as long as its opening, as a code fence does, so a longer outer fence holds a nested one. Its body
 * is ordinary Markdown. The fences are `<name>Mark` nodes and the info string is `<name>Info`.
 */
export const fenceSyntax = (name: string, fence: string, info: RegExp): MarkdownConfig => {
  const char = fence.charAt(0)
  const mark = `${name}Mark`
  const opens = (length: number, text: string): boolean =>
    length >= fence.length && text.trim() !== '' && info.test(text.trim())
  return {
    defineNodes: [
      {
        name,
        block: true,
        style: tags.quote,
        composite: (cx, line, value) => {
          const set = closed.get(cx) ?? new Set<number>()
          closed.set(cx, set)
          if (set.has(value)) return false
          const rest = line.text.slice(line.pos)
          const length = runLength(rest, char)
          if (length >= value % ID_STEP && rest.slice(length).trim() === '') {
            line.addMarker(cx.elt(mark, cx.lineStart + line.pos, cx.lineStart + line.pos + length))
            line.moveBase(line.text.length)
            set.add(value)
          }
          return true
        },
      },
      { name: mark, style: tags.processingInstruction },
      { name: `${name}Info`, style: tags.labelName },
    ],
    parseBlock: [
      {
        name,
        parse(cx, line) {
          const rest = line.text.slice(line.pos)
          const length = runLength(rest, char)
          const text = rest.slice(length)
          if (!opens(length, text)) return false
          const from = cx.lineStart + line.pos
          const infoFrom = from + length + (text.length - text.trimStart().length)
          cx.startComposite(name, line.pos, from * ID_STEP + length)
          cx.addElement(cx.elt(mark, from, from + length))
          cx.addElement(cx.elt(`${name}Info`, infoFrom, from + rest.trimEnd().length))
          line.moveBase(line.text.length)
          return null
        },
        // An opening fence starts the container even straight after a paragraph line.
        endLeaf: (_cx, line) => {
          const rest = line.text.slice(line.pos)
          const length = runLength(rest, char)
          return opens(length, rest.slice(length))
        },
      },
    ],
  }
}
