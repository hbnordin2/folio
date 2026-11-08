import { redo, undo } from '@codemirror/commands'
import { EditorView, WidgetType } from '@codemirror/view'
import { syncCellText } from './cell-text.ts'
import { renderInline } from './render-inline.ts'
import {
  blankRow,
  type CellPosition,
  cellText,
  parseTable,
  serializeTable,
  type TableFormatting,
  type TableModel,
  withCellText,
} from './table-model.ts'
import { focusCell, KEY_HANDLERS } from './table-navigation.ts'
import { placeOverlays } from './table-overlays.ts'

/**
 * The editable grid for a GFM table. The pipe text stays the document: each edit re-serialises the
 * table and replaces its source range in one transaction. `table-cell-editor.ts` edits the cell in
 * use; the others render their Markdown here.
 */

/** Rendered heights in px, so CodeMirror can estimate the document before the grid is measured. */
const ROW_HEIGHT = 37
/** The padding above and below the grid that holds the table's controls. */
const CONTROLS_HEIGHT = 36

/** The widget that currently owns a table's DOM, so a reused DOM always sees the latest source. */
export const owner: WeakMap<HTMLElement, TableWidget> = new WeakMap<HTMLElement, TableWidget>()
/** What to run when a table's DOM leaves the page. */
const whenGone = new WeakMap<HTMLElement, () => void>()
/** A cell to focus once the grid has been rebuilt with a new shape. */
const pendingFocus = new WeakMap<EditorView, CellPosition>()

/** A control outside the Tab order, since Tab moves between cells, and hidden until it applies. */
const control = (text: string, label: string): HTMLButtonElement => {
  const el = document.createElement('button')
  el.type = 'button'
  el.textContent = text
  el.setAttribute('aria-label', label)
  el.title = label
  el.tabIndex = -1
  el.hidden = true
  return el
}

const button = (text: string, label: string, run: () => void): HTMLButtonElement => {
  const el = control(text, label)
  el.addEventListener('mousedown', event => {
    event.preventDefault()
    run()
  })
  return el
}

/** A handle for a row or a column. `table-controls.ts` shows it and reports presses on it. */
const handle = (axis: 'row' | 'column', text: string, label: string): HTMLButtonElement => {
  const el = control(text, label)
  el.className = `folio-table-handle folio-table-${axis}-handle`
  el.dataset['axis'] = axis
  // Pressing a handle keeps the cursor in its cell.
  el.addEventListener('mousedown', event => {
    event.preventDefault()
  })
  return el
}

/** Run `run` when `dom` leaves the page; the latest call for a `dom` is the one kept. */
export const onTableGone = (dom: HTMLElement, run: () => void): void => {
  whenGone.set(dom, run)
}

export const positionOf = (cell: HTMLElement): CellPosition => ({
  row: Number(cell.dataset['row']),
  column: Number(cell.dataset['column']),
})

export class TableWidget extends WidgetType {
  readonly source: string
  readonly formatting: TableFormatting
  readonly model: TableModel

  constructor(source: string, formatting: TableFormatting) {
    super()
    this.source = source
    this.formatting = formatting
    this.model = parseTable(source)
  }

