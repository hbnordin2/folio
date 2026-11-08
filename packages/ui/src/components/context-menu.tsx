import {
  type ContextMenuProps,
  type Editor,
  type FieldValue,
  type MediaKind,
  resolveEditorMedia,
  type TableCell,
} from '@folio-editor/core'
import { formatShortcut, useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from '../primitives/menu.tsx'
import { copyToClipboard, pasteFromClipboard } from './clipboard.ts'

/** What an image node's `src` draws as: image, audio, video or embed. */
const mediaKindOf = (editor: Editor, src: FieldValue | undefined): MediaKind =>
  resolveEditorMedia(editor, typeof src === 'string' ? src : '').kind

/** An item for an installed feature, labelled and keyed from the editor's metadata. */
const FeatureItem = ({
  editor,
  feature,
  label,
  onSelect,
}: {
  readonly editor: Editor
  readonly feature: string
  readonly label?: string
  readonly onSelect: () => void
}): ReactNode => {
  const meta = editor.getMeta(feature)
  if (!meta) return null
  return <DropdownMenuItem label={label ?? meta.label} icon={meta.icon} shortcut={meta.shortcut} onSelect={onSelect} />
}

const TableItems = ({ editor, cell }: { readonly editor: Editor; readonly cell: TableCell }): ReactNode => (
  <>
    <DropdownMenuSeparator />
    <DropdownMenuItem label="Insert row above" icon="arrow-up" onSelect={() => editor.commands.addRowBefore(cell)} />
    <DropdownMenuItem label="Insert row below" icon="arrow-down" onSelect={() => editor.commands.addRowAfter(cell)} />
    <DropdownMenuItem
      label="Insert column left"
      icon="arrow-left"
      onSelect={() => editor.commands.addColumnBefore(cell)}
    />
    <DropdownMenuItem
      label="Insert column right"
      icon="arrow-right"
      onSelect={() => editor.commands.addColumnAfter(cell)}
    />
    <DropdownMenuItem
      label="Delete row"
      icon="trash"
      disabled={cell.row < 0}
      onSelect={() => editor.commands.deleteRow(cell)}
    />
    <DropdownMenuItem label="Delete column" icon="trash" onSelect={() => editor.commands.deleteColumn(cell)} />
    <DropdownMenuItem label="Delete table" icon="trash" onSelect={() => editor.commands.deleteTable(cell)} />
  </>
)

const LinkItems = ({ editor, href }: { readonly editor: Editor; readonly href: string }): ReactNode => (
  <>
    <DropdownMenuItem
      label="Open link"
      icon="external-link"
      onSelect={() => {
        window.open(href, '_blank', 'noopener,noreferrer')
      }}
    />
    <FeatureItem editor={editor} feature="link" label="Edit link" onSelect={() => editor.commands.openLinkEditor()} />
    <DropdownMenuItem label="Remove link" icon="unlink" onSelect={() => editor.commands.unsetLink()} />
  </>
)

// Keyed by tag name so the levels are named values rather than bare numbers.
const MENU_LEVELS = Object.values({ h1: 1, h2: 2, h3: 3 } as const)

/** Cut, copy, paste, paste without formatting and delete. */
const ClipboardItems = ({
  menu,
  notify,
}: {
  readonly menu: ContextMenuProps
  readonly notify: (message: string) => void
}): ReactNode => {
  const { editor, empty } = menu
  const blocked = (shortcut: string): void => {
    notify(`Your browser blocks the clipboard from this menu. Use ${formatShortcut(shortcut)}.`)
  }
  const cut = async (): Promise<void> => {
    try {
      await copyToClipboard(editor)
      editor.commands.deleteSelection()
    } catch {
      blocked('Mod-x')
    }
  }
  const copy = async (): Promise<void> => {
    try {
      await copyToClipboard(editor)
    } catch {
      blocked('Mod-c')
    }
  }
  const paste = async (plain: boolean): Promise<void> => {
    try {
      await pasteFromClipboard(editor, plain)
    } catch {
      blocked(plain ? 'Mod-Shift-v' : 'Mod-v')
    }
  }
  return (
    <>
      <DropdownMenuItem label="Cut" icon="scissors" shortcut="Mod-x" disabled={empty} onSelect={() => void cut()} />
      <DropdownMenuItem label="Copy" icon="copy" shortcut="Mod-c" disabled={empty} onSelect={() => void copy()} />
      <DropdownMenuItem label="Paste" icon="clipboard" shortcut="Mod-v" onSelect={() => void paste(false)} />
      <DropdownMenuItem
        label="Paste without formatting"
        icon="clipboard-type"
        shortcut="Mod-Shift-v"
        onSelect={() => void paste(true)}
      />
      <DropdownMenuItem
        label="Delete"
        icon="trash"
        disabled={empty}
        onSelect={() => editor.commands.deleteSelection()}
      />
    </>
  )
}

/** Bold to highlight, clear formatting, then Normal text and headings. */
const FormatItems = ({ editor }: { readonly editor: Editor }): ReactNode => (
  <>
    <DropdownMenuSub label="Format" icon="bold">
      {['bold', 'italic', 'strike', 'code', 'highlight'].map(name => (
        <FeatureItem key={name} editor={editor} feature={name} onSelect={() => editor.commands.toggleNode(name)} />
      ))}
    </DropdownMenuSub>
    <DropdownMenuSub label="Paragraph style" icon="pilcrow">
      <FeatureItem
        editor={editor}
        feature="paragraph"
        label="Normal text"
        onSelect={() => editor.commands.setParagraph()}
      />
      {MENU_LEVELS.map(level => (
        <FeatureItem
          key={level}
          editor={editor}
          feature={`heading${String(level)}`}
          onSelect={() => editor.commands.setHeading({ level })}
        />
      ))}
    </DropdownMenuSub>
    <FeatureItem editor={editor} feature="clearFormatting" onSelect={() => editor.commands.clearFormatting()} />
  </>
)

/** The menu's sections for what is under the pointer. */
const MenuItems = ({
  menu,
  notify,
}: {
  readonly menu: ContextMenuProps
  readonly notify: (message: string) => void
}): ReactNode => {
  const { editor, node, cell } = menu
  const href = node?.name === 'link' && typeof node.fields['href'] === 'string' ? node.fields['href'] : null
  return (
    <>
      <ClipboardItems menu={menu} notify={notify} />
      <DropdownMenuSeparator />
      {href === null ? (
        <FeatureItem
          editor={editor}
          feature="link"
          label="Insert link"
          onSelect={() => editor.commands.openLinkEditor()}
        />
      ) : (
        <LinkItems editor={editor} href={href} />
      )}
      {cell ? <TableItems editor={editor} cell={cell} /> : null}
      {node?.name === 'image' ? (
        <DropdownMenuItem
          label={`Remove ${mediaKindOf(editor, node.fields['src'])}`}
          icon="trash"
          onSelect={() => editor.commands.deleteRange(node)}
        />
      ) : null}
      <DropdownMenuSeparator />
      <FormatItems editor={editor} />
      {menu.inList ? (
        <DropdownMenuSub label="List" icon="list">
          {['bulletList', 'orderedList', 'taskList'].map(name => (
            <FeatureItem key={name} editor={editor} feature={name} onSelect={() => editor.commands.toggleNode(name)} />
          ))}
        </DropdownMenuSub>
      ) : null}
      <DropdownMenuSeparator />
      <DropdownMenuItem
        label="Show Markdown"
        icon="code"
        shortcut="Mod-Alt-/"
        onSelect={() => editor.commands.revealBlock()}
      />
      <DropdownMenuLabel>Shift+right-click for the browser's menu</DropdownMenuLabel>
    </>
  )
}

/**
 * Google Docs' right-click menu, drawn where the `ContextMenu` extension reports a right-click:
 * clipboard, link, format and paragraph style, with table, image and list actions when they apply.
 */
export const EditorContextMenu = (): ReactNode => {
  const editor = useCurrentEditor()
  const [menu, setMenu] = useState<ContextMenuProps | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(
    () =>
      editor?.on('contextMenu', props => {
        setNotice(null)
        setMenu(props)
      }),
    [editor],
  )
  return (
    <>
      {menu ? (
        <DropdownMenu
          open
          onOpenChange={open => {
            if (!open) setMenu(null)
          }}
        >
          <DropdownMenuTrigger asChild>
            <span className="folio-ui-context-anchor" style={{ left: menu.x, top: menu.y }} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent label="Context menu">
            <MenuItems menu={menu} notify={setNotice} />
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {notice === null ? null : (
        <div className="folio-theme folio-ui-toast" role="status">
          {notice}
        </div>
      )}
    </>
  )
}
