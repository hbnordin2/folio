import { formatPainterState } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'

/**
 * Docs' paint format: a click copies the selection's formatting for the next selection; a
 * double-click keeps it on until Escape or another click. Pressed while it is on.
 */
export const PaintFormatButton = (): ReactNode => {
  const editor = useCurrentEditor()
  const [active, setActive] = useState(() => (editor ? formatPainterState(editor).active : false))
  useEffect(
    () =>
      editor?.on('formatPainter', event => {
        setActive(event.active)
      }),
    [editor],
  )
  const meta = editor?.getMeta('formatPainter')
  if (!editor || !meta) return null
  return (
    <Button
      tooltip={meta.label}
      active={active}
      onClick={event => {
        // The first click of a double-click turns it on; the second makes it stay on.
        if (event.detail >= 2) editor.commands.startFormatPainter({ sticky: true })
        else if (active) editor.commands.stopFormatPainter()
        else editor.commands.startFormatPainter()
      }}
    >
      <Icon name={meta.icon} />
    </Button>
  )
}
