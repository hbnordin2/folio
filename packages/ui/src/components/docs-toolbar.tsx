import type { Editor, HeadingLevel } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { printDocument } from './document-files.ts'
import { CommandButton, ListButton, MarkButton, UndoRedoButtons } from './feature-buttons.tsx'
import { PrintButton } from './file-actions.tsx'
import { LinkPopover } from './link-popover.tsx'
import { featureItem, type MenuNode } from './menu-tree.ts'
import { ModeMenu } from './mode-menu.tsx'
import { PaintFormatButton } from './paint-format.tsx'
import { StyleMenu } from './style-menu.tsx'
import { OverflowToolbar, type ToolbarGroupSpec } from './toolbar-overflow.tsx'
import { type Zoom, ZoomMenu } from './zoom-menu.tsx'

// Keyed by tag name so the levels are named values rather than bare numbers.
const LEVELS: readonly HeadingLevel[] = Object.values({ h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const)

const toggle = (editor: Editor, name: string) => (): void => {
  editor.chain().focus().toggleNode(name).run()
}

/** Docs' search box at the toolbar's start, as a button: it opens the menu search (Alt+/). */
const MenuSearchButton = (): ReactNode => {
  const editor = useCurrentEditor()
  return (
    <Button tooltip="Search the menus" shortcut="Alt-/" onClick={() => editor?.commands.openDialog('menuSearch')}>
      <Icon name="search" />
    </Button>
  )
}

const historyGroup = (editor: Editor, zoom: Zoom, onZoom: (zoom: Zoom) => void): ToolbarGroupSpec => ({
  id: 'history',
  controls: (
    <>
      <MenuSearchButton />
      <UndoRedoButtons />
      <PrintButton />
      <PaintFormatButton />
      <ZoomMenu zoom={zoom} onZoom={onZoom} />
    </>
  ),
  menu: (): MenuNode[] => [
    ...featureItem(editor, 'undo', () => editor.commands.undo()),
    ...featureItem(editor, 'redo', () => editor.commands.redo()),
    {
      kind: 'item',
      label: 'Print',
      icon: 'printer',
      shortcut: 'Mod-p',
      run: () => {
        printDocument(editor)
      },
    },
  ],
})

const styleGroup = (editor: Editor): ToolbarGroupSpec => ({
  id: 'style',
  controls: <StyleMenu />,
  menu: () => [
    ...featureItem(editor, 'paragraph', () => editor.chain().focus().setParagraph().run(), { label: 'Normal text' }),
    ...LEVELS.flatMap(level =>
      featureItem(editor, `heading${String(level)}`, () => editor.chain().focus().setHeading({ level }).run(), {
        label: `Heading ${String(level)}`,
      }),
    ),
  ],
})

const marksGroup = (editor: Editor): ToolbarGroupSpec => ({
  id: 'marks',
  controls: (
    <>
      <MarkButton name="bold" />
      <MarkButton name="italic" />
      <MarkButton name="highlight" />
    </>
  ),
  menu: () => ['bold', 'italic', 'highlight'].flatMap(name => featureItem(editor, name, toggle(editor, name))),
})

const insertGroup = (editor: Editor): ToolbarGroupSpec => ({
  id: 'insert',
  controls: (
    <>
      <LinkPopover />
      <CommandButton feature="image" run={e => e.commands.openDialog('image')} />
    </>
  ),
  menu: () => [
    ...featureItem(editor, 'link', () => editor.commands.openLinkEditor()),
    ...featureItem(editor, 'image', () => editor.commands.openDialog('image'), { label: 'Image…' }),
  ],
})

const listsGroup = (editor: Editor): ToolbarGroupSpec => ({
  id: 'lists',
  controls: (
    <>
      <ListButton name="taskList" />
      <ListButton name="bulletList" />
      <ListButton name="orderedList" />
      <CommandButton feature="outdent" run={e => e.chain().focus().outdent().run()} />
      <CommandButton feature="indent" run={e => e.chain().focus().indent().run()} />
    </>
  ),
  menu: () => [
    ...featureItem(editor, 'taskList', toggle(editor, 'taskList'), { label: 'Checklist' }),
    ...featureItem(editor, 'bulletList', toggle(editor, 'bulletList'), { label: 'Bulleted list' }),
    ...featureItem(editor, 'orderedList', toggle(editor, 'orderedList')),
    ...featureItem(editor, 'outdent', () => editor.commands.outdent()),
    ...featureItem(editor, 'indent', () => editor.commands.indent()),
  ],
})

const clearGroup = (editor: Editor): ToolbarGroupSpec => ({
  id: 'clear',
  controls: <CommandButton feature="clearFormatting" run={e => e.chain().focus().clearFormatting().run()} />,
  menu: () => featureItem(editor, 'clearFormatting', () => editor.chain().focus().clearFormatting().run()),
})

/** The toolbar's groups in Docs' order, each with the items that stand in for it in "More". */
const groupsOf = (editor: Editor, zoom: Zoom, onZoom: (zoom: Zoom) => void): ToolbarGroupSpec[] => [
  historyGroup(editor, zoom, onZoom),
  styleGroup(editor),
  marksGroup(editor),
  insertGroup(editor),
  listsGroup(editor),
  clearGroup(editor),
]

/**
 * Google Docs' toolbar with the controls Markdown can carry, in Docs' order: search the menus, undo,
 * redo, print, paint format, zoom; style; bold, italic, highlight; link, image; lists and indent;
 * clear formatting. The mode menu and the hide-menus button sit at the right.
 */
export const DocsToolbar = ({
  zoom,
  onZoom,
  menusHidden,
  onToggleMenus,
}: {
  readonly zoom: Zoom
  readonly onZoom: (zoom: Zoom) => void
  readonly menusHidden: boolean
  readonly onToggleMenus: () => void
}): ReactNode => {
  const editor = useCurrentEditor()
  if (!editor) return null
  return (
    <OverflowToolbar
      label="Formatting"
      className="folio-simple-toolbar folio-docs-toolbar"
      groups={groupsOf(editor, zoom, onZoom)}
      end={
        <>
          <ModeMenu />
          <Button
            tooltip={menusHidden ? 'Show the menus' : 'Hide the menus'}
            shortcut="Ctrl-Shift-f"
            onClick={onToggleMenus}
          >
            <Icon name={menusHidden ? 'chevron-down' : 'chevron-up'} />
          </Button>
        </>
      }
    />
  )
}
