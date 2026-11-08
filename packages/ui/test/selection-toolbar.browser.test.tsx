import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, type EditorOptions, StarterKit } from '@folio-editor/core'
import { EditorProvider } from '@folio-editor/react'
import { SelectionToolbar } from '@folio-editor/ui'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const mount = async (content: string, options: EditorOptions = {}): Promise<Editor> => {
  const element = document.createElement('div')
  element.style.marginTop = '12rem'
  document.body.append(element)
  const editor = new Editor({ element, content, extensions: [StarterKit], mode: 'document', ...options })
  onTestFinished(() => {
    editor.destroy()
    element.remove()
  })
  await render(
    <EditorProvider editor={editor}>
      <SelectionToolbar />
    </EditorProvider>,
  )
  editor.view.focus()
  return editor
}

const toolbar = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.folio-ui-selection-toolbar')
  if (!found) throw new Error('no toolbar')
  return found
}

const isOpen = (): boolean => toolbar().dataset['state'] === 'open'

const shows = async (): Promise<void> => {
  await vi.waitFor(() => {
    expect(isOpen()).toBe(true)
  })
}

const hides = async (): Promise<void> => {
  await vi.waitFor(() => {
    expect(isOpen()).toBe(false)
  })
}

/** Let CodeMirror finish a measure cycle, so a toolbar that was going to show has shown. */
const measured = async (editor: Editor): Promise<void> => {
  await new Promise<void>(resolve => {
    editor.view.requestMeasure({ read: () => null, write: resolve })
  })
}

const SELECT_WORLD = { from: 6, to: 11 }

describe('the selection toolbar', () => {
  it('selecting a word shows the toolbar above it', async () => {
    const editor = await mount('hello world')
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    await expect.element(page.getByRole('toolbar', { name: 'Text formatting' })).toBeVisible()
    for (const name of ['Bold', 'Italic', 'Strikethrough', 'Code', 'Highlight', 'Link']) {
      await expect.element(page.getByRole('button', { name })).toBeVisible()
    }
    const word = editor.view.coordsAtPos(SELECT_WORLD.from, 1)
    expect(toolbar().getBoundingClientRect().bottom).toBeLessThanOrEqual(word?.top ?? 0)
  })

  it('a collapsed selection hides the toolbar', async () => {
    const editor = await mount('hello world')
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    editor.commands.setTextSelection(2)
    await hides()
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    await userEvent.keyboard('x')
    await hides()
    expect(editor.state.selection.main.empty).toBe(true)
  })

  it('no toolbar in source mode, read-only or code', async () => {
    const editor = await mount('hello world\n\n```\ncode\n```')
    const stays = async (range: { from: number; to: number }): Promise<void> => {
      editor.commands.setTextSelection(range)
      await measured(editor)
      expect(isOpen()).toBe(false)
    }
    editor.setMode('source')
    await stays(SELECT_WORLD)
    editor.setMode('document')
    editor.setEditable(false)
    await stays(SELECT_WORLD)
    editor.setEditable(true)
    const code = editor.getMarkdown().indexOf('code')
    await stays({ from: code, to: code + 'code'.length })
  })

  it('only installed marks are offered', async () => {
    const editor = await mount('hello world', { extensions: [StarterKit.configure({ highlight: false })] })
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    await expect.element(page.getByRole('button', { name: 'Bold' })).toBeVisible()
    await expect.element(page.getByRole('button', { name: 'Highlight' })).not.toBeInTheDocument()
  })

  it('Bold formats the selection and keeps it', async () => {
    const editor = await mount('hello world')
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    await page.getByRole('button', { name: 'Bold' }).click()
    expect(editor.getMarkdown()).toBe('hello **world**')
    const { from, to } = editor.state.selection.main
    expect(editor.state.sliceDoc(from, to)).toContain('world')
    await expect.element(page.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true')
    expect(editor.view.hasFocus).toBe(true)
    expect(isOpen()).toBe(true)
  })

  it('Link swaps in an address field', async () => {
    const editor = await mount('hello world')
    editor.commands.setTextSelection(SELECT_WORLD)
    await shows()
    await page.getByRole('button', { name: 'Link' }).click()
    const field = page.getByRole('textbox', { name: 'Link address' })
    await expect.element(field).toHaveFocus()
    await expect.element(page.getByRole('button', { name: 'Bold' })).not.toBeInTheDocument()
    await userEvent.keyboard('https://a.dev{Enter}')
    expect(editor.getMarkdown()).toBe('hello [world](https://a.dev)')
  })

  it('Link works on a selection in a table cell', async () => {
    const editor = await mount('| a |\n| - |\n| word |')
    editor.view.contentDOM.querySelector<HTMLElement>(':scope [data-row="0"]')?.focus()
    const nested = editor.inlineEditor
    if (!nested) throw new Error('no cell in use')
    nested.dispatch({ selection: { anchor: 0, head: 4 } })
    await shows()
    await page.getByRole('button', { name: 'Link' }).click()
    await expect.element(page.getByRole('textbox', { name: 'Link address' })).toHaveFocus()
    await userEvent.keyboard('https://a.dev{Enter}')
    expect(editor.getMarkdown()).toContain('[word](https://a.dev)')
  })
})
