import type { EditorView } from '@codemirror/view'
import type { CellPosition, TableModel } from './table-model.ts'

/** Keyboard movement between the cells of a table grid, and out of it. */

export const focusCell = (dom: HTMLElement, { row, column }: CellPosition): void => {
  const selector = `.folio-table-cell[data-row="${CSS.escape(String(row))}"][data-column="${CSS.escape(String(column))}"]`
  dom.querySelector<HTMLElement>(selector)?.focus()
}

const leave = (view: EditorView, dom: HTMLElement, sourceLength: number, direction: 1 | -1): void => {
  const from = view.posAtDOM(dom)
  const to = from + sourceLength
  const anchor = direction > 0 ? Math.min(view.state.doc.length, to + 1) : Math.max(0, from - 1)
  view.focus()
  view.dispatch({ selection: { anchor }, scrollIntoView: true })
}

export interface KeyContext {
  readonly view: EditorView
  readonly dom: HTMLElement
  readonly model: TableModel
  readonly at: CellPosition
  readonly shiftKey: boolean
  /** The length of the table's Markdown, to step past it when leaving. */
  readonly sourceLength: number
  readonly addRowAndFocus: (target: CellPosition) => void
}

export const KEY_HANDLERS: Readonly<Record<string, (cx: KeyContext) => void>> = {
  Tab: ({ dom, model, at, shiftKey, addRowAndFocus }) => {
    const columns = model.header.length
    const flat = (at.row + 1) * columns + at.column + (shiftKey ? -1 : 1)
    if (flat < 0) return
    const next = { row: Math.floor(flat / columns) - 1, column: flat % columns }
    if (next.row >= model.rows.length) addRowAndFocus({ row: next.row, column: 0 })
    else focusCell(dom, next)
  },
  Enter: ({ dom, model, at: { row, column }, addRowAndFocus }) => {
    if (row + 1 >= model.rows.length) addRowAndFocus({ row: row + 1, column })
    else focusCell(dom, { row: row + 1, column })
  },
  ArrowDown: ({ view, dom, model, sourceLength, at: { row, column } }) => {
    if (row + 1 < model.rows.length) focusCell(dom, { row: row + 1, column })
    else leave(view, dom, sourceLength, 1)
  },
  ArrowUp: ({ view, dom, sourceLength, at: { row, column } }) => {
    if (row > -1) focusCell(dom, { row: row - 1, column })
    else leave(view, dom, sourceLength, -1)
  },
  Escape: ({ view, dom, sourceLength }) => {
    leave(view, dom, sourceLength, 1)
  },
}
