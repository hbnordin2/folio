import type { LanguageDescription } from '@codemirror/language'
import {
  type AnyExtension,
  Autocorrect,
  CharacterCount,
  ContextMenu,
  DragHandle,
  defaultSlashItems,
  type Editor,
  type EditorMode,
  FileHandler,
  filterSlashItems,
  InvisibleCharacters,
  Mention,
  Placeholder,
  type PlaceholderProps,
  SlashCommand,
  StarterKit,
  Tag,
  TitleFirst,
} from '@folio-editor/core'
import { Emoji, type EmojiItem, emojiSlashItem } from '@folio-editor/emoji'
import { useEditor } from '@folio-editor/react'
import {
  CalloutWithView,
  CodeBlockWithView,
  FrontmatterWithView,
  ImageWithView,
} from '../../components/node-view-extensions.ts'
import type { SlashMenuStore } from '../../components/slash-menu-store.ts'
import { startsWithTitle } from '../../components/starters.ts'
import type { SuggestionMenuStore } from '../../components/suggestion-menu-store.ts'

/** The people `@` offers for what follows it. */
export type MentionSource = (query: string) => readonly string[] | Promise<readonly string[]>

/** The stores behind the template's two suggestion menus. */
export interface TemplateMenus {
  readonly slash: SlashMenuStore
  readonly emoji: SuggestionMenuStore<EmojiItem>
  readonly mention: SuggestionMenuStore<string>
}

/** The placeholder: the title prompt on a document whose first letter will be a title, otherwise `text`. */
const promptOr =
  (text: string) =>
  ({ editor, empty }: PlaceholderProps): string =>
    empty && startsWithTitle(editor) ? 'Untitled' : text

/** The template's editor: the StarterKit with the kit's node views, Docs' extras and the host's own. */
export const useTemplateEditor = (
  {
    content,
    onChange,
    extensions,
    codeLanguages,
    placeholder,
    mode,
    upload,
    mentions,
  }: {
    readonly content: string
    readonly onChange: ((markdown: string) => void) | undefined
    readonly extensions: readonly AnyExtension[]
    readonly codeLanguages: readonly LanguageDescription[]
    readonly placeholder: string
    readonly mode: EditorMode
    readonly upload: ((file: File) => Promise<string>) | undefined
    readonly mentions: MentionSource | undefined
  },
  menus: TemplateMenus,
): Editor | null =>
  useEditor({
    content,
    mode,
    autofocus: 'start',
    attributes: { 'aria-label': 'Document', spellcheck: 'true' },
    extensions: [
      StarterKit.configure({ codeBlock: false, image: false, callout: false, frontmatter: false }),
      FrontmatterWithView,
      CodeBlockWithView.configure({ languages: codeLanguages }),
      ImageWithView,
      CalloutWithView,
      Placeholder.configure({ placeholder: promptOr(placeholder) }),
      TitleFirst,
      Autocorrect,
      CharacterCount,
      InvisibleCharacters,
      Tag,
      Mention.configure({
        items: mentions ? async ({ query }) => mentions(query) : null,
        render: menus.mention.renderer,
      }),
      ContextMenu,
      DragHandle,
      SlashCommand.configure({
        render: menus.slash.renderer,
        items: ({ query }) => filterSlashItems([...defaultSlashItems, emojiSlashItem], query),
      }),
      Emoji.configure({ render: menus.emoji.renderer }),
      ...(upload ? [FileHandler.configure({ upload })] : []),
      ...extensions,
    ],
    ...(onChange && {
      onUpdate: ({ editor: e }) => {
        onChange(e.getMarkdown())
      },
    }),
  })
