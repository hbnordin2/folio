import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const CONTENT = 'See [docs](https://a.dev) now\n\n```ts\ncode\n```'

const renderEditor = async () => {
  let markdown = CONTENT
  const screen = await render(
    <SimpleEditor
      content={CONTENT}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return { screen, markdown: () => markdown }
}

describe('the template in document mode', () => {
  it('starts in document mode, with three modes to choose from', async () => {
    const { screen } = await renderEditor()
    const modes = screen.getByRole('button', { name: 'Editor mode' })
    await expect.element(modes).toHaveTextContent('Document')
    await modes.click()
    await expect.element(page.getByRole('menuitem', { name: /^Document/ })).toBeVisible()
    await expect.element(page.getByRole('menuitem', { name: /^Live/ })).toBeVisible()
    await expect.element(page.getByRole('menuitem', { name: /^Markdown/ })).toBeVisible()
    await userEvent.keyboard('{Escape}')
    expect(document.querySelector('.cm-content')?.textContent).not.toContain('](')
  })

  it('a code block shows its language as a field', async () => {
    const { screen, markdown } = await renderEditor()
    const language = screen.getByRole('textbox', { name: 'Code language' })
    await expect.element(language).toHaveValue('ts')
    await userEvent.type(language, 'x')
    await expect.poll(markdown).toContain('```tsx\ncode')
  })

  it('the link card shows the address of the link at the cursor and removes it', async () => {
    const { screen, markdown } = await renderEditor()
    const link = document.querySelector<HTMLElement>('.cm-content .folio-link')
    expect(link?.textContent).toBe('docs')
    if (link) await userEvent.click(link)
    const card = screen.getByRole('dialog', { name: 'Link' })
    await expect.element(card.getByRole('link', { name: 'https://a.dev' })).toBeVisible()
    await card.getByRole('button', { name: 'Remove link' }).click()
    await expect.poll(markdown).toContain('See docs now')
  })
})