  #addButtons(view: EditorView, dom: HTMLElement): { addColumn: HTMLButtonElement; addRow: HTMLButtonElement } {
    const addColumn = button('+', 'Add column', () => {
      pendingFocus.set(view, { row: -1, column: this.model.header.length })
      this.#mutate(view, dom, m => ({
        header: [...m.header, ''],
        align: [...m.align, null],
        rows: m.rows.map(r => [...r, '']),
      }))
    })
    addColumn.classList.add('folio-table-add-column')
    const addRow = button('+', 'Add row', () => {
      pendingFocus.set(view, { row: this.model.rows.length, column: 0 })
      this.#mutate(view, dom, m => ({ ...m, rows: [...m.rows, blankRow(m)] }))
    })
    addRow.classList.add('folio-table-add-row')
    return { addColumn, addRow }
  }

  #cell(tag: 'th' | 'td', at: CellPosition): HTMLElement {
    const el = document.createElement(tag)
    el.className = 'folio-table-cell'
    // Focusable for the keyboard's way in; `table-cell-editor.ts` then takes over.
    el.tabIndex = -1
    el.dataset['row'] = String(at.row)
    el.dataset['column'] = String(at.column)
    el.style.textAlign = this.model.align[at.column] ?? 'left'
    renderInline(cellText(this.model, at), el)
    return el
  }

  /** Apply a change to the model by rewriting the table's Markdown. */
  #mutate(view: EditorView, dom: HTMLElement, change: (m: TableModel) => TableModel, userEvent = 'input.table'): void {
    const current = owner.get(dom) ?? this
    const from = view.posAtDOM(dom)
    const to = from + current.source.length
    // If the document no longer holds this table here, writing would corrupt it.
    if (view.state.sliceDoc(from, to) !== current.source) return
    const changed = change(structuredClone(current.model))
    const next = changed.rows.length === 0 ? { ...changed, rows: [blankRow(changed)] } : changed
    view.dispatch({ changes: { from, to, insert: serializeTable(next, this.formatting) }, userEvent })
  }

  /** The Markdown of the cell at `at`. */
  textAt(at: CellPosition): string {
    return cellText(this.model, at)
  }

  /** Write `text` as the Markdown of the cell at `at`. */
  writeCell(view: EditorView, dom: HTMLElement, at: CellPosition, text: string): void {
    this.#mutate(view, dom, m => withCellText(m, at, text), 'input.type')
  }

  /** Handle a key pressed in the cell at `at`; whether it was the table's. */
  keydown(event: KeyboardEvent, view: EditorView, dom: HTMLElement, at: CellPosition): boolean {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      if (event.shiftKey) redo(view)
      else undo(view)
      return true
    }
    const handler = KEY_HANDLERS[event.key]
    if (!handler) return false
    event.preventDefault()
    handler({
      view,
      dom,
      model: this.model,
      at,
      shiftKey: event.shiftKey,
      sourceLength: this.source.length,
      addRowAndFocus: target => {
        pendingFocus.set(view, target)
        this.#mutate(view, dom, m => ({ ...m, rows: [...m.rows, blankRow(m)] }))
      },
    })
    return true
  }

  override get estimatedHeight(): number {
    return (this.model.rows.length + 1) * ROW_HEIGHT + CONTROLS_HEIGHT
  }

  override eq(other: TableWidget): boolean {
    return other.source === this.source && other.formatting === this.formatting
  }

  toDOM(view: EditorView): HTMLElement {
    const dom = document.createElement('div')
    dom.className = 'folio-table'
    owner.set(dom, this)
    const scroll = document.createElement('div')
    scroll.className = 'folio-table-scroll'
    const table = document.createElement('table')
    const thead = table.createTHead()
    const tbody = table.createTBody()
    const { header, rows } = this.model

    const headRow = thead.insertRow()
    for (const column of header.keys()) headRow.append(this.#cell('th', { row: -1, column }))
    for (const [row, cells] of rows.entries()) {
      const tr = tbody.insertRow()
      for (const column of cells.keys()) tr.append(this.#cell('td', { row, column }))
    }

    const { addColumn, addRow } = this.#addButtons(view, dom)
    scroll.append(table)
    dom.append(scroll, handle('column', '⋯', 'Column options'), handle('row', '⋮', 'Row options'), addColumn, addRow)
    scroll.addEventListener('scroll', () => {
      placeOverlays(dom)
    })

    const target = pendingFocus.get(view)
    if (target) {
      pendingFocus.delete(view)
      // After CodeMirror attaches the new DOM. Not requestAnimationFrame: it stalls in background tabs.
      setTimeout(() => {
        focusCell(dom, target)
      }, 0)
    }
    return dom
  }

  override updateDOM(dom: HTMLElement, view: EditorView): boolean {
    const previous = owner.get(dom)
    if (!previous || pendingFocus.has(view)) return false
    const sameShape =
      previous.model.header.length === this.model.header.length &&
      previous.model.rows.length === this.model.rows.length &&
      previous.model.align.join(',') === this.model.align.join(',')
    if (!sameShape) return false
    owner.set(dom, this)
    for (const el of dom.querySelectorAll<HTMLElement>('.folio-table-cell')) {
      const raw = cellText(this.model, positionOf(el))
      const editing = el.dataset['editing'] === undefined ? null : EditorView.findFromDOM(el)
      if (editing) syncCellText(editing, raw)
      else renderInline(raw, el)
    }
    // Typing can change a column's width.
    placeOverlays(dom)
    return true
  }

  override destroy(dom: HTMLElement): void {
    whenGone.get(dom)?.()
  }

  /** The grid handles its own mouse and keyboard input; CodeMirror must not move the selection for it. */
  override ignoreEvent(): boolean {
    return true
  }
}
