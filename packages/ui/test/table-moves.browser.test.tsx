import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |'

const cell = (row: number, column: number): HTMLElement => {
  const found = document.querySelector<HTMLElement>(
    `.folio-table-cell[data-row="${CSS.escape(String(row))}"][data-column="${CSS.escape(String(column))}"]`,
  )
  if (!found) throw new Error('no cell')
  return found
}

const pressHandle = async (row: number, column: number, name: string): Promise<void> => {
  cell(row, column).dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
  await page.getByRole('button', { name }).click()
}

const open = async (): Promise<{ markdown: () => string }> => {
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
  return { markdown: () => markdown }
}

describe("the table's row and column menus", () => {
  it('the row menu', async () => {
    await open()
    await pressHandle(0, 0, 'Row options')
    await expect.element(page.getByRole('menuitem', { name: 'Move up' })).toHaveAttribute('data-disabled')
    await expect.element(page.getByRole('menuitem', { name: 'Move down' })).not.toHaveAttribute('data-disabled')
    await expect.element(page.getByRole('menuitem', { name: 'Duplicate' })).not.toHaveAttribute('data-disabled')
    await expect.element(page.getByRole('menuitem', { name: 'Clear contents' })).not.toHaveAttribute('data-disabled')
  })

  it('choosing from the column menu', async () => {
    const { markdown } = await open()
    await pressHandle(0, 0, 'Column options')
    await page.getByRole('menuitem', { name: 'Move right' }).click()
    await expect.poll(() => markdown().split('\n', 1)[0]?.replaceAll(/\s/g, '')).toBe('|b|a|')
    const undo = page.getByRole('button', { name: 'Undo', exact: false })
    await undo.first().click()
    await expect.poll(markdown).toBe(TABLE)
  })
})
