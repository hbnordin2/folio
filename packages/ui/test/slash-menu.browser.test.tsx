import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, SlashCommand, StarterKit } from '@folio-editor/core'
import { EditorContent, EditorProvider } from '@folio-editor/react'
import { SlashMenu, SlashMenuStore } from '@folio-editor/ui'
import { describe, expect, it, onTestFinished } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

describe('slash menu', () => {
  it('the slash menu filters and inserts the chosen block', async () => {
    const store = new SlashMenuStore()
    const editor = new Editor({ extensions: [StarterKit, SlashCommand.configure({ render: store.renderer })] })
    onTestFinished(() => {
      editor.destroy()
    })
    await render(
      <EditorProvider editor={editor}>
        <EditorContent editor={editor} />
        <SlashMenu store={store} />
      </EditorProvider>,
    )
    editor.focusNow(0)
    await userEvent.keyboard('/')
    const menu = page.getByRole('listbox', { name: 'Insert block' })
    await expect.element(menu).toBeVisible()
    await userEvent.keyboard('h2')
    await expect.element(page.getByRole('option').first()).toHaveTextContent('Heading 2')
    await userEvent.keyboard('{Enter}')
    await expect.element(menu).not.toBeInTheDocument()
    expect(editor.getMarkdown()).toBe('## ')
  })

  it('arrow keys move the choice, and Escape closes the menu without inserting', async () => {
    const store = new SlashMenuStore()
    const editor = new Editor({ extensions: [StarterKit, SlashCommand.configure({ render: store.renderer })] })
    onTestFinished(() => {
      editor.destroy()
    })
    await render(
      <EditorProvider editor={editor}>
        <EditorContent editor={editor} />
        <SlashMenu store={store} />
      </EditorProvider>,
    )
    editor.focusNow(0)
    await userEvent.keyboard('/')
    await expect.element(page.getByRole('option', { selected: true })).toHaveTextContent('Text')
    await userEvent.keyboard('{ArrowDown}')
    await expect.element(page.getByRole('option', { selected: true })).toHaveTextContent('Heading 1')
    await userEvent.keyboard('{Escape}')
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument()
    expect(editor.getMarkdown()).toBe('/')
  })
})
