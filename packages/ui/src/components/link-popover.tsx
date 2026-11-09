import { type Editor, linkAt } from '@folio-editor/core'
import { BubbleMenu, type LinkControls, useCurrentEditor, useLink } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { Input } from '../primitives/input.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'
import { type LinkPreview, type LinkPreviewFetcher, useLinkPreview } from './link-preview.ts'
import { openLink } from './open-link.ts'

interface LinkEditorProps {
  readonly link: LinkControls
  readonly draft: string
  readonly setDraft: (draft: string) => void
  readonly close: () => void
}

/** The popover's address field and its apply, open and remove buttons. */
export const LinkEditor = ({ link, draft, setDraft, close }: LinkEditorProps): ReactNode => {
  const editor = useCurrentEditor()
  const apply = (): void => {
    const href = draft.trim()
    if (href === '') link.unsetLink()
    else link.setLink(href)
    close()
  }
  return (
    <div className="folio-ui-link-popover">
      <Input
        type="url"
        placeholder="Paste a link…"
        aria-label="Link address"
        value={draft}
        onChange={event => {
          setDraft(event.target.value)
        }}
        onKeyDown={event => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          apply()
        }}
      />
      <Button tooltip="Apply" onClick={apply} disabled={draft.trim() === '' && !link.isActive}>
        <Icon name="corner-down-left" />
      </Button>
      <Button
        tooltip="Open in a new tab"
        disabled={!link.isActive}
        onClick={() => {
          openLink(editor, link.href)
        }}
      >
        <Icon name="external-link" />
      </Button>
      <Button
        tooltip="Remove link"
        disabled={!link.isActive}
        onClick={() => {
          link.unsetLink()
          close()
        }}
      >
        <Icon name="trash" />
      </Button>
    </div>
  )
}

/**
 * The link button and its popover: edit the URL of the link at the cursor, or link the selection.
 * Focus moves to the address field when it opens. Enter applies, Escape closes, and focus returns
 * to the editor either way.
 */
export const LinkPopover = (): ReactNode => {
  const editor = useCurrentEditor()
  const link = useLink()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  // Mod-K asks for the link dialog; this popover is it.
  useEffect(
    () =>
      editor?.on('linkEditor', ({ href }) => {
        setDraft(href)
        setOpen(true)
      }),
    [editor],
  )
  if (!link.isAvailable) return null
  return (
    <Popover
      open={open}
      onOpenChange={next => {
        setOpen(next)
        if (next) setDraft(link.href)
      }}
    >
      <Tooltip label={link.label} shortcut={link.shortcut}>
        <PopoverTrigger asChild>
          <Button aria-label={link.label} active={link.isActive}>
            <Icon name="link" />
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent label="Edit link">
        <LinkEditor
          link={link}
          draft={draft}
          setDraft={setDraft}
          close={() => {
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

const showCard = ({ editor, from, to }: { editor: Editor; from: number; to: number }): boolean =>
  editor.mode === 'document' &&
  editor.inlineEditor === null &&
  from === to &&
  editor.isFocused &&
  linkAt(editor.state, from) !== null

/** What the host knows about the link. */
const PreviewBox = ({ preview }: { readonly preview: LinkPreview }): ReactNode => (
  <div className="folio-ui-link-preview">
    {preview.image === undefined ? null : <img src={preview.image} alt="" referrerPolicy="no-referrer" />}
    <div>
      <div className="folio-ui-link-preview-title">{preview.title}</div>
      {preview.description === undefined ? null : (
        <div className="folio-ui-link-preview-description">{preview.description}</div>
      )}
    </div>
  </div>
)

/**
 * Document mode's link card: never showing a link's Markdown, it shows the address over the link
 * at the cursor, with edit, open and remove.
 */
export const LinkCard = ({
  linkPreview,
}: {
  /** Fetches what the card shows about an external link. Without it, the card shows the address. */
  readonly linkPreview?: LinkPreviewFetcher | undefined
}): ReactNode => {
  const editor = useCurrentEditor()
  const link = useLink()
  const preview = useLinkPreview(editor, linkPreview, link.isActive ? link.href : '')
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  if (!link.isAvailable) return null
  return (
    <BubbleMenu editor={editor} shouldShow={showCard} className="folio-ui-link-card" role="dialog" aria-label="Link">
      {editing ? (
        <LinkEditor
          link={link}
          draft={draft}
          setDraft={setDraft}
          close={() => {
            setEditing(false)
          }}
        />
      ) : (
        <>
          {preview ? <PreviewBox preview={preview} /> : null}
          <div className="folio-ui-link-popover">
            <a
              className="folio-ui-link-card-href"
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={event => {
                if (!link.href.startsWith('#')) return
                event.preventDefault()
                openLink(editor, link.href)
              }}
            >
              {link.href}
            </a>
            <Button
              tooltip="Edit link"
              onClick={() => {
                setDraft(link.href)
                setEditing(true)
              }}
            >
              <Icon name="link" />
            </Button>
            <Button tooltip="Remove link" onClick={link.unsetLink}>
              <Icon name="trash" />
            </Button>
          </div>
        </>
      )}
    </BubbleMenu>
  )
}
