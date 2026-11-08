import '@folio-editor/core/style.css'
import { type Editor, type EditorEvents, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

const TABLE = '| a | b | c |\n| - | - | - |\n| 1 | 2 | 3 |\n| 4 | 5 | 6 |\n| 7 | 8 | 9 |'
const DOCUMENT = `Above the table\n\n${TABLE}\n\nBelow the table`

/** An editor whose `tableMenu` presses land in the returned list; its table's handles are drawn. */
const withListener = (content: string): { editor: Editor; pressed: EditorEvents['tableMenu'][] } => {
  const pressed: EditorEvents['tableMenu'][] = []
  const editor = makeEditor(content, {
    extensions: [StarterKit],
    onTableMenu: props => {
      pressed.push(props)
    },
  })
  return { editor, pressed }
}

const cellAt = (editor: Editor, row: number, column: number): HTMLElement => {
  const cell = editor.view.contentDOM.querySelector<HTMLElement>(
    `.folio-table-cell[data-row="${CSS.escape(String(row))}"][data-column="${CSS.escape(String(column))}"]`,
  )
  if (!cell) throw new Error(`no cell at ${String(row)}, ${String(column)}`)
  return cell
}

const hover = (cell: HTMLElement): void => {
  cell.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
}

const visible = (editor: Editor): HTMLButtonElement[] =>
  [...editor.view.contentDOM.querySelectorAll<HTMLButtonElement>(':scope .folio-table button')].filter(
    b => b.hidden !== true,
  )

const named = (editor: Editor, label: string): HTMLButtonElement => {
  const found = visible(editor).find(b => b.getAttribute('aria-label') === label)
  if (!found) throw new Error(`no visible "${label}"`)
  return found
}

const labels = (editor: Editor): (string | null)[] => visible(editor).map(b => b.getAttribute('aria-label'))

const centreX = (rect: DOMRect): number => rect.left + rect.width / 2
const centreY = (rect: DOMRect): number => rect.top + rect.height / 2

const intersect = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

/** The rectangle of the visible text in a line holding `text`. */
const textRect = (editor: Editor, text: string): DOMRect => {
  const line = [...editor.view.contentDOM.querySelectorAll(':scope .cm-line')].find(l => l.textContent === text)
  const node = line?.firstChild
  if (!node) throw new Error(`no line "${text}"`)
  const range = document.createRange()
  range.selectNodeContents(node)
  return range.getBoundingClientRect()
}

describe('table controls', () => {
  it("only the active cell's handles show", () => {
    const { editor } = withListener(DOCUMENT)
    expect(visible(editor)).toEqual([])
    const cell = cellAt(editor, 1, 1)
    hover(cell)
    expect(labels(editor)).toEqual(['Column options', 'Row options'])
    const header = cellAt(editor, -1, 1).getBoundingClientRect()
    expect(centreX(named(editor, 'Column options').getBoundingClientRect())).toBeCloseTo(centreX(header), 0)
    const row = cell.getBoundingClientRect()
    expect(centreY(named(editor, 'Row options').getBoundingClientRect())).toBeCloseTo(centreY(row), 0)
    // The header row has no row handle: GFM needs exactly one header row.
    hover(cellAt(editor, -1, 0))
    expect(labels(editor)).toEqual(['Column options'])
  })

  it('the add buttons show at the last row and column', () => {
    const { editor } = withListener(TABLE)
    hover(cellAt(editor, 0, 0))
    expect(labels(editor)).not.toContain('Add row')
    expect(labels(editor)).not.toContain('Add column')
    hover(cellAt(editor, 2, 2))
    named(editor, 'Add row').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(editor.getMarkdown().split('\n')).toHaveLength(6)
    hover(cellAt(editor, 3, 2))
    named(editor, 'Add column').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(editor.getMarkdown().split('\n', 1)[0]?.split('|', 7)).toHaveLength(6)
  })

  it('controls stay inside the table and apart', () => {
    const { editor } = withListener(DOCUMENT)
    const dom = editor.view.contentDOM.querySelector('.folio-table')
    if (!dom) throw new Error('no table')
    const words = [textRect(editor, 'Above the table'), textRect(editor, 'Below the table')]
    for (const row of [-1, 0, 1, 2]) {
      for (const column of [0, 1, 2]) {
        hover(cellAt(editor, row, column))
        const box = dom.getBoundingClientRect()
        const rects = visible(editor).map(b => b.getBoundingClientRect())
        expect(rects.length).toBeGreaterThan(0)
        const entries = rects.entries()
        for (const [i, rect] of entries) {
          expect(rect.left).toBeGreaterThanOrEqual(box.left)
          expect(rect.right).toBeLessThanOrEqual(box.right)
          expect(rect.top).toBeGreaterThanOrEqual(box.top)
          expect(rect.bottom).toBeLessThanOrEqual(box.bottom)
          const later = rects.slice(i + 1)
          for (const other of later) expect(intersect(rect, other)).toBe(false)
          for (const text of words) expect(intersect(rect, text)).toBe(false)
        }
      }
    }
  })

  it('a handle emits tableMenu, and needs a listener', () => {
    const { editor, pressed } = withListener(TABLE)
    hover(cellAt(editor, 1, 2))
    named(editor, 'Column options').click()
    expect(pressed).toHaveLength(1)
    expect(pressed[0]?.axis).toBe('column')
    expect(pressed[0]?.cell).toMatchObject({ row: 1, column: 2 })
    named(editor, 'Row options').click()
    expect(pressed[1]?.axis).toBe('row')
    editor.destroy()
    const silent = makeEditor(TABLE)
    hover(cellAt(silent, 2, 2))
    expect(labels(silent)).toEqual(['Add column', 'Add row'])
  })

  it('setColumnAlign rewrites the delimiter row', () => {
    const editor = makeEditor(TABLE)
    const cell = { table: 0, row: 0, column: 1 }
    const delimiter = (): string => editor.getMarkdown().split('\n', 2)[1]?.split('|', 3)[2]?.trim() ?? ''
    editor.commands.setColumnAlign(cell, 'center')
    expect(delimiter()).toMatch(/^:-+:$/)
    editor.commands.setColumnAlign(cell, 'right')
    expect(delimiter()).toMatch(/^-+:$/)
    editor.commands.setColumnAlign(cell, 'left')
    expect(delimiter()).toMatch(/^-+$/)
  })

  it('the cell holding the cursor keeps its controls when the pointer leaves', () => {
    const { editor } = withListener(TABLE)
    const cell = cellAt(editor, 0, 0)
    cell.focus()
    expect(labels(editor)).toEqual(['Column options', 'Row options'])
    hover(cellAt(editor, 2, 2))
    cellAt(editor, 2, 2).dispatchEvent(new PointerEvent('pointerout', { bubbles: true, relatedTarget: document.body }))
    expect(labels(editor)).toEqual(['Column options', 'Row options'])
    expect(centreY(named(editor, 'Row options').getBoundingClientRect())).toBeCloseTo(
      centreY(cell.getBoundingClientRect()),
      0,
    )
  })
})
