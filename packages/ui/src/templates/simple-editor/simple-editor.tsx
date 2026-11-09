import type { LanguageDescription } from '@codemirror/language'
import {
  type AnyExtension,
  Autocorrect,
  CharacterCount,
  ContextMenu,
  DragHandle,
  type Editor,
  type EditorMode,
  FileHandler,
  Placeholder,
  type PlaceholderProps,
  SlashCommand,
  StarterKit,
  TitleFirst,
} from '@folio-editor/core'
import { EditorContent, EditorProvider, useEditor } from '@folio-editor/react'
import { type ReactNode, useCallback, useLayoutEffect, useRef, useState } from 'react'
import { BlankPage } from '../../components/blank-page.tsx'
import { BlockMenu } from '../../components/block-menu.tsx'
import { useChromeKeys } from '../../components/chrome-keys.ts'
import { EditorContextMenu } from '../../components/context-menu.tsx'
import { EditorDialogs } from '../../components/dialogs.tsx'
import { DocHeader } from '../../components/doc-header.tsx'
import { type ChromeState, docsMenus } from '../../components/docs-menus.tsx'
import { DocsToolbar } from '../../components/docs-toolbar.tsx'
import { FindBar } from '../../components/find-bar.tsx'
import { LinkCard } from '../../components/link-popover.tsx'
import { MenuSearch } from '../../components/menu-search.tsx'
import { LiveWordCount } from '../../components/mode-menu.tsx'
import { CalloutWithView, CodeBlockWithView, ImageWithView } from '../../components/node-view-extensions.ts'
import { DocumentOutline } from '../../components/outline.tsx'
import { usePageZoom } from '../../components/page-zoom.ts'
import { SelectionToolbar } from '../../components/selection-toolbar.tsx'
import { SlashMenu } from '../../components/slash-menu.tsx'
import { SlashMenuStore } from '../../components/slash-menu-store.ts'
import { defaultStarters, type Starter, startsWithTitle } from '../../components/starters.ts'
import { TableMenu } from '../../components/table-menu.tsx'
import { useTheme } from '../../components/theme.ts'
import type { Zoom } from '../../components/zoom-menu.tsx'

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
  /** Show the document outline beside the page at first. Default true; View › Show outline changes it. */
  readonly outline?: boolean
  /** The document's name, shown in Docs' title row and used for downloads. Without it, no title row. */
  readonly title?: string
  /** Called with a new name when the title is edited; with it, File › Rename and the title field rename. */
  readonly onTitleChange?: (title: string) => void
  /** What the blank page offers to start from. Default `defaultStarters`; an empty list shows none. */
  readonly starters?: readonly Starter[]
}

/** The placeholder: the title prompt on a document whose first letter will be a title, otherwise `text`. */
const promptOr =
  (text: string) =>
  ({ editor, empty }: PlaceholderProps): string =>
    empty && startsWithTitle(editor) ? 'Untitled' : text

