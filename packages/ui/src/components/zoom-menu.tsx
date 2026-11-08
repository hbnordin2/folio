import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../primitives/menu.tsx'
import { Tooltip } from '../primitives/tooltip.tsx'

/** Docs' zoom levels, as its menu names them. */
const LEVELS: readonly string[] = ['50%', '75%', '90%', '100%', '125%', '150%', '200%']

/** A level's percentage: `150%` is 150. */
const percentOf = (label: string): number => Number(label.replace('%', ''))

/** A zoom choice: a percentage, or `fit`, the largest zoom at which the page fits its canvas. */
export type Zoom = number | 'fit'

/**
 * Docs' zoom menu: "100%", "Fit" and the other levels. It changes how the page is viewed, never the
 * document; the template applies the choice to the page.
 */
export const ZoomMenu = ({
  zoom,
  onZoom,
}: {
  readonly zoom: Zoom
  readonly onZoom: (zoom: Zoom) => void
}): ReactNode => (
  <DropdownMenu modal={false}>
    <Tooltip label="Zoom">
      <DropdownMenuTrigger asChild>
        <Button aria-label="Zoom" className="folio-ui-button-menu folio-ui-zoom-trigger">
          <span className="folio-ui-button-text">{zoom === 'fit' ? 'Fit' : `${String(zoom)}%`}</span>
          <Icon name="chevron-down" className="folio-ui-icon-small" />
        </Button>
      </DropdownMenuTrigger>
    </Tooltip>
    <DropdownMenuContent label="Zoom">
      <DropdownMenuItem
        label="Fit"
        active={zoom === 'fit'}
        onSelect={() => {
          onZoom('fit')
        }}
      />
      {LEVELS.map(label => (
        <DropdownMenuItem
          key={label}
          label={label}
          active={zoom === percentOf(label)}
          onSelect={() => {
            onZoom(percentOf(label))
          }}
        />
      ))}
    </DropdownMenuContent>
  </DropdownMenu>
)
