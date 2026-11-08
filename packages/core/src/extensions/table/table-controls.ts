import type { Extension as CodeMirrorExtension } from '@codemirror/state'
import { ViewPlugin } from '@codemirror/view'
import type { Editor } from '../../editor/editor.ts'
import { placeOverlays } from './table-overlays.ts'

const tableOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('.folio-table') : null

const cellOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('.folio-table-cell') : null

/** Make `cell` the table's active cell, or clear it, and redraw the controls. */
const activate = (editor: Editor, table: HTMLElement, cell: HTMLElement | null): void => {
  const data = table.dataset
  if (cell) {
    data['activeRow'] = cell.dataset['row']
    data['activeColumn'] = cell.dataset['column']
  } else {
    delete data['activeRow']
    delete data['activeColumn']
  }
  if (editor.listens('tableMenu')) data['handles'] = ''
  else delete data['handles']
  placeOverlays(table)
}

/** The cell holding the cursor in `table`, which stays active when the pointer leaves. */
const focusedCell = (table: HTMLElement): HTMLElement | null =>
  table.querySelector<HTMLElement>(':scope .folio-table-cell[data-editing]')

/** Report a press on a handle with the cell it belongs to. */
const reportHandle = (editor: Editor, target: EventTarget | null): void => {
  const pressed = target instanceof Element ? target.closest<HTMLElement>('.folio-table-handle') : null
  const table = tableOf(pressed)
  const axis = pressed?.dataset['axis']
  if (!pressed || !table || (axis !== 'row' && axis !== 'column')) return
  const rect = pressed.getBoundingClientRect()
  editor.emit('tableMenu', {
    editor,
    axis,
    x: rect.left,
    y: rect.bottom,
    cell: {
      table: editor.view.posAtDOM(table),
      row: Number(table.dataset['activeRow']),
      column: Number(table.dataset['activeColumn']),
    },
  })
}

/**
 * Keeps each table's controls on its active cell: the cell under the pointer, or else the one
 * holding the cursor. A native listener, because CodeMirror leaves events inside widgets alone.
 */
export const tableControls = (editor: Editor): CodeMirrorExtension => {
  const onOver = (event: PointerEvent): void => {
    const table = tableOf(event.target)
    const cell = cellOf(event.target)
    // Over a control or the room around the grid, the active cell stays, so controls can be reached.
    if (table && cell) activate(editor, table, cell)
  }
  const onOut = (event: PointerEvent): void => {
    const table = tableOf(event.target)
    if (table && tableOf(event.relatedTarget) !== table) activate(editor, table, focusedCell(table))
  }
  const onFocusIn = (event: FocusEvent): void => {
    const table = tableOf(event.target)
    const cell = cellOf(event.target)
    if (table && cell && (!table.matches(':hover') || table.dataset['activeRow'] === undefined)) {
      activate(editor, table, cell)
    }
  }
  const onFocusOut = (event: FocusEvent): void => {
    const table = tableOf(event.target)
    if (table && tableOf(event.relatedTarget) !== table && !table.matches(':hover')) activate(editor, table, null)
  }
  const onClick = (event: MouseEvent): void => {
    reportHandle(editor, event.target)
  }
  return ViewPlugin.define(view => {
    const dom = view.contentDOM
    dom.addEventListener('pointerover', onOver)
    dom.addEventListener('pointerout', onOut)
    dom.addEventListener('focusin', onFocusIn)
    dom.addEventListener('focusout', onFocusOut)
    dom.addEventListener('click', onClick)
    return {
      destroy: () => {
        dom.removeEventListener('pointerover', onOver)
        dom.removeEventListener('pointerout', onOut)
        dom.removeEventListener('focusin', onFocusIn)
        dom.removeEventListener('focusout', onFocusOut)
        dom.removeEventListener('click', onClick)
      },
    }
  })
}
