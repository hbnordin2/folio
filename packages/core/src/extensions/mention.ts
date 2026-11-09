import { EditorView, WidgetType } from '@codemirror/view'
import type { MarkdownConfig } from '@lezer/markdown'
import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'
import { isInside } from '../helpers/syntax.ts'
import type { PreviewContext } from '../preview/preview-context.ts'
import { Suggestion, type SuggestionRenderer } from '../suggestion/suggestion.ts'

export interface MentionOptions {
  /** The people matching what follows `@`. Without it, `@` is plain text. */
  readonly items: ((props: { query: string; editor: Editor }) => readonly string[] | Promise<readonly string[]>) | null
  /** Draws the list of matches. */
  readonly render: (() => SuggestionRenderer<string>) | null
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    mention: {
      /** Write `[[name]]` at the cursor. */
      insertMention: (name: string) => ReturnType
    }
  }
}

const OPEN_BRACKET = 91
const MENTION = /^\[\[([^[\]|\n]+)(?:\|([^[\]|\n]+))?\]\]/
const LITERAL = /^(?:FencedCode|CodeBlock|InlineCode|BlockMath|InlineMath|HTMLBlock)$/

/** `[[Name]]` and `[[target|label]]`, which CommonMark reads as a link in brackets. */
const mentionSyntax: MarkdownConfig = {
  defineNodes: [{ name: 'Mention' }],
  parseInline: [
    {
      name: 'Mention',
      before: 'Link',
      parse(cx, next, pos) {
        if (next !== OPEN_BRACKET || cx.char(pos + 1) !== OPEN_BRACKET) return -1
        const match = MENTION.exec(cx.slice(pos, cx.end))
        return match ? cx.addElement(cx.elt('Mention', pos, pos + match[0].length)) : -1
      },
    },
  ],
}

class MentionChip extends WidgetType {
  readonly name: string
  readonly label: string

  constructor(name: string, label: string) {
    super()
    this.name = name
    this.label = label
  }

  override eq(other: MentionChip): boolean {
    return other.name === this.name && other.label === this.label
  }

  toDOM(): HTMLElement {
    const chip = document.createElement('span')
    chip.className = 'folio-mention'
    chip.dataset['name'] = this.name
    chip.textContent = `@${this.label}`
    return chip
  }

  // Clicks reach the editor, which tells the host about them.
  override ignoreEvent(): boolean {
    return false
  }
}

const drawMention = (ctx: PreviewContext): void => {
  const match = MENTION.exec(ctx.text)
  const name = match?.[1]
  if (name === undefined) return
  if (ctx.touched) ctx.mark(ctx.from, ctx.to, { class: 'folio-syntax' })
  else ctx.replace(ctx.from, ctx.to, new MentionChip(name, match?.[2] ?? name))
}

/** A person's name as it can sit between `[[` and `]]`. */
const writable = (name: string): string => name.replaceAll(/[[\]|\n]/g, ' ').trim()

/** People as `[[Name]]`, drawn as a chip. A person is their name in the file: nothing is hidden. */
export const Mention: Extension<MentionOptions> = Extension.create<MentionOptions>({
  name: 'mention',
  addOptions: () => ({ items: null, render: null }),
  addMarkdownSyntax: () => [mentionSyntax],
  addPreview: () => ({ Mention: drawMention }),
  addCommands: () => ({
    insertMention:
      name =>
      ({ state, dispatch }) => {
        dispatch?.({
          ...state.replaceSelection(`[[${writable(name)}]]`),
          userEvent: 'input.mention',
          scrollIntoView: true,
        })
        return true
      },
  }),
  addCodeMirrorExtensions() {
    const { editor, options } = this
    const { items, render } = options
    const clicks = EditorView.domEventHandlers({
      click(event) {
        const chip = event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('.folio-mention') : null
        if (chip) editor.emit('mention', { editor, name: chip.dataset['name'] ?? '', event })
        return false
      },
    })
    if (!items || !render) return [clicks]
    return [
      clicks,
      Suggestion<string>({
        editor,
        char: '@',
        items,
        render,
        allow: ({ editor: e }) => e.mode !== 'source' && !isInside(e.state, LITERAL),
        command: ({ editor: e, range, item }) => {
          const insert = `[[${writable(item)}]]`
          e.view.dispatch({
            changes: { ...range, insert },
            selection: { anchor: range.from + insert.length },
            userEvent: 'input.mention',
            scrollIntoView: true,
          })
        },
      }),
    ]
  },
})
