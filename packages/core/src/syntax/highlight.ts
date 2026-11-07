import { tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'

const PUNCTUATION = /[\p{P}\p{S}]/u
const EQUALS = 61
/** `==` is two characters wide. */
const MARK_LENGTH = 2
const highlightDelimiter = { resolve: 'Highlight', mark: 'HighlightMark' }

/** The `==highlight==` syntax (Obsidian), with the same flanking rules as GFM's `~~`. */
export const highlightSyntax: MarkdownConfig = {
  defineNodes: [
    { name: 'Highlight', style: { 'Highlight/...': tags.special(tags.content) } },
    { name: 'HighlightMark', style: tags.processingInstruction },
  ],
  parseInline: [
    {
      name: 'Highlight',
      parse(cx, next, pos) {
        if (next !== EQUALS || cx.char(pos + 1) !== EQUALS || cx.char(pos + MARK_LENGTH) === EQUALS) return -1
        const end = pos + MARK_LENGTH
        const before = cx.slice(pos - 1, pos)
        const after = cx.slice(end, end + 1)
        const spaceBefore = /\s|^$/.test(before)
        const spaceAfter = /\s|^$/.test(after)
        const punctBefore = PUNCTUATION.test(before)
        const punctAfter = PUNCTUATION.test(after)
        return cx.addDelimiter(
          highlightDelimiter,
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
