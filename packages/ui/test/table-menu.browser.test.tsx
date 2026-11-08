import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |'

const cell = (row: number, column: number): HTMLElement => {
  const found = document.querySelector<HTMLElement>(
    `.folio-table-cell[data-row="${CSS.escape(String(row))}"][data-column="${CSS.escape(String(column))}"]`,
  )
  if (!found) throw new Error('no cell')
  return found
}

/** Point at a cell and press one of its handles. */
const pressHandle = async (row: number, column: number, name: string): Promise<void> => {
  cell(row, column).dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
  await page.getByRole('button', { name }).click()
}

describe("the table's menus", () => {
  it("the handles' menus and the right-click menu name the table actions", async () => {
    let markdown = TABLE
    await render(
      <SimpleEditor
        content={TABLE}
        onChange={md => {
          markdown = md
        }}
      />,
    )
    await expect.poll(() => document.querySelector('.folio-table td')).not.toBeNull()

    await pressHandle(0, 1, 'Column options')
    await page.getByRole('menuitem', { name: 'Align centre' }).click()
    await expect.poll(() => markdown.split('\n', 2)[1]).toMatch(/:-+: \|$/)

    await pressHandle(0, 0, 'Column options')
    await page.getByRole('menuitem', { name: 'Delete column' }).click()
    await expect.poll(() => markdown.split('\n', 1)[0]?.split('|', 9).length).toBe(3)

    await pressHandle(0, 0, 'Row options')
    await page.getByRole('menuitem', { name: 'Insert row below' }).click()
    await expect.poll(() => markdown.split('\n').length).toBe(4)

    cell(0, 0).dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 40, clientY: 40 }),
    )
    await page.getByRole('menuitem', { name: /^Align column/ }).click()
    await expect.element(page.getByRole('menuitem', { name: 'Align right' })).toBeVisible()
  })
})
