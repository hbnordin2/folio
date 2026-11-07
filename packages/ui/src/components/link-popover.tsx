import { type LinkControls, useLink } from '@folio-editor/react'
import { type ReactNode, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { Input } from '../primitives/input.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'

interface LinkEditorProps {
  readonly link: LinkControls
  readonly draft: string
  readonly setDraft: (draft: string) => void
  readonly close: () => void
}

/** The popover's address field and its apply, open and remove buttons. */
const LinkEditor = ({ link, draft, setDraft, close }: LinkEditorProps): ReactNode => {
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
          window.open(link.href, '_blank', 'noopener,noreferrer')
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
  const link = useLink()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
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
