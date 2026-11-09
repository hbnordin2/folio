import { Prec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { MarkdownConfig } from '@lezer/markdown'
import { Extension } from '../extension/extension.ts'

const HASH = 35
/** Where a tag may start: a line's start, or after whitespace or an opening parenthesis. */
const LEFT_EDGE = /^[\s(]$/
const BODY = /^[\p{L}\p{N}_/-]+/u
const NOT_ONLY_DIGITS = /\D/
const LETTER = /^[\p{L}_]/u

/** `#tag`, with a clean left edge and at least one character that is not a digit. */
const tagSyntax: MarkdownConfig = {
  defineNodes: [{ name: 'Tag' }],
  parseInline: [
    {
      name: 'Tag',
      before: 'Link',
      parse(cx, next, pos) {
        if (next !== HASH) return -1
        if (pos > cx.offset && !LEFT_EDGE.test(cx.slice(pos - 1, pos))) return -1
        const body = BODY.exec(cx.slice(pos + 1, cx.end))?.[0]
        if (body === undefined || !NOT_ONLY_DIGITS.test(body)) return -1
        return cx.addElement(cx.elt('Tag', pos, pos + 1 + body.length))
      },
    },
  ],
}

/** `#tag`, drawn as a tag. It stays text, so a letter of it can be changed like any other. */
export const Tag: Extension = Extension.create({
  name: 'tag',
  addMarkdownSyntax: () => [tagSyntax],
  addPreview: () => ({
    Tag: ctx => {
      ctx.mark(ctx.from, ctx.to, { class: 'folio-tag' })
    },
  }),
  addCodeMirrorExtensions() {
    const { editor } = this
    return [
      EditorView.domEventHandlers({
        click(event) {
          const tag = event.target instanceof Element ? event.target.closest('.folio-tag') : null
          if (tag) editor.emit('tag', { editor, name: tag.textContent.slice(1), event })
          return false
        },
      }),
      // Document mode escapes a `#` that starts a line, in case it becomes a heading. A letter settles that.
      Prec.highest(
        EditorView.inputHandler.of((view, from, to, text) => {
          if (from !== to || view.composing || !LETTER.test(text)) return false
          if (editor.mode !== 'document' || editor.markdownShortcuts === 'none') return false
          const line = view.state.doc.lineAt(from)
          if (line.text !== String.raw`\#` || from !== line.to) return false
          const insert = `#${text}`
          view.dispatch({
            changes: { from: line.from, to: from, insert },
            selection: { anchor: line.from + insert.length },
            userEvent: 'input.type',
          })
          return true
        }),
      ),
    ]
  },
})
