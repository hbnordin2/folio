import type { EditorMode } from '@folio-editor/core'
import { useCounts, useCurrentEditor, useEditorState } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'
import { MODE_LABELS } from './theme.ts'

const MODE_HINTS: Readonly<Record<EditorMode, string>> = {
  document: 'Document: edit like Google Docs',
  live: 'Live: show Markdown where you edit',
  source: 'Markdown: edit the Markdown itself',
}

/**
 * Folio's modes where Docs keeps its editing-mode menu: a pencil and the mode's name, opening
 * Document, Live and Markdown.
 */
export const ModeMenu = (): ReactNode => {
  const editor = useCurrentEditor()
  const mode = useEditorState({ editor, selector: ({ editor: e }): EditorMode => e.mode }) ?? 'document'
  if (!editor) return null
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="Editor mode">
        <DropdownMenuTrigger asChild>
          <Button aria-label="Editor mode" className="folio-ui-button-menu">
            <Icon name="pencil" />
            <span className="folio-ui-button-text">{MODE_LABELS[mode]}</span>
            <Icon name="chevron-down" className="folio-ui-icon-small" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="Editor mode">
        {(['document', 'live', 'source'] as const).map(value => (
          <DropdownMenuItem
            key={value}
            label={MODE_HINTS[value]}
            active={mode === value}
            onSelect={() => {
              editor.setMode(value)
            }}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Docs' word count while typing: a small count at the bottom left of the page. */
export const LiveWordCount = (): ReactNode => {
  const { words } = useCounts()
  return (
    <output className="folio-theme folio-ui-live-count" aria-live="polite">
      {words === 1 ? '1 word' : `${String(words)} words`}
    </output>
  )
}
