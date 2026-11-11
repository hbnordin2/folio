import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import '../src/templates/simple-editor/simple-editor.css'
import { SimpleEditor } from '@folio-editor/ui'
import { beforeEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

/** Sub-pixel rounding differs between layouts. */
const SAME = 1
const WIDE = 1280

const box = (selector: string): DOMRect => {
  const element = document.querySelector(selector)
  if (!element) throw new Error(`nothing matches ${selector}`)
  return element.getBoundingClientRect()
}

const mount = async (): Promise<void> => {
  document.body.style.margin = '0'
  await render(<SimpleEditor content={'# Title\n\ntext'} />)
  await expect.poll(() => document.querySelector('.folio-ui-outline-item')).not.toBeNull()
}

describe("the page's layout", () => {
  beforeEach(async () => {
    await page.viewport(WIDE, 800)
  })

  it('the sheet is centred in the window with the outline showing', async () => {
    await mount()
    const sheet = box('.folio-page-sheet')
    expect(Math.abs(sheet.left + sheet.width / 2 - WIDE / 2)).toBeLessThan(SAME)
  })

  it('the outline sits at the left edge, clear of the sheet', async () => {
    await mount()
    const outline = box('.folio-ui-outline')
    expect(outline.left).toBe(box('.folio-page-canvas').left + 16)
    expect(outline.right).toBeLessThanOrEqual(box('.folio-page-sheet').left)
  })

  it('the menu bar lines up with the first toolbar button', async () => {
    await mount()
    expect(Math.abs(box('.folio-ui-menubar-trigger').left - box('.folio-docs-toolbar button').left)).toBeLessThan(SAME)
  })

  it('each editor mode says what it does in plain words', async () => {
    await mount()
    await page.getByRole('button', { name: 'Editor mode' }).click()
    await expect
      .element(page.getByRole('menuitem', { name: /^Document/ }))
      .toHaveTextContent('DocumentWrite and format, with no Markdown')
    await expect
      .element(page.getByRole('menuitem', { name: /^Live/ }))
      .toHaveTextContent('LiveMarkdown appears where you type')
    await expect
      .element(page.getByRole('menuitem', { name: /^Markdown/ }))
      .toHaveTextContent('MarkdownEdit the plain text')
  })
})
