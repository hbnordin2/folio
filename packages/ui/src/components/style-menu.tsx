import type { HeadingLevel } from '@folio-editor/core'
import { useCurrentEditor, useCurrentHeading } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'

// Keyed by tag name so the levels are named values rather than bare numbers.
const LEVELS: readonly HeadingLevel[] = Object.values({ h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const)

const styleName = (level: HeadingLevel | null): string => (level === null ? 'Normal text' : `Heading ${String(level)}`)

/**
 * Google Docs' paragraph style dropdown: its trigger names the style at the cursor ("Normal text",
 * "Heading 2"), and each choice is drawn in its own style.
 */
export const StyleMenu = (): ReactNode => {
  const editor = useCurrentEditor()
  const current = useCurrentHeading()
  if (!editor) return null
  const levels = LEVELS.filter(level => editor.getMeta(`heading${String(level)}`) !== undefined)
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="Styles">
        <DropdownMenuTrigger asChild>
          <Button aria-label="Styles" className="folio-ui-button-menu folio-ui-style-trigger">
            <span className="folio-ui-button-text">{styleName(current)}</span>
            <Icon name="chevron-down" className="folio-ui-icon-small" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="Styles">
        <div className="folio-ui-style-item folio-ui-style-text">
          <DropdownMenuItem
            label="Normal text"
            shortcut={editor.getMeta('paragraph')?.shortcut}
            active={current === null}
            onSelect={() => editor.chain().focus().setParagraph().run()}
          />
        </div>
        {levels.map(level => (
          <div key={level} className={`folio-ui-style-item folio-ui-style-h${String(level)}`}>
            <DropdownMenuItem
              label={styleName(level)}
              shortcut={editor.getMeta(`heading${String(level)}`)?.shortcut}
              active={current === level}
              onSelect={() => editor.chain().focus().setHeading({ level }).run()}
            />
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
