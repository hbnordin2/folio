import type { Editor } from '@folio-editor/core'
import { type RefObject, useEffect } from 'react'

/**
 * Docs' keys for its chrome, anywhere in `root`: Alt+/ (Option+/ on a Mac) searches the menus, and
 * Ctrl+Shift+F hides or shows them on every platform. Matched by physical key, since Option+/
 * types a character on a Mac.
 */
export const useChromeKeys = (
  root: RefObject<HTMLElement | null>,
  editor: Editor | null,
  onToggleMenus: () => void,
): void => {
  useEffect(() => {
    const host = root.current
    if (!host || !editor) return
    const onKey = (event: KeyboardEvent): void => {
      if (event.altKey && !event.ctrlKey && !event.metaKey && event.code === 'Slash') {
        event.preventDefault()
        editor.commands.openDialog('menuSearch')
      } else if (event.ctrlKey && event.shiftKey && !event.metaKey && !event.altKey && event.code === 'KeyF') {
        event.preventDefault()
        onToggleMenus()
      }
    }
    host.addEventListener('keydown', onKey)
    return () => {
      host.removeEventListener('keydown', onKey)
    }
  }, [root, editor, onToggleMenus])
}
