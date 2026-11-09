import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'
import { ancestorAt } from '../helpers/syntax.ts'
import { Suggestion, type SuggestionRange, type SuggestionRenderer } from '../suggestion/suggestion.ts'

/** An entry in the slash menu. */
export interface SlashItem {
  readonly title: string
  readonly description?: string
  /** What typing at the start of a line makes this block, such as `##`. Show it only if it is true here. */
  readonly markdown?: string
  /** Extra words the query matches, such as `h1` for "Heading 1". */
  readonly aliases?: readonly string[]
  readonly group?: string
  readonly command: (props: { editor: Editor; range: SuggestionRange }) => void
}

export interface SlashCommandOptions {
  readonly char: string
  readonly items: (props: { query: string; editor: Editor }) => readonly SlashItem[]
  readonly render: (() => SuggestionRenderer<SlashItem>) | null
}

/** Filter slash items by title and aliases, keeping their order. */
export const filterSlashItems = (items: readonly SlashItem[], query: string): SlashItem[] => {
  const q = query.toLowerCase().replaceAll(/\s+/g, '')
  return items.filter(item =>
    [item.title, ...(item.aliases ?? [])].some(word => word.toLowerCase().replaceAll(/\s+/g, '').includes(q)),
  )
}

/** Delete the `/query`, then run `then`. */
const replacing =
  (then: (editor: Editor) => void) =>
  ({ editor, range }: { editor: Editor; range: SuggestionRange }): void => {
    editor.view.dispatch({ changes: { from: range.from, to: range.to } })
    then(editor)
  }

/** The blocks of the starter kit, ready to pass to `SlashCommand.configure({ items })`. */
export const defaultSlashItems: readonly SlashItem[] = [
  { group: 'Text', title: 'Text', aliases: ['paragraph', 'p'], command: replacing(e => e.commands.setParagraph()) },
  {
    group: 'Text',
    title: 'Heading 1',
    markdown: '#',
    aliases: ['h1', 'title'],
    command: replacing(e => e.commands.setHeading({ level: 1 })),
  },
  {
    group: 'Text',
    title: 'Heading 2',
    markdown: '##',
    aliases: ['h2', 'subtitle'],
    command: replacing(e => e.commands.setHeading({ level: 2 })),
  },
  {
    group: 'Text',
    title: 'Heading 3',
    markdown: '###',
    aliases: ['h3'],
    command: replacing(e => e.commands.setHeading({ level: 3 })),
  },
  {
    group: 'Lists',
    title: 'Bullet list',
    markdown: '-',
    aliases: ['ul', 'unordered'],
    command: replacing(e => e.commands.toggleBulletList()),
  },
  {
    group: 'Lists',
    title: 'Numbered list',
    markdown: '1.',
    aliases: ['ol', 'ordered'],
    command: replacing(e => e.commands.toggleOrderedList()),
  },
  {
    group: 'Lists',
    title: 'Task list',
    markdown: '- [ ]',
    aliases: ['todo', 'checkbox'],
    command: replacing(e => e.commands.toggleTaskList()),
  },
  {
    group: 'Blocks',
    title: 'Quote',
    markdown: '>',
    aliases: ['blockquote'],
    command: replacing(e => e.commands.toggleBlockquote()),
  },
  {
    group: 'Blocks',
    title: 'Callout',
    aliases: ['note', 'admonition'],
    command: replacing(e => e.commands.setCallout({ type: 'note', title: 'Note' })),
  },
  {
    group: 'Blocks',
    title: 'Toggle',
    aliases: ['details', 'collapse', 'fold'],
    command: replacing(e => e.commands.setCallout({ type: 'note', title: 'Toggle', folded: true })),
  },
  {
    group: 'Blocks',
    title: 'Code block',
    aliases: ['code', 'fence'],
    command: replacing(e => e.commands.setCodeBlock()),
  },
  { group: 'Insert', title: 'Table', aliases: ['grid'], command: replacing(e => e.commands.insertTable()) },
  {
    group: 'Insert',
    title: 'Divider',
    aliases: ['hr', 'rule', 'separator'],
    command: replacing(e => e.commands.setHorizontalRule()),
  },
  {
    group: 'Insert',
    title: 'Footnote',
    aliases: ['note', 'reference'],
    command: replacing(e => e.commands.insertFootnote()),
  },
]

/** The `/` block menu. You supply `render`; Folio supplies matching, positions and commands. */
export const SlashCommand: Extension<SlashCommandOptions> = Extension.create<SlashCommandOptions>({
  name: 'slashCommand',
  addOptions: () => ({
    char: '/',
    items: ({ query }) => filterSlashItems(defaultSlashItems, query),
    render: null,
  }),
  addCodeMirrorExtensions() {
    const { char, items, render } = this.options
    if (!render) return []
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        char,
        allowSpaces: true,
        startOfLine: false,
        items,
        render,
        command: ({ editor, range, item }) => {
          item.command({ editor, range })
        },
        // Not inside code or math, where `/` is content.
        allow: ({ editor, range }) =>
          ancestorAt(editor.state, range.from, /^(FencedCode|InlineCode|BlockMath|InlineMath)$/, 1) === null,
      }),
    ]
  },
})
