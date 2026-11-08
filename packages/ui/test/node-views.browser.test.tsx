import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const CONTENT = 'Intro\n\n![cat](c.png)\n\n> [!tip]- Title\n> body'

describe('template node views', () => {
  it('the callout header and the image edit their Markdown', async () => {
    let markdown = CONTENT
    const screen = await render(
      <SimpleEditor
        content={CONTENT}
        onChange={md => {
          markdown = md
        }}
      />,
    )
    const type = screen.getByRole('combobox', { name: 'Callout type' })
    await expect.element(type).toHaveValue('tip')
    await userEvent.selectOptions(type, 'warning')
    await expect.poll(() => markdown).toContain('> [!warning]- Title')

    await screen.getByRole('button', { name: 'Expand' }).click()
    await expect.poll(() => markdown).toContain('> [!warning]+ Title')
    await expect.element(screen.getByRole('button', { name: 'Collapse' })).toBeVisible()

    await userEvent.type(screen.getByRole('textbox', { name: 'Callout title' }), ' now')
    await expect.poll(() => markdown).toContain('> [!warning]+ Title now\n> body')

    const alt = screen.getByRole('textbox', { name: 'Alt text' })
    await expect.element(alt).toHaveValue('cat')
    await userEvent.type(alt, 's]')
    await expect.poll(() => markdown).toContain('![cats](c.png)')
  })
})
