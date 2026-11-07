import { tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'

const PUNCTUATION = /[\p{P}\p{S}]/u
const SPACE_OR_EDGE = /\s|^$/

/**
 * An inline mark between two `delimiter`s, such as `==highlight==`, with GFM's flanking rules for
 * `~~`: a delimiter opens when text follows it and closes when text precedes it. A longer run of
 * the delimiter's character is not a delimiter. The nodes are `name` and `<name>Mark`.
 */
export const delimiterSyntax = (name: string, delimiter: string): MarkdownConfig => {
  const resolve = { resolve: name, mark: `${name}Mark` }
  const first = delimiter.codePointAt(0) ?? 0
  const last = delimiter.codePointAt(delimiter.length - 1) ?? 0
  return {
    defineNodes: [
      { name, style: { [`${name}/...`]: tags.special(tags.content) } },
      { name: `${name}Mark`, style: tags.processingInstruction },
    ],
    parseInline: [
      {
        name,
        parse(cx, next, pos) {
          const end = pos + delimiter.length
          if (next !== first || cx.slice(pos, end) !== delimiter) return -1
          if (cx.char(end) === first || cx.char(pos - 1) === last) return -1
          const before = cx.slice(pos - 1, pos)
          const after = cx.slice(end, end + 1)
          const spaceBefore = SPACE_OR_EDGE.test(before)
          const spaceAfter = SPACE_OR_EDGE.test(after)
          const punctBefore = PUNCTUATION.test(before)
          const punctAfter = PUNCTUATION.test(after)
          return cx.addDelimiter(
            resolve,
            pos,
            end,
            !spaceAfter && (!punctAfter || spaceBefore || punctBefore),
            !spaceBefore && (!punctBefore || spaceAfter || punctAfter),
          )
        },
        after: 'Emphasis',
      },
    ],
  }
}
