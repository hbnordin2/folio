import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { beforeEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const mount = async (content: string): Promise<{ markdown: () => string }> => {
  let markdown = content
  await render(
    <SimpleEditor
      content={content}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return { markdown: () => markdown }
}

describe('the properties panel', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('editing a value writes the Markdown', async () => {
    const { markdown } = await mount('---\ntitle: Hello\ntags: [a, b]\n---\n\nBody')
    await page.getByRole('textbox', { name: 'Value of title' }).fill('New')
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe('---\ntitle: New\ntags: [a, b]\n---\n\nBody')
  })

  it('adding a property writes the Markdown', async () => {
    const { markdown } = await mount('---\na: 1\n---')
    await page.getByRole('button', { name: 'Add property' }).click()
    await page.getByRole('textbox', { name: 'New property name' }).fill('b')
    await page.getByRole('textbox', { name: 'New property value' }).fill('2')
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe('---\na: 1\nb: 2\n---')
  })

  it('a non-simple block is shown read-only', async () => {
    await mount('---\na:\n  b: 1\n---')
    await expect.poll(() => document.querySelector('.folio-ui-properties-source')?.textContent).toContain('b: 1')
    await expect.element(page.getByRole('textbox', { name: /^Value of/ })).not.toBeInTheDocument()
  })

  it('insert adds a block at the start', async () => {
    const { markdown } = await mount('Body')
    await page.getByRole('menuitem', { name: /^Insert/ }).click()
    await page.getByRole('menuitem', { name: /^Properties/ }).click()
    await expect.poll(markdown).toBe('---\ntitle: \n---\n\nBody')
  })
})
