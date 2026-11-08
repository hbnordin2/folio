import type { LanguageDescription } from '@codemirror/language'
import {
  type AnyExtension,
  CharacterCount,
  DragHandle,
  type EditorMode,
  Placeholder,
  SlashCommand,
  StarterKit,
} from '@folio-editor/core'
import { EditorContent, EditorProvider, useCounts, useEditor } from '@folio-editor/react'
import { type ReactNode, useState } from 'react'
import { BlockButton, ListButton, MarkButton, UndoRedoButtons } from '../../components/feature-buttons.tsx'
import { LinkCard, LinkPopover } from '../../components/link-popover.tsx'
import { HeadingMenu, InsertMenu } from '../../components/menus.tsx'
import { CalloutWithView, CodeBlockWithView, ImageWithView } from '../../components/node-view-extensions.ts'
import { SlashMenu } from '../../components/slash-menu.tsx'
import { SlashMenuStore } from '../../components/slash-menu-store.ts'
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
}

const WordCount = (): ReactNode => {
  const { words } = useCounts()
  return <span className="folio-ui-count">{words === 1 ? '1 word' : `${String(words)} words`}</span>
}

const MainToolbar = (): ReactNode => {
  return (
    <Toolbar aria-label="Formatting" className="folio-simple-toolbar">
      <Spacer />
      <ToolbarGroup>
        <UndoRedoButtons />
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <HeadingMenu />
        <ListButton name="bulletList" />
        <ListButton name="orderedList" />
        <ListButton name="taskList" />
        <BlockButton name="blockquote" />
        <BlockButton name="codeBlock" />
        <BlockButton name="callout" />
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <MarkButton name="bold" />
        <MarkButton name="italic" />
        <MarkButton name="strike" />
        <MarkButton name="code" />
        <MarkButton name="highlight" />
        <LinkPopover />
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarGroup>
        <InsertMenu />
      </ToolbarGroup>
      <Spacer />
      <ToolbarGroup>
        <WordCount />
        <ModeToggle />
        <ThemeToggle />
      </ToolbarGroup>
    </Toolbar>
  )
}

/**
 * TipTap's Simple Editor, for Markdown: one sticky toolbar, the document column, a slash menu and
 * a drag handle. On narrow screens the toolbar moves to the bottom. Copy it and make it yours.
 */
export const SimpleEditor = ({
  content = '',
  onChange,
  extensions = [],
  codeLanguages = [],
  placeholder = "Write, or type '/' for commands…",
  mode = 'document',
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
      CharacterCount,
      DragHandle,
      SlashCommand.configure({ render: slash.renderer }),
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
      <div className="folio-theme folio-simple-editor">
        <MainToolbar />
        <main className="folio-simple-content">
          <EditorContent editor={editor} />
        </main>
        <SlashMenu store={slash} />
        <LinkCard />
      </div>
    </EditorProvider>
  )
}
