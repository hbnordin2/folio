import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, StarterKit } from '@folio-editor/core'
import { SimpleEditor } from '@folio-editor/ui'
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'
import { docsMenus } from '../src/components/docs-menus.tsx'

const renderEditor = async (content: string) => {
  let markdown = content
  const screen = await render(
    <SimpleEditor
      content={content}
      title="Notes"
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return { screen, markdown: () => markdown }
}

/** Select `from`–`to` in the template's editor, as a drag would. */
const select = (from: number, to: number): void => {
  const content = document.querySelector<HTMLElement>('.cm-content')
  content?.focus()
  const view = (content as unknown as { cmTile?: { view?: { dispatch: (spec: object) => void } } } | null)?.cmTile?.view
  view?.dispatch({ selection: { anchor: from, head: to } })
}

/** Open a menu bar path, such as `['Format', 'Text', 'Strikethrough']`, choosing its last item. */
const choose = async (path: readonly string[]): Promise<void> => {
  for (const name of path) await page.getByRole('menuitem', { name: new RegExp(`^${name}`) }).click()
}

describe("Docs' menu bar", () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('menu items run their features', async () => {
    const { markdown } = await renderEditor('one two')
    select(4, 7)
    await choose(['Format', 'Text', 'Strikethrough'])
    await expect.poll(markdown).toBe('one ~~two~~')
    const saved: Blob[] = []
    const create = vi.spyOn(URL, 'createObjectURL').mockImplementation(blob => {
      if (blob instanceof Blob) saved.push(blob)
      return 'blob:saved'
    })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => null)
    onTestFinished(() => {
      create.mockRestore()
      click.mockRestore()
    })
    await choose(['File', 'Download', 'Web page'])
    expect(saved).toHaveLength(1)
    const html = await saved[0]?.text()
    expect(html).toContain('<body class="folio-theme">')
    expect(html).toContain('two</span>')
    expect(html).not.toContain('~~')
  })

  it('a missing extension hides its item', () => {
    const editor = new Editor({ content: '', extensions: [StarterKit.configure({ table: false })] })
    onTestFinished(() => {
      editor.destroy()
    })
    const chrome = { outline: null, theme: 'light' as const, rename: null, fileName: 'x', notify: () => null }
    const insert = docsMenus(editor, chrome).find(m => m.label === 'Insert')
    const labels = insert?.items.map(i => (i.kind === 'separator' ? '—' : i.label)) ?? []
    expect(labels).toContain('Image…')
    expect(labels).not.toContain('Table')
  })

  it('preferences switch smart quotes off', async () => {
    const { markdown } = await renderEditor('')
    await choose(['Tools', 'Preferences'])
    await page.getByRole('checkbox', { name: 'Use smart quotes and dashes' }).click()
    await page.getByRole('button', { name: 'OK' }).click()
    select(0, 0)
    await userEvent.keyboard('"hi"')
    await expect.poll(markdown).toBe('"hi"')
  })

  it('the menu search runs an item, and Ctrl+Shift+F hides the menus', async () => {
    const { markdown } = await renderEditor('one two')
    select(4, 7)
    await userEvent.keyboard('{Alt>}/{/Alt}')
    await page.getByRole('textbox', { name: 'Search the menus' }).fill('strike')
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe('one ~~two~~')
    await expect.element(page.getByRole('menubar', { name: 'Menu bar' })).toBeVisible()
    select(0, 0)
    await userEvent.keyboard('{Control>}{Shift>}f{/Shift}{/Control}')
    await expect.element(page.getByRole('menubar', { name: 'Menu bar' })).not.toBeInTheDocument()
  })

  it('the word count can show while typing', async () => {
    await renderEditor('one two')
    await choose(['Tools', 'Word count'])
    await page.getByRole('checkbox', { name: 'Display word count while typing' }).click()
    await userEvent.keyboard('{Escape}')
    await expect.element(page.getByRole('status').or(page.getByText('2 words'))).toBeVisible()
    select(7, 7)
    await userEvent.keyboard(' three')
    await expect.element(page.getByText('3 words')).toBeVisible()
  })
})
