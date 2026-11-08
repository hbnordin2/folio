import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import '../src/templates/simple-editor/simple-editor.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const sheetWidth = (): number => document.querySelector('.folio-page-sheet')?.getBoundingClientRect().width ?? 0

/** The editor's selection head. */
const head = (): number => {
  const content = document.querySelector('.cm-content')
  const view = (
    content as unknown as { cmTile?: { view?: { state: { selection: { main: { head: number } } } } } } | null
  )?.cmTile?.view
  return view?.state.selection.main.head ?? -1
}

describe('zoom', () => {
  it('zoom scales the page and clicks still land', async () => {
    await page.viewport(1600, 900)
    let markdown = 'alpha bravo charlie'
    await render(
      <SimpleEditor
        content={markdown}
        outline={false}
        onChange={md => {
          markdown = md
        }}
      />,
    )
    await expect.poll(sheetWidth).toBeGreaterThan(0)
    const before = sheetWidth()
    await page.getByRole('button', { name: 'Zoom' }).click()
    await page.getByRole('menuitem', { name: '150%' }).click()
    await expect.poll(sheetWidth).toBeCloseTo(before * 1.5, 0)
    // A click in the middle of "bravo" puts the cursor inside it.
    const range = document.createRange()
    const text = document.querySelector('.cm-line')?.firstChild
    if (!text) throw new Error('no text drawn')
    range.setStart(text, 8)
    range.setEnd(text, 9)
    const rect = range.getBoundingClientRect()
    await page
      .elementLocator(document.body)
      .click({ position: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } })
    await expect.poll(head).toBeGreaterThanOrEqual(6)
    expect(head()).toBeLessThanOrEqual(11)
    expect(markdown).toBe('alpha bravo charlie')
  })

  it('Fit fits the page to the canvas', async () => {
    await page.viewport(700, 900)
    await render(<SimpleEditor content="text" outline={false} />)
    await page.getByRole('button', { name: 'Zoom' }).click()
    await page.getByRole('menuitem', { name: 'Fit' }).click()
    const canvas = document.querySelector<HTMLElement>('.folio-page-canvas')
    await expect.poll(() => sheetWidth() <= (canvas?.clientWidth ?? 0)).toBe(true)
    await expect.element(page.getByRole('button', { name: 'Zoom' })).toHaveTextContent('Fit')
  })
})
