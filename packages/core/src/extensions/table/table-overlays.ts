/** Half a handle's length, kept clear at the ends of the grid. */
const HANDLE_REACH = 11
/** The gap between the grid and a + button. */
const ADD_GAP = 2

const part = (dom: HTMLElement, name: string): HTMLElement | null =>
  dom.querySelector<HTMLElement>(`:scope > .folio-table-${name}`)

const hideAll = (dom: HTMLElement): void => {
  for (const name of ['column-handle', 'row-handle', 'add-column', 'add-row']) {
    const el = part(dom, name)
    if (el) el.hidden = true
  }
}

/**
 * Show the controls for the table's active cell, the one named by its `activeRow` and `activeColumn`
 * data, and line them up with that cell. Handles need `handles` data too, set while a menu listens.
 */
export const placeOverlays = (dom: HTMLElement): void => {
  hideAll(dom)
  const { activeRow, activeColumn, handles } = dom.dataset
  const grid = part(dom, 'scroll')?.getBoundingClientRect()
  if (activeRow === undefined || activeColumn === undefined || !grid) return
  const box = dom.getBoundingClientRect()
  const header = dom.querySelector(`:scope th[data-column="${CSS.escape(activeColumn)}"]`)?.getBoundingClientRect()
  const column = part(dom, 'column-handle')
  if (handles !== undefined && header && column) {
    const middle = header.left + header.width / 2
    const inGrid = Math.min(Math.max(middle, grid.left + HANDLE_REACH), grid.right - HANDLE_REACH)
    column.hidden = false
    column.style.left = `${String(inGrid - box.left)}px`
    column.style.top = `${String(grid.top - box.top)}px`
  }
  const rowIndex = Number(activeRow)
  const row = part(dom, 'row-handle')
  const rowRect = dom.querySelectorAll(':scope tbody tr')[rowIndex]?.getBoundingClientRect()
  if (handles !== undefined && row && rowRect) {
    row.hidden = false
    row.style.left = `${String(grid.left - box.left)}px`
    row.style.top = `${String(rowRect.top + rowRect.height / 2 - box.top)}px`
  }
  const addColumn = part(dom, 'add-column')
  if (addColumn && Number(activeColumn) === dom.querySelectorAll(':scope th').length - 1) {
    addColumn.hidden = false
    addColumn.style.left = `${String(grid.right - box.left + ADD_GAP)}px`
    addColumn.style.top = `${String(grid.top + grid.height / 2 - box.top)}px`
  }
  const addRow = part(dom, 'add-row')
  if (addRow && rowIndex === dom.querySelectorAll(':scope tbody tr').length - 1) {
    addRow.hidden = false
    addRow.style.left = `${String(grid.left + grid.width / 2 - box.left)}px`
    addRow.style.top = `${String(grid.bottom - box.top + ADD_GAP)}px`
  }
}
