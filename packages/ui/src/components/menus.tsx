import type { HeadingLevel } from '@folio-editor/core'
import { type Feature, useCurrentEditor, useCurrentHeading, useHeadingLevel, useList } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'

const FeatureItem = ({ feature }: { readonly feature: Feature }): ReactNode =>
  feature.isAvailable ? (
    <DropdownMenuItem
      label={feature.label}
      icon={feature.icon}
      shortcut={feature.shortcut}
      active={feature.isActive}
      disabled={!feature.canRun && !feature.isActive}
      onSelect={feature.run}
    />
  ) : null

const HeadingItem = ({ level }: { readonly level: HeadingLevel | null }): ReactNode => (
  <FeatureItem feature={useHeadingLevel(level)} />
)

// Keyed by tag name so the levels are named values rather than bare numbers.
const DEFAULT_LEVELS: readonly HeadingLevel[] = Object.values({ h1: 1, h2: 2, h3: 3, h4: 4 } as const)

/** The text style menu: Text and Heading 1 to 4. Its trigger shows the style at the cursor. */
export const HeadingMenu = ({ levels = DEFAULT_LEVELS }: { readonly levels?: readonly HeadingLevel[] }): ReactNode => {
  const current = useCurrentHeading()
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="Text style">
        <DropdownMenuTrigger asChild>
          <Button aria-label="Text style" active={current !== null} className="folio-ui-button-menu">
            <Icon name={current === null ? 'heading' : `heading-${String(current)}`} />
            <Icon name="chevron-down" className="folio-ui-icon-small" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="Text style">
        <HeadingItem level={null} />
        {levels.map(level => (
          <HeadingItem key={level} level={level} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The list menu: bullet, numbered and task lists. Its trigger shows the list at the cursor. */
export const ListMenu = (): ReactNode => {
  const bullet = useList('bulletList')
  const ordered = useList('orderedList')
  const task = useList('taskList')
  const current = [bullet, ordered, task].find(f => f.isActive)
  if (!bullet.isAvailable && !ordered.isAvailable && !task.isAvailable) return null
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="List">
        <DropdownMenuTrigger asChild>
          <Button aria-label="List" active={current !== undefined} className="folio-ui-button-menu">
            <Icon name={current?.icon ?? 'list'} />
            <Icon name="chevron-down" className="folio-ui-icon-small" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="List">
        <FeatureItem feature={bullet} />
        <FeatureItem feature={ordered} />
        <FeatureItem feature={task} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The insert menu: table, divider, image and math, for whichever extensions are installed. */
export const InsertMenu = (): ReactNode => {
  const editor = useCurrentEditor()
  if (!editor) return null
  const items = [
    { feature: 'table', run: () => editor.chain().focus().insertTable().run() },
    { feature: 'horizontalRule', run: () => editor.chain().focus().setHorizontalRule().run() },
    { feature: 'image', run: () => editor.chain().focus().setImage({ src: 'https://' }).run() },
    { feature: 'mathematics', run: () => editor.chain().focus().insertMarkdown('$$\n\n$$').run() },
  ].flatMap(item => {
    const meta = editor.getMeta(item.feature)
    return meta ? [{ ...item, meta }] : []
  })
  if (items.length === 0) return null
  return (
    <DropdownMenu modal={false}>
      <Tooltip label="Insert">
        <DropdownMenuTrigger asChild>
          <Button aria-label="Insert" className="folio-ui-button-menu">
            <Icon name="plus" />
            <span className="folio-ui-button-text">Insert</span>
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="Insert">
        {items.map(item => (
          <DropdownMenuItem key={item.feature} label={item.meta.label} icon={item.meta.icon} onSelect={item.run} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
