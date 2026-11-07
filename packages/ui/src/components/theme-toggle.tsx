import type { EditorMode } from '@folio-editor/core'
import { useCurrentEditor, useEditorState } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'

type Theme = 'light' | 'dark'

const systemTheme = (): Theme => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')

/** Light and dark, written to `<html data-theme>`, which the stylesheets read. */
export const ThemeToggle = (): ReactNode => {
  const [theme, setTheme] = useState<Theme>(() => {
    const set = document.documentElement.dataset['theme']
    return set === 'dark' || set === 'light' ? set : systemTheme()
  })
  useEffect(() => {
    document.documentElement.dataset['theme'] = theme
  }, [theme])
  const next: Theme = theme === 'dark' ? 'light' : 'dark'
  return (
    <Button
      tooltip={`Switch to ${next} mode`}
      onClick={() => {
        setTheme(next)
      }}
    >
      <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
    </Button>
  )
}

/** Live preview or plain Markdown: the same document either way. */
export const ModeToggle = (): ReactNode => {
  const editor = useCurrentEditor()
  const mode = useEditorState({ editor, selector: ({ editor: e }): EditorMode => e.mode }) ?? 'live'
  return (
    <div className="folio-ui-segmented" role="group" aria-label="Editor mode">
      {(['live', 'source'] as const).map(value => (
        <button
          key={value}
          type="button"
          className="folio-ui-segment"
          aria-pressed={mode === value}
          onMouseDown={event => {
            event.preventDefault()
            editor?.setMode(value)
          }}
        >
          {value === 'live' ? 'Live' : 'Markdown'}
        </button>
      ))}
    </div>
  )
}
