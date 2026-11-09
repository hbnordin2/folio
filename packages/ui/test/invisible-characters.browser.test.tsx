import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const openView = async (): Promise<void> => {
  await page.getByRole('menuitem', { name: /^View/ }).click()
}

describe('the View menu', () => {
  it('the View menu toggles the marks', async () => {
    await page.viewport(1280, 800)
    await render(<SimpleEditor content="a b" />)
    await openView()
    await page.getByText('Show invisible characters').click()
    await expect.poll(() => document.querySelector('.folio-invisible-break')).not.toBeNull()
    await openView()
    await expect.poll(() => document.querySelector('[data-active="true"], [aria-checked="true"]')).not.toBeNull()
  })
})
