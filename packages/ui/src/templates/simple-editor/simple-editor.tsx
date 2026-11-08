import type { LanguageDescription } from '@codemirror/language'
import {
  type AnyExtension,
  Autocorrect,
  CharacterCount,
  ContextMenu,
  DragHandle,
  type EditorMode,
  FileHandler,
  Placeholder,
  SlashCommand,
  StarterKit,
} from '@folio-editor/core'
import { EditorContent, EditorProvider, useCounts, useEditor } from '@folio-editor/react'
import { type ReactNode, useState } from 'react'
import { EditorContextMenu } from '../../components/context-menu.tsx'
import { EditorDialogs } from '../../components/dialogs.tsx'
import {
  BlockButton,
  CommandButton,
  ListButton,
  MarkButton,
  UndoRedoButtons,
} from '../../components/feature-buttons.tsx'
import { DownloadButton, PrintButton } from '../../components/file-actions.tsx'
import { FindBar } from '../../components/find-bar.tsx'
import { InsertMenu } from '../../components/insert-menu.tsx'
import { LinkCard, LinkPopover } from '../../components/link-popover.tsx'
import { CalloutWithView, CodeBlockWithView, ImageWithView } from '../../components/node-view-extensions.ts'
import { DocumentOutline } from '../../components/outline.tsx'
import { SlashMenu } from '../../components/slash-menu.tsx'
import { SlashMenuStore } from '../../components/slash-menu-store.ts'
import { StyleMenu } from '../../components/style-menu.tsx'
import { ModeToggle, ThemeToggle } from '../../components/theme-toggle.tsx'
import { Spacer, Toolbar, ToolbarGroup, ToolbarSeparator } from '../../primitives/toolbar.tsx'

export interface SimpleEditorProps {
  /** The Markdown to start with. */
  readonly content?: string
  /** Called with the Markdown after every change. */
  readonly onChange?: (markdown: string) => void
  /** Extensions added after the starter set, such as `Mathematics`. */
  readonly extensions?: readonly AnyExtension[]
  /** Languages for code block highlighting, such as `languages` from `@codemirror/language-data`. */
  readonly codeLanguages?: readonly LanguageDescription[]
  readonly placeholder?: string
  /** The mode to start in. Default `document`, which edits like Google Docs and never shows Markdown. */
  readonly mode?: EditorMode
  /** Upload an image and resolve to its URL. With it, pasted, dropped and inserted images upload. */
  readonly upload?: (file: File) => Promise<string>
  /** Show the document outline beside the page. Default true. */
  readonly outline?: boolean
}

const WordCount = (): ReactNode => {
  const { words } = useCounts()
  return <span className="folio-ui-count">{words === 1 ? '1 word' : `${String(words)} words`}</span>
}

/** The toolbar in Google Docs' order. */
const MainToolbar = ({ upload }: { readonly upload: SimpleEditorProps['upload'] }): ReactNode => (
  <Toolbar aria-label="Formatting" className="folio-simple-toolbar">
    <ToolbarGroup>
      <UndoRedoButtons />
      <PrintButton />
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup>
      <StyleMenu />
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup>
      <MarkButton name="bold" />
      <MarkButton name="italic" />
      <MarkButton name="strike" />
      <MarkButton name="code" />
      <MarkButton name="highlight" />
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup>
      <LinkPopover />
      <InsertMenu {...(upload && { upload })} />
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup>
      <ListButton name="taskList" />
      <ListButton name="bulletList" />
      <ListButton name="orderedList" />
      <CommandButton feature="outdent" run={e => e.chain().focus().outdent().run()} />
      <CommandButton feature="indent" run={e => e.chain().focus().indent().run()} />
    </ToolbarGroup>
    <ToolbarSeparator />
    <ToolbarGroup>
      <BlockButton name="blockquote" />
      <BlockButton name="callout" />
      <BlockButton name="codeBlock" />
      <CommandButton feature="clearFormatting" run={e => e.chain().focus().clearFormatting().run()} />
    </ToolbarGroup>
    <Spacer />
    <ToolbarGroup>
      <WordCount />
      <ModeToggle />
      <ThemeToggle />
      <DownloadButton />
    </ToolbarGroup>
  </Toolbar>
)

/**
 * TipTap's Simple Editor for Markdown, laid out as Google Docs: a toolbar in Docs' order over a
 * white page on a grey canvas, the outline beside it, Docs' right-click menu, dialogs and link
 * card, a slash menu and a drag handle. On narrow screens the toolbar moves to the bottom and the
 * outline hides. Copy it and make it yours.
 */
export const SimpleEditor = ({
  content = '',
  onChange,
  extensions = [],
  codeLanguages = [],
  placeholder = "Write, or type '/' for commands…",
  mode = 'document',
  upload,
  outline = true,
}: SimpleEditorProps): ReactNode => {
  const [slash] = useState(() => new SlashMenuStore())
  const editor = useEditor({
    content,
    mode,
    autofocus: 'start',
    attributes: { 'aria-label': 'Document', spellcheck: 'true' },
    extensions: [
      StarterKit.configure({ codeBlock: false, image: false, callout: false }),
      CodeBlockWithView.configure({ languages: codeLanguages }),
      ImageWithView,
      CalloutWithView,
      Placeholder.configure({ placeholder }),
      Autocorrect,
      CharacterCount,
      ContextMenu,
      DragHandle,
      SlashCommand.configure({ render: slash.renderer }),
      ...(upload ? [FileHandler.configure({ upload })] : []),
      ...extensions,
    ],
    ...(onChange && {
      onUpdate: ({ editor: e }) => {
        onChange(e.getMarkdown())
      },
    }),
  })
  return (
    <EditorProvider editor={editor}>
      <div className="folio-theme folio-simple-editor folio-page">
        <MainToolbar upload={upload} />
        <div className="folio-page-canvas">
          {outline ? <DocumentOutline /> : null}
          <main className="folio-simple-content folio-page-sheet">
            <EditorContent editor={editor} />
          </main>
        </div>
        <SlashMenu store={slash} />
        <LinkCard />
        <EditorContextMenu />
        <EditorDialogs />
        <FindBar />
      </div>
    </EditorProvider>
  )
}
