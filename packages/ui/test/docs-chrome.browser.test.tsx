import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const renderEditor = async (content: string) => {
  let markdown = content
  const screen = await render(
    <SimpleEditor
      content={content}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return { screen, markdown: () => markdown }
}

/** Put the editor's cursor at `pos`. */
const cursorAt = (pos: number): void => {
  const content = document.querySelector<HTMLElement>('.cm-content')
  content?.focus()
  const view = (content as unknown as { cmTile?: { view?: { dispatch: (spec: object) => void } } } | null)?.cmTile?.view
  view?.dispatch({ selection: { anchor: pos } })
}

describe("the template's Docs chrome", () => {
  it('the style dropdown names the style at the cursor and changes it', async () => {
    const { screen, markdown } = await renderEditor('## Title\n\nText')
    cursorAt(4)
    const trigger = screen.getByRole('button', { name: 'Styles' })
    await expect.element(trigger).toHaveTextContent('Heading 2')
    await trigger.click()
    await page.getByRole('menuitem', { name: /^Normal text/ }).click()
    await expect.poll(markdown).toBe('Title\n\nText')
  })

  it('the insert menu inserts a table by size', async () => {
    await page.viewport(1280, 800)
    const { screen, markdown } = await renderEditor('')
    await screen.getByRole('menuitem', { name: 'Insert' }).click()
    await page.getByRole('menuitem', { name: /^Table/ }).click()
    await page.getByRole('button', { name: '3 × 4 table' }).click()
    await expect.poll(() => markdown().split('\n').length).toBe(5)
    expect(markdown().split('\n', 1)[0]?.split('|').length).toBe(5)
  })

  it('the outline lists the headings and jumps to one', async () => {
    const { screen } = await renderEditor('# One\n\ntext\n\n## Two\n\nmore')
    const outline = screen.getByRole('navigation', { name: 'Document outline' })
    await expect.element(outline.getByRole('button', { name: 'Two' })).toBeVisible()
    await outline.getByRole('button', { name: 'Two' }).click()
    await expect.element(outline.getByRole('button', { name: 'Two' })).toHaveAttribute('aria-current', 'location')
  })

  it('Mod-Shift-C and Mod-/ open the word count and shortcut dialogs', async () => {
    await renderEditor('one two three')
    cursorAt(0)
    await userEvent.keyboard('{Meta>}{Shift>}c{/Shift}{/Meta}')
    const count = page.getByRole('dialog', { name: 'Word count' })
    await expect
      .poll(() => document.querySelector('[aria-label="Word count"]')?.textContent ?? '')
      .toMatch(/Words\s*3(?!\d)/)
    await userEvent.keyboard('{Escape}')
    await expect.element(count).not.toBeInTheDocument()
    cursorAt(0)
    await userEvent.keyboard('{Meta>}/{/Meta}')
    const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
    await expect.element(shortcuts).toBeInTheDocument()
    expect(document.querySelector('[aria-label="Keyboard shortcuts"]')?.textContent).toContain('Clear formatting')
  })

  it('Mod-F opens the find bar, which counts matches and steps through them', async () => {
    await renderEditor('one fish two fish')
    cursorAt(0)
    await userEvent.keyboard('{Meta>}f{/Meta}')
    const find = page.getByRole('textbox', { name: 'Find' })
    await expect.element(find).toHaveFocus()
    await userEvent.type(find, 'fish')
    await expect.poll(() => document.querySelector('.folio-ui-find-count')?.textContent).toBe('1 of 2')
    await userEvent.keyboard('{Enter}')
    await expect.poll(() => document.querySelector('.folio-ui-find-count')?.textContent).toBe('2 of 2')
    expect(document.querySelectorAll('.folio-find-match')).toHaveLength(2)
    await userEvent.keyboard('{Escape}')
    await expect.poll(() => document.querySelectorAll('.folio-find-match').length).toBe(0)
  })
})
