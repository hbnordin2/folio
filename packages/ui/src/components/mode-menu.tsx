import type { EditorMode } from '@folio-editor/core'
import { useCounts, useCurrentEditor, useEditorState } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'
import { MODE_LABELS } from './theme.ts'

const MODE_DETAILS: Readonly<Record<EditorMode, { readonly icon: string; readonly description: string }>> = {
  document: { icon: 'file-text', description: 'Write and format, with no Markdown' },
  live: { icon: 'pencil', description: 'Markdown appears where you type' },
  source: { icon: 'code', description: 'Edit the plain text' },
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
            label={MODE_LABELS[value]}
            icon={MODE_DETAILS[value].icon}
            description={MODE_DETAILS[value].description}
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
