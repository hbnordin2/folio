import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, type EditorOptions, SlashCommand, StarterKit } from '@folio-editor/core'
import { EditorContent, EditorProvider } from '@folio-editor/react'
import { SlashMenu, SlashMenuStore } from '@folio-editor/ui'
import { describe, expect, it, onTestFinished } from 'vitest'
import { type Locator, page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

/** An editor with the slash menu, focused and with its menu open. */
const openMenu = async (options: EditorOptions): Promise<Editor> => {
  const store = new SlashMenuStore()
  const editor = new Editor({
    extensions: [StarterKit, SlashCommand.configure({ render: store.renderer })],
    ...options,
  })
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
  return editor
}

const option = (title: string): Locator => page.getByRole('option', { name: title })

describe('slash menu', () => {
  it('items show the Markdown that makes them', async () => {
    await openMenu({ mode: 'document' })
    await expect.element(option('Heading 1')).toHaveTextContent('Heading 1#')
    await expect.element(option('Bullet list')).toHaveTextContent('Bullet list-')
    await expect.element(option('Task list')).toHaveTextContent('Task list- [ ]')
    await expect.element(option('Quote')).toHaveTextContent('Quote>')
    await expect.element(option('Code block')).toHaveTextContent('Code block')
  })

  it('no hints where typed characters stay literal', async () => {
    const editor = await openMenu({ mode: 'document', documentMode: { markdownShortcuts: 'none' } })
    await expect.element(option('Heading 1')).toHaveTextContent('Heading 1')
    await userEvent.keyboard('{Backspace}')
    await expect.element(page.getByRole('listbox', { name: 'Insert block' })).not.toBeInTheDocument()
    editor.setMode('live')
    await userEvent.keyboard('/')
    await expect.element(option('Heading 1')).toHaveTextContent('Heading 1#')
  })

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
    await expect.element(page.getByRole('option').first()).toHaveAccessibleName('Heading 2')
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
    await expect.element(page.getByRole('option', { selected: true })).toHaveAccessibleName('Heading 1')
    await userEvent.keyboard('{Escape}')
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument()
    expect(editor.getMarkdown()).toBe('/')
  })
})
