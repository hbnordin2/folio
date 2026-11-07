import type { MarkdownConfig } from '@lezer/markdown'
import { tags as t } from '@lezer/highlight'

/**
 * Folio's Markdown dialect = GFM (tables, task lists, strikethrough, autolinks)
 * + the extensions below. Anything not expressible here doesn't exist in the editor.
 */

const Punctuation = /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~\p{P}\p{S}]/u
const HighlightDelim = { resolve: 'Highlight', mark: 'HighlightMark' }

/** `==highlight==` (Obsidian), modelled on lezer's own Strikethrough. */
export const Highlight: MarkdownConfig = {
  defineNodes: [
    { name: 'Highlight', style: { 'Highlight/...': t.special(t.content) } },
    { name: 'HighlightMark', style: t.processingInstruction },
  ],
  parseInline: [
    {
      name: 'Highlight',
      parse(cx, next, pos) {
        if (next != 61 /* = */ || cx.char(pos + 1) != 61 || cx.char(pos + 2) == 61) return -1
        const before = cx.slice(pos - 1, pos)
        const after = cx.slice(pos + 2, pos + 3)
        const sBefore = /\s|^$/.test(before)
        const sAfter = /\s|^$/.test(after)
        const pBefore = Punctuation.test(before)
        const pAfter = Punctuation.test(after)
        return cx.addDelimiter(
          HighlightDelim,
          pos,
          pos + 2,
          !sAfter && (!pAfter || sBefore || pBefore),
          !sBefore && (!pBefore || sAfter || pAfter),
        )
      },
      after: 'Emphasis',
    },
  ],
}

const isSpace = (ch: number) => ch == 32 || ch == 9 || ch == 10 || ch == -1
const isDigit = (ch: number) => ch >= 48 && ch <= 57

/**
 * `$x^2$` inline math (Pandoc/Obsidian rule: no space just inside the
 * dollars, and the closing `$` isn't followed by a digit, so "$5 and $10" stays text).
 */
export const InlineMath: MarkdownConfig = {
  defineNodes: [
    { name: 'InlineMath', style: t.special(t.content) },
    { name: 'InlineMathMark', style: t.processingInstruction },
  ],
  parseInline: [
    {
      name: 'InlineMath',
      parse(cx, next, pos) {
        if (next != 36 /* $ */ || cx.char(pos + 1) == 36 || isSpace(cx.char(pos + 1))) return -1
        for (let i = pos + 1; i < cx.end; i++) {
          const ch = cx.char(i)
          if (ch == 92 /* \ */) {
            i++
            continue
          }
          if (ch != 36) continue
          if (isSpace(cx.char(i - 1)) || isDigit(cx.char(i + 1))) return -1
          return cx.addElement(
            cx.elt('InlineMath', pos, i + 1, [cx.elt('InlineMathMark', pos, pos + 1), cx.elt('InlineMathMark', i, i + 1)]),
          )
        }
        return -1
      },
      before: 'Emphasis',
    },
  ],
}

/** `$$ … $$` display math on its own lines (or `$$x$$` on one line). */
export const BlockMath: MarkdownConfig = {
  defineNodes: [
    { name: 'BlockMath', block: true, style: t.special(t.content) },
    { name: 'BlockMathMark', style: t.processingInstruction },
  ],
  parseBlock: [
    {
      name: 'BlockMath',
      parse(cx, line) {
        if (line.next != 36 || line.text.charCodeAt(line.pos + 1) != 36) return false
        const start = cx.lineStart + line.pos
        const marks = [cx.elt('BlockMathMark', start, start + 2)]
        const rest = line.text.slice(line.pos + 2)
        if (/\$\$\s*$/.test(rest) && rest.trim().length > 2) {
          const close = cx.lineStart + line.text.lastIndexOf('$$')
          marks.push(cx.elt('BlockMathMark', close, close + 2))
          const end = cx.lineStart + line.text.length
          cx.nextLine()
          cx.addElement(cx.elt('BlockMath', start, end, marks))
          return true
        }
        let end = cx.lineStart + line.text.length
        while (cx.nextLine()) {
          end = cx.lineStart + line.text.length
          if (/^\s*\$\$\s*$/.test(line.text)) {
            const m = cx.lineStart + line.text.indexOf('$$')
            marks.push(cx.elt('BlockMathMark', m, m + 2))
            cx.nextLine()
            break
          }
        }
        cx.addElement(cx.elt('BlockMath', start, end, marks))
        return true
      },
      before: 'FencedCode',
    },
  ],
}

export const dialectExtensions = [Highlight, InlineMath, BlockMath]
