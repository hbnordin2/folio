import { LinkPopover } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { makeEditor, renderWith } from './render.tsx'

describe('link popover', () => {
  it('the link popover rewrites the URL of the link at the cursor', async () => {
    const editor = makeEditor('see [docs](https://a.dev) now')
    editor.view.dispatch({ selection: { anchor: 7 } })
    const screen = await renderWith(editor, <LinkPopover />)
    await expect.element(screen.getByRole('button', { name: 'Link' })).toHaveAttribute('aria-pressed', 'true')
    await screen.getByRole('button', { name: 'Link' }).click()
    const input = page.getByRole('textbox', { name: 'Link address' })
    await expect.element(input).toHaveValue('https://a.dev')
    await expect.element(input).toHaveFocus()
    await userEvent.clear(input)
    await userEvent.type(input, 'https://b.dev{Enter}')
    expect(editor.getMarkdown()).toBe('see [docs](https://b.dev) now')
  })

  it('removing the link keeps its text', async () => {
    const editor = makeEditor('see [docs](https://a.dev) now')
    editor.view.dispatch({ selection: { anchor: 7 } })
    const screen = await renderWith(editor, <LinkPopover />)
    await screen.getByRole('button', { name: 'Link' }).click()
    await page.getByRole('button', { name: 'Remove link' }).click()
    expect(editor.getMarkdown()).toBe('see docs now')
  })
})
