import { type BlockType, blockAt, blockTypeAt, type Editor, type EditorEvents, headingSlug } from '@folio-editor/core'
import { formatShortcut, useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuTrigger,
} from '../primitives/menu.tsx'
import { copyToClipboard } from './clipboard.ts'

const TURN_INTO: readonly { readonly type: BlockType; readonly label: string }[] = [
  { type: 'paragraph', label: 'Text' },
  { type: 'heading1', label: 'Heading 1' },
  { type: 'heading2', label: 'Heading 2' },
  { type: 'heading3', label: 'Heading 3' },
  { type: 'bulletList', label: 'Bulleted list' },
  { type: 'orderedList', label: 'Numbered list' },
  { type: 'taskList', label: 'To-do list' },
  { type: 'blockquote', label: 'Quote' },
  { type: 'codeBlock', label: 'Code' },
  { type: 'callout', label: 'Callout' },
]

interface BlockProps {
  readonly editor: Editor
  readonly pos: number
}

/** The types this block can become that are installed, with its current one checked. */
const TurnIntoItems = ({ editor, pos }: BlockProps): ReactNode => {
  const current = blockTypeAt(editor.state, pos)
  if (current === null) return null
  return (
    <>
      <DropdownMenuSub label="Turn into" icon="pilcrow">
        {TURN_INTO.filter(
          ({ type }) => editor.getMeta(type) !== undefined && editor.can().turnBlockInto(pos, type),
        ).map(({ type, label }) => (
          <DropdownMenuItem
            key={type}
            label={label}
            icon={editor.getMeta(type)?.icon}
            active={type === current}
            onSelect={() => editor.commands.turnBlockInto(pos, type)}
          />
        ))}
      </DropdownMenuSub>
      <DropdownMenuSeparator />
    </>
  )
}

/** What a heading's copied link reads, from its slug. */
export type HeadingLink = (slug: string) => string

const CopyHeadingLink = ({
  editor,
  pos,
  notify,
  headingLink,
}: BlockProps & { readonly notify: (message: string) => void; readonly headingLink: HeadingLink }): ReactNode => {
  const slug = headingSlug(editor.state, pos)
  if (slug === null) return null
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(headingLink(slug))
    } catch {
      notify('Your browser blocks the clipboard from this menu.')
    }
  }
  return <DropdownMenuItem label="Copy link to heading" icon="link" onSelect={() => void copy()} />
}

const BlockItems = ({
  editor,
  pos,
  notify,
  headingLink,
}: BlockProps & { readonly notify: (message: string) => void; readonly headingLink: HeadingLink }): ReactNode => {
  const copy = async (): Promise<void> => {
    const block = blockAt(editor.state, pos)
    if (!block) return
    editor.commands.setTextSelection({ from: block.from, to: block.to })
    try {
      await copyToClipboard(editor)
    } catch {
      notify(`Your browser blocks the clipboard from this menu. Use ${formatShortcut('Mod-c')}.`)
    }
  }
  return (
    <>
      <TurnIntoItems editor={editor} pos={pos} />
      <DropdownMenuItem
        label="Duplicate"
        icon="copy"
        shortcut={editor.getMeta('duplicateBlock')?.shortcut}
        onSelect={() => editor.commands.duplicateBlock(pos)}
      />
      <DropdownMenuItem
        label="Move up"
        icon="arrow-up"
        shortcut={editor.getMeta('moveBlockUp')?.shortcut}
        disabled={!editor.can().moveBlockUp(pos)}
        onSelect={() => editor.commands.moveBlockUp(pos)}
      />
      <DropdownMenuItem
        label="Move down"
        icon="arrow-down"
        shortcut={editor.getMeta('moveBlockDown')?.shortcut}
        disabled={!editor.can().moveBlockDown(pos)}
        onSelect={() => editor.commands.moveBlockDown(pos)}
      />
      <DropdownMenuItem label="Copy" icon="clipboard" onSelect={() => void copy()} />
      <CopyHeadingLink editor={editor} pos={pos} notify={notify} headingLink={headingLink} />
      <DropdownMenuSeparator />
      <DropdownMenuItem label="Delete" icon="trash" onSelect={() => editor.commands.deleteBlock(pos)} />
    </>
  )
}

/** The menu a block's handle opens, drawn where the core's `blockMenu` event says. */
export const BlockMenu = ({
  headingLink = slug => `#${slug}`,
}: {
  /** The host's own link to a heading, such as a full URL. `#slug` by default. */
  readonly headingLink?: HeadingLink
}): ReactNode => {
  const editor = useCurrentEditor()
  const [menu, setMenu] = useState<EditorEvents['blockMenu'] | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(
    () =>
      editor?.on('blockMenu', props => {
        if (!props.editor.getMeta('duplicateBlock')) return
        setNotice(null)
        setMenu(props)
        props.editor.commands.highlightBlock(props.pos)
      }),
    [editor],
  )
  if (!editor) return null
  return (
    <>
      {menu ? (
        <DropdownMenu
          open
          onOpenChange={open => {
            if (open) return
            setMenu(null)
            editor.commands.highlightBlock(null)
          }}
        >
          <DropdownMenuTrigger asChild>
            <span className="folio-ui-context-anchor" style={{ left: menu.x, top: menu.y }} aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            label="Block options"
            onCloseAutoFocus={event => {
              event.preventDefault()
              editor.focusNow()
            }}
          >
            <BlockItems editor={editor} pos={menu.pos} notify={setNotice} headingLink={headingLink} />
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
