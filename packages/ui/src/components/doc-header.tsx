import { type ReactNode, type RefObject, useState } from 'react'
import { Icon } from '../icons.tsx'
import { EditorMenuBar } from './menu-bar.tsx'
import type { TopMenu } from './menu-tree.ts'

/** The document's name in the title row: a field when the host can rename it, otherwise text. */
const Title = ({
  title,
  onTitleChange,
  titleRef,
}: {
  readonly title: string
  readonly onTitleChange: ((title: string) => void) | undefined
  readonly titleRef: RefObject<HTMLInputElement | null>
}): ReactNode => {
  const [draft, setDraft] = useState(title)
  if (!onTitleChange) return <h1 className="folio-ui-doc-title">{title}</h1>
  const commit = (): void => {
    const next = draft.trim()
    if (next === '') setDraft(title)
    else if (next !== title) onTitleChange(next)
  }
  return (
    <input
      ref={titleRef}
      className="folio-ui-doc-title folio-ui-doc-title-field"
      aria-label="Rename"
      value={draft}
      onChange={event => {
        setDraft(event.target.value)
      }}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    />
  )
}

/**
 * Docs' header: the title, when there is one, over the menu bar, with the document's icon beside both. Hidden with the menus, as
 * Docs' Ctrl+Shift+F hides both.
 */
export const DocHeader = ({
  title,
  onTitleChange,
  titleRef,
  menus,
}: {
  readonly title: string | undefined
  readonly onTitleChange: ((title: string) => void) | undefined
  readonly titleRef: RefObject<HTMLInputElement | null>
  readonly menus: () => readonly TopMenu[]
}): ReactNode => (
  <header className="folio-ui-doc-header">
    {title === undefined ? null : <Icon name="file-text" className="folio-ui-doc-icon" />}
    <div className="folio-ui-doc-header-rows">
      {/* Keyed by the title, so a new title from the host resets the field's draft. */}
      {title === undefined ? null : (
        <Title key={title} title={title} onTitleChange={onTitleChange} titleRef={titleRef} />
      )}
      <EditorMenuBar menus={menus} />
    </div>
  </header>
)