/** The template's editor: the StarterKit with the kit's node views, Docs' extras and the host's own. */
const useTemplateEditor = (
  {
    content,
    onChange,
    extensions,
    codeLanguages,
    placeholder,
    mode,
    upload,
  }: {
    readonly content: string
    readonly onChange: ((markdown: string) => void) | undefined
    readonly extensions: readonly AnyExtension[]
    readonly codeLanguages: readonly LanguageDescription[]
    readonly placeholder: string
    readonly mode: EditorMode
    readonly upload: ((file: File) => Promise<string>) | undefined
  },
  slash: SlashMenuStore,
): Editor | null =>
  useEditor({
    content,
    mode,
    autofocus: 'start',
    attributes: { 'aria-label': 'Document', spellcheck: 'true' },
    extensions: [
      StarterKit.configure({ codeBlock: false, image: false, callout: false }),
      CodeBlockWithView.configure({ languages: codeLanguages }),
      ImageWithView,
      CalloutWithView,
      Placeholder.configure({ placeholder: promptOr(placeholder) }),
      TitleFirst,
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

/** The menus that open from the document's own content. */
const ContentMenus = (): ReactNode => (
  <>
    <LinkCard />
    <EditorContextMenu />
    <TableMenu />
    <BlockMenu />
    <SelectionToolbar />
  </>
)

/** The template's own state: what Docs' chrome shows and changes outside the document. */
const useDocsChrome = (
  editor: Editor | null,
  {
    outline,
    title,
    onTitleChange,
  }: {
    readonly outline: boolean
    readonly title: string | undefined
    readonly onTitleChange: ((title: string) => void) | undefined
  },
) => {
  const [outlineShown, setOutlineShown] = useState(outline)
  const [menusHidden, setMenusHidden] = useState(false)
  const [zoom, setZoom] = useState<Zoom>(DEFAULT_ZOOM)
  const [liveCount, setLiveCount] = useState(false)
  const [notice, setNotice] = useState('')
  const theme = useTheme()
  const titleRef = useRef<HTMLInputElement>(null)
  const toggleMenus = useCallback(() => {
    setMenusHidden(hidden => !hidden)
  }, [])
  const chrome: ChromeState = {
    outline: { shown: outlineShown, set: setOutlineShown },
    theme,
    rename: onTitleChange ? () => titleRef.current?.select() : null,
    fileName: title ?? 'document',
    notify: setNotice,
  }
  const menus = (): ReturnType<typeof docsMenus> => (editor ? docsMenus(editor, chrome) : [])
  return {
    menus,
    titleRef,
    outlineShown,
    menusHidden,
    toggleMenus,
    zoom,
    setZoom,
    live: { shown: liveCount, set: setLiveCount },
    notice,
  }
}

const DEFAULT_ZOOM: Zoom = 100

/**
 * TipTap's Simple Editor for Markdown, laid out as Google Docs: a title row and menu bar over a
 * toolbar in Docs' order, a white page on a grey canvas with the outline beside it, Docs'
 * right-click menu, dialogs and link card, a slash menu and a drag handle. On narrow screens the
 * toolbar folds into "More", the menus into one "Menus" menu, and the outline hides. Copy it and
 * make it yours.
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
  title,
  onTitleChange,
  starters = defaultStarters,
}: SimpleEditorProps): ReactNode => {
  const [slash] = useState(() => new SlashMenuStore())
  const editor = useTemplateEditor({ content, onChange, extensions, codeLanguages, placeholder, mode, upload }, slash)
  const chrome = useDocsChrome(editor, { outline, title, onTitleChange })
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLDivElement>(null)
  useChromeKeys(root, editor, chrome.toggleMenus)
  const zoom = usePageZoom(canvas, chrome.zoom)
  // The page's stylesheet scales the sheet, its margins and its text by this factor.
  useLayoutEffect(() => {
    root.current?.style.setProperty('--folio-page-zoom', String(zoom))
  }, [zoom])
  return (
    <EditorProvider editor={editor}>
      <div ref={root} className="folio-theme folio-simple-editor folio-page">
        <div className="folio-docs-chrome">
          {chrome.menusHidden ? null : (
            <DocHeader title={title} onTitleChange={onTitleChange} titleRef={chrome.titleRef} menus={chrome.menus} />
          )}
          <DocsToolbar
            zoom={chrome.zoom}
            onZoom={chrome.setZoom}
            menusHidden={chrome.menusHidden}
            onToggleMenus={chrome.toggleMenus}
          />
        </div>
        <div ref={canvas} className="folio-page-canvas">
          {chrome.outlineShown ? <DocumentOutline /> : null}
          <main className="folio-simple-content folio-page-sheet">
            <EditorContent editor={editor} />
            <BlankPage starters={starters} />
          </main>
          {chrome.live.shown ? <LiveWordCount /> : null}
        </div>
        <SlashMenu store={slash} />
        <ContentMenus />
        <EditorDialogs upload={upload} liveCount={chrome.live} />
        <MenuSearch menus={chrome.menus} />
        <FindBar />
        {chrome.notice === '' ? null : (
          <p className="folio-ui-notice" role="status">
            {chrome.notice}
          </p>
        )}
      </div>
    </EditorProvider>
  )
}
