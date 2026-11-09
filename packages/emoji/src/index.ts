import { EditorState } from '@codemirror/state'
import {
  type Editor,
  Extension,
  isInside,
  type SlashItem,
  Suggestion,
  type SuggestionRange,
  type SuggestionRenderer,
} from '@folio-editor/core'
import { type EmojiItem, emojiForShortcode, searchEmoji } from './data.ts'

export type { EmojiItem } from './data.ts'
export { loadEmoji, searchEmoji } from './data.ts'

export interface EmojiOptions {
  /** Draws the list of matches. You supply it; `EmojiMenu` in `@folio-editor/ui` is one. */
  readonly render: (() => SuggestionRenderer<EmojiItem>) | null
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    emoji: {
      /** Insert the character at the cursor. An emoji is plain text in the Markdown. */
      insertEmoji: (emoji: string) => ReturnType
    }
  }
}

/** The fewest characters after `:` that open the list, so `:)` and a lone `:` never do. */
const MIN_QUERY = 2

const LITERAL = /^(?:FencedCode|CodeBlock|InlineCode|BlockMath|InlineMath|HTMLBlock)$/

const SHORTCODE_BEFORE_CURSOR = /(?:^|\s):([\w+-]+):$/

const allowedAt = (editor: Editor): boolean => editor.mode !== 'source' && !isInside(editor.state, LITERAL)

/** The closing `:` of a shortcode someone typed out whole makes it the emoji. */
const closingColon = (editor: Editor) =>
  EditorState.transactionFilter.of(tr => {
    if (!tr.docChanged || !tr.isUserEvent('input.type') || editor.mode === 'source') return tr
    if (tr.newDoc.sliceString(tr.newSelection.main.head - 1, tr.newSelection.main.head) !== ':') return tr
    const head = tr.newSelection.main.head
    const line = tr.newDoc.lineAt(head)
    const shortcode = SHORTCODE_BEFORE_CURSOR.exec(line.text.slice(0, head - line.from))?.[1]
    const emoji = shortcode === undefined ? undefined : emojiForShortcode(shortcode)
    if (shortcode === undefined || emoji === undefined || !allowedAt(editor)) return tr
    const from = head - shortcode.length - ':'.length - ':'.length
    return [
      tr,
      { changes: { from, to: head, insert: emoji }, selection: { anchor: from + emoji.length }, sequential: true },
    ]
  })

const replacingWith = (editor: Editor, range: SuggestionRange, insert: string): void => {
  editor.view.dispatch({
    changes: { ...range, insert },
    selection: { anchor: range.from + insert.length },
    userEvent: 'input.emoji',
    scrollIntoView: true,
  })
}

/** The `/` menu's Emoji item: it starts a `:` search where the cursor is. */
export const emojiSlashItem: SlashItem = {
  group: 'Insert',
  title: 'Emoji',
  aliases: ['smiley', 'emoticon'],
  command: ({ editor, range }) => {
    replacingWith(editor, range, ':')
  },
}

/** Finding emoji by name. What goes in the Markdown is the character, so no syntax is added. */
export const Emoji: Extension<EmojiOptions> = Extension.create<EmojiOptions>({
  name: 'emoji',
  addOptions: () => ({ render: null }),
  addMeta: () => ({ emoji: { label: 'Emoji', icon: 'smile', group: 'Insert' } }),
  addCommands: () => ({
    insertEmoji:
      emoji =>
      ({ state, dispatch }) => {
        dispatch?.({ ...state.replaceSelection(emoji), userEvent: 'input.emoji', scrollIntoView: true })
        return true
      },
  }),
  addCodeMirrorExtensions() {
    const { editor, options } = this
    const { render } = options
    if (!render) return [closingColon(editor)]
    return [
      closingColon(editor),
      Suggestion<EmojiItem>({
        editor,
        char: ':',
        items: async ({ query }) => (query.length < MIN_QUERY ? [] : searchEmoji(query)),
        command: ({ editor: e, range, item }) => {
          replacingWith(e, range, item.emoji)
        },
        allow: ({ editor: e }) => allowedAt(e),
        render,
      }),
    ]
  },
})
