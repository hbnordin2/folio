import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuSeparator, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Spacer, Toolbar, ToolbarSeparator } from '../primitives/toolbar.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'
import { DropdownNodes } from './menu-render.tsx'
import type { MenuNode } from './menu-tree.ts'

/** A group of toolbar controls, and the menu items that stand in for them in "More". */
export interface ToolbarGroupSpec {
  readonly id: string
  readonly controls: ReactNode
  readonly menu: () => MenuNode[]
}

/** Room kept for the "More" button when some groups move into it. */
const MORE_WIDTH = 40

/**
 * How many of `groups`, from the start, fit in `room`, given each group's measured width and the
 * gap after each item. All of them fit only when they fit without the "More" button.
 */
const fitting = (
  groups: readonly ToolbarGroupSpec[],
  widths: ReadonlyMap<string, number>,
  { room, gap }: { readonly room: number; readonly gap: number },
): number => {
  const total = groups.reduce((sum, g) => sum + (widths.get(g.id) ?? 0) + gap, 0)
  if (total <= room) return groups.length
  let used = MORE_WIDTH + gap
  let count = 0
  for (const group of groups) {
    used += (widths.get(group.id) ?? 0) + gap
    if (used > room) break
    count++
  }
  return count
}

/** A CSS pixel length, such as `8px`, as a number; `normal` and other words are 0. */
const px = (length: string): number => {
  const value = Number(length.trim().replace(/px$/, ''))
  return Number.isNaN(value) ? 0 : value
}

/** The width inside the toolbar's padding left for groups once `end` and the spacer have theirs. */
const roomIn = (toolbar: HTMLElement, endWidth: number): { room: number; gap: number } => {
  const style = getComputedStyle(toolbar)
  const gap = px(style.columnGap)
  const padding = px(style.paddingLeft) + px(style.paddingRight)
  // The spacer and the end group each follow a gap.
  return { room: toolbar.clientWidth - padding - endWidth - 2 * gap, gap }
}

const MoreMenu = ({ hidden }: { readonly hidden: readonly ToolbarGroupSpec[] }): ReactNode => {
  const [open, setOpen] = useState(false)
  const close = (): void => {
    setOpen(false)
  }
  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Tooltip label="More">
        <DropdownMenuTrigger asChild>
          <Button aria-label="More">
            <Icon name="ellipsis-vertical" />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent label="More">
        {hidden.map((group, i) => (
          <div key={group.id}>
            {i > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownNodes items={group.menu()} close={close} />
          </div>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/**
 * A toolbar that folds as Docs' does: the groups that do not fit, from the end, move into a "More"
 * menu as items. `end` stays at the right. Widths are measured, never timed.
 */
export const OverflowToolbar = ({
  label,
  className,
  groups,
  end,
}: {
  readonly label: string
  readonly className?: string
  readonly groups: readonly ToolbarGroupSpec[]
  readonly end: ReactNode
}): ReactNode => {
  const ref = useRef<HTMLDivElement>(null)
  const widths = useRef(new Map<string, number>())
  const [shown, setShown] = useState(groups.length)
  useLayoutEffect(() => {
    const host = ref.current
    if (!host) return
    const fit = (): void => {
      // Shown groups are measured as they are; hidden ones keep the width they had when shown.
      for (const el of host.querySelectorAll<HTMLElement>('[data-group]')) {
        const id = el.dataset['group']
        if (id !== undefined) widths.current.set(id, el.getBoundingClientRect().width)
      }
      const toolbar = host.querySelector<HTMLElement>('[role="toolbar"]')
      if (!toolbar) return
      const endWidth = host.querySelector('[data-toolbar-end]')?.getBoundingClientRect().width ?? 0
      setShown(fitting(groups, widths.current, roomIn(toolbar, endWidth)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(host)
    return () => {
      observer.disconnect()
    }
  }, [groups])
  return (
    <div ref={ref} className="folio-ui-toolbar-host">
      <Toolbar aria-label={label} className={className}>
        {groups.slice(0, shown).map((group, i) => (
          <div key={group.id} className="folio-ui-toolbar-group" data-group={group.id}>
            {i > 0 ? <ToolbarSeparator /> : null}
            {group.controls}
          </div>
        ))}
        {shown < groups.length ? <MoreMenu hidden={groups.slice(shown)} /> : null}
        <Spacer />
        <div className="folio-ui-toolbar-group" data-toolbar-end="">
          {end}
        </div>
      </Toolbar>
    </div>
  )
}
