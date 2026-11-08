import { Editor, StarterKit } from '@folio-editor/core'
import { EditorProvider, formatShortcut, useLink, useMark, useUndoRedo } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { describe, expect, it, onTestFinished } from 'vitest'
import { render } from 'vitest-browser-react'

const makeEditor = (content: string): Editor => {
  const element = document.createElement('div')
  document.body.append(element)
  const editor = new Editor({ element, content, extensions: [StarterKit] })
  onTestFinished(() => {
    editor.destroy()
    element.remove()
  })
  return editor
}

function BoldProbe({ onRender }: { onRender?: () => void }): ReactNode {
  const bold = useMark('bold')
  onRender?.()
  return (
    <output data-testid="bold">
      {String(bold.isActive)}|{bold.label}|{bold.shortcut ?? ''}
    </output>
  )
}

function LinkProbe({ next }: { next: string }): ReactNode {
  const link = useLink()
  return (
    <button
      type="button"
      data-testid="link"
      onClick={() => {
        link.setLink(next)
      }}
    >
      {link.href}
    </button>
  )
}

function UndoProbe(): ReactNode {
  const { undo, redo } = useUndoRedo()
  return <output data-testid="undo">{`${String(undo.canRun)}|${String(redo.canRun)}`}</output>
}

describe('feature hooks', () => {
  it('useMark follows the cursor in and out of bold text', async () => {
    const editor = makeEditor('plain **bold** plain')
    const screen = await render(
      <EditorProvider editor={editor}>
        <BoldProbe />
      </EditorProvider>,
    )
    await expect.element(screen.getByTestId('bold')).toHaveTextContent('false|Bold|Mod-b')
    editor.view.dispatch({ selection: { anchor: 9 } })
    await expect.element(screen.getByTestId('bold')).toHaveTextContent('true|Bold|Mod-b')
    editor.view.dispatch({ selection: { anchor: 1 } })
    await expect.element(screen.getByTestId('bold')).toHaveTextContent('false|Bold|Mod-b')
  })

  it('typing plain text does not re-render a mark hook', async () => {
    const editor = makeEditor('plain text')
    let renders = 0
    const screen = await render(
      <EditorProvider editor={editor}>
        <BoldProbe onRender={() => (renders += 1)} />
      </EditorProvider>,
    )
    await expect.element(screen.getByTestId('bold')).toHaveTextContent('false|Bold|Mod-b')
    const before = renders
    for (const ch of 'more') editor.commands.insertMarkdown(ch)
    expect(editor.getMarkdown()).toBe('moreplain text')
    expect(renders).toBe(before)
  })

  it('useLink reads and rewrites the link at the cursor', async () => {
    const editor = makeEditor('see [docs](https://a.dev) now')
    editor.view.dispatch({ selection: { anchor: 7 } })
    const screen = await render(
      <EditorProvider editor={editor}>
        <LinkProbe next="https://b.dev" />
      </EditorProvider>,
    )
    await expect.element(screen.getByTestId('link')).toHaveTextContent('https://a.dev')
    await screen.getByTestId('link').click()
    expect(editor.getMarkdown()).toBe('see [docs](https://b.dev) now')
  })

  it('useUndoRedo is available only when there is a step to take', async () => {
    const editor = makeEditor('a')
    const screen = await render(
      <EditorProvider editor={editor}>
        <UndoProbe />
      </EditorProvider>,
    )
    await expect.element(screen.getByTestId('undo')).toHaveTextContent('false|false')
    editor.commands.insertMarkdown('b')
    await expect.element(screen.getByTestId('undo')).toHaveTextContent('true|false')
    editor.commands.undo()
    await expect.element(screen.getByTestId('undo')).toHaveTextContent('false|true')
  })
})

describe('formatShortcut', () => {
  it('draws arrow keys as arrows', () => {
    expect(formatShortcut('Alt-Shift-ArrowUp', true)).toBe('⌥⇧↑')
    expect(formatShortcut('Alt-Shift-ArrowDown', false)).toBe('Alt+Shift+↓')
  })

  it.each([
    ['Mod-b', true, '⌘B'],
    ['Mod-Shift-x', true, '⌘⇧X'],
    ['Mod-Alt-2', false, 'Ctrl+Alt+2'],
  ])('%s on %s is %s', (shortcut, apple, shown) => {
    expect(formatShortcut(shortcut, apple)).toBe(shown)
  })
})
