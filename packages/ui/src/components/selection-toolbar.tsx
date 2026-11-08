import { type Editor, isInside } from '@folio-editor/core'
import { BubbleMenu, useCurrentEditor, useLink } from '@folio-editor/react'
import { type FocusEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { Toolbar, ToolbarSeparator } from '../primitives/toolbar.tsx'
import { MarkButton } from './feature-buttons.tsx'
import { LinkEditor } from './link-popover.tsx'

/** Blocks whose text is literal, where a mark means nothing. */
const LITERAL_BLOCK = /^(?:FencedCode|CodeBlock|BlockMath|HTMLBlock|CommentBlock)$/

const showToolbar = ({ editor, from, to }: { editor: Editor; from: number; to: number }): boolean =>
  from !== to &&
  editor.mode !== 'source' &&
  editor.isEditable &&
  editor.isFocused &&
  !isInside(editor.state, LITERAL_BLOCK)

/** Docs' and Notion's toolbar at selected text: the marks Markdown has, and a link. */
export const SelectionToolbar = (): ReactNode => {
  const editor = useCurrentEditor()
  const link = useLink()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const field = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editing) field.current?.querySelector('input')?.focus()
  }, [editing])
  const closeField = (): void => {
    setEditing(false)
    editor?.focusNow()
  }
  const onFieldBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) setEditing(false)
  }
  const onFieldKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') closeField()
  }
  return (
    <BubbleMenu editor={editor} shouldShow={showToolbar} className="folio-theme folio-ui-selection-toolbar">
      {editing ? (
        <div ref={field} onBlur={onFieldBlur} onKeyDown={onFieldKey} role="presentation">
          <LinkEditor link={link} draft={draft} setDraft={setDraft} close={closeField} />
        </div>
      ) : (
        <Toolbar variant="floating" aria-label="Text formatting">
          <MarkButton name="bold" />
          <MarkButton name="italic" />
          <MarkButton name="strike" />
          <MarkButton name="code" />
          <MarkButton name="highlight" />
          {link.isAvailable ? (
            <>
              <ToolbarSeparator />
              <Button
                tooltip={link.label}
                shortcut={link.shortcut}
                active={link.isActive}
                onClick={() => {
                  setDraft(link.href)
                  setEditing(true)
                }}
              >
                <Icon name="link" />
              </Button>
            </>
          ) : null}
        </Toolbar>
      )}
    </BubbleMenu>
  )
}
