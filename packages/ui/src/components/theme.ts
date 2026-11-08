import type { EditorMode } from '@folio-editor/core'
import { useSyncExternalStore } from 'react'

/** Light or dark as set on `<html data-theme>`, or `system` when it follows the operating system. */
export type ThemeSetting = 'light' | 'dark' | 'system'

export const systemTheme = (): 'light' | 'dark' =>
  matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'

const readTheme = (): ThemeSetting => {
  const set = document.documentElement.dataset['theme']
  return set === 'dark' || set === 'light' ? set : 'system'
}

const subscribeTheme = (onChange: () => void): (() => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => {
    observer.disconnect()
  }
}

/** Write the theme to `<html data-theme>`, which the stylesheets read; `system` removes it. */
export const setTheme = (theme: ThemeSetting): void => {
  if (theme === 'system') delete document.documentElement.dataset['theme']
  else document.documentElement.dataset['theme'] = theme
}

/** The theme setting, shared by every control that shows or changes it. */
export const useTheme = (): ThemeSetting => useSyncExternalStore(subscribeTheme, readTheme)

/** Each mode's name, as the mode menus show it. */
export const MODE_LABELS: Readonly<Record<EditorMode, string>> = {
  document: 'Document',
  live: 'Live',
  source: 'Markdown',
}
