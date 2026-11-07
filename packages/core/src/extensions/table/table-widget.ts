import { redo, undo } from '@codemirror/commands'
import { type EditorView, WidgetType } from '@codemirror/view'
import { renderInline } from './render-inline.ts'
import {
  type Align,
  blankRow,
  type CellPosition,
  cellText,
  parseTable,
  removeAt,
  replaceAt,
  serializeTable,
  type TableFormatting,
  type TableModel,
  withCellText,
} from './table-model.ts'
import { focusCell, KEY_HANDLERS } from './table-navigation.ts'
import { placeOverlays } from './table-overlays.ts'

/**
 * The editable grid for a GFM table. The pipe text stays the document: each edit re-serialises the
 * table and replaces its source range in one transaction. The focused cell shows its raw Markdown;
 * the others render it.
 */

const ALIGN_CYCLE: readonly Align[] = [null, 'center', 'right']
const ALIGN_LABEL: Readonly<Record<string, string>> = {
  null: 'Align left',
  left: 'Align left',
  center: 'Align centre',
  right: 'Align right',
}
const ALIGN_ICON: Readonly<Record<string, string>> = { null: '⇤', left: '⇤', center: '↔', right: '⇥' }

/** Rendered heights in px, so CodeMirror can estimate the document before the grid is measured. */
const ROW_HEIGHT = 37
const CONTROLS_HEIGHT = 32

/** The widget that currently owns a table's DOM, so a reused DOM always sees the latest source. */
const owner = new WeakMap<HTMLElement, TableWidget>()
/** A cell to focus once the grid has been rebuilt with a new shape. */
const pendingFocus = new WeakMap<EditorView, CellPosition>()

const placeCaretAtEnd = (el: HTMLElement): void => {
  const selection = el.ownerDocument.getSelection()
  if (!selection) return
  const range = el.ownerDocument.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  selection.removeAllRanges()
  selection.addRange(range)
}

const button = (text: string, label: string, run: () => void): HTMLButtonElement => {
  const el = document.createElement('button')
  el.type = 'button'
  el.textContent = text
  el.setAttribute('aria-label', label)
  el.title = label
  el.addEventListener('mousedown', event => {
    event.preventDefault()
    run()
  })
  return el
}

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

  /** Alignment and delete for each column, in an overlay above the header that takes no space. */
  #columnControls(view: EditorView, dom: HTMLElement): HTMLElement {
    const { header, align } = this.model
    const overlay = document.createElement('div')
    overlay.className = 'folio-table-columns'
    for (const column of header.keys()) {
      const cycleAlign = (): void => {
        this.#mutate(view, dom, m => {
          const index = ALIGN_CYCLE.indexOf(m.align[column] === 'left' ? null : (m.align[column] ?? null))
          return { ...m, align: replaceAt(m.align, column, ALIGN_CYCLE[(index + 1) % ALIGN_CYCLE.length] ?? null) }
        })
      }
      const deleteColumn = (): void => {
        if (this.model.header.length > 1) {
          this.#mutate(view, dom, m => ({
            header: removeAt(m.header, column),
            align: removeAt(m.align, column),
            rows: m.rows.map(r => removeAt(r, column)),
          }))
        }
      }
      const group = document.createElement('div')
      group.className = 'folio-table-column-control'
      group.append(
        button(ALIGN_ICON[String(align[column])] ?? '⇤', ALIGN_LABEL[String(align[column])] ?? 'Align', cycleAlign),
        button('×', 'Delete column', deleteColumn),
      )
      overlay.append(group)
    }
    return overlay
  }

  /** A delete button for each body row, in an overlay beside the table that takes no space. */
  #rowControls(view: EditorView, dom: HTMLElement): HTMLElement {
    const overlay = document.createElement('div')
    overlay.className = 'folio-table-rows'
    for (const row of this.model.rows.keys()) {
      overlay.append(
        button('×', 'Delete row', () => {
          this.#mutate(view, dom, m => ({ ...m, rows: removeAt(m.rows, row) }))
        }),
      )
    }
    return overlay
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

  #cell(tag: 'th' | 'td', at: CellPosition, view: EditorView, dom: HTMLElement): HTMLElement {
    const el = document.createElement(tag)
    el.className = 'folio-table-cell'
    el.contentEditable = 'plaintext-only'
    el.dataset['row'] = String(at.row)
    el.dataset['column'] = String(at.column)
    el.style.textAlign = this.model.align[at.column] ?? 'left'
    const raw = (): string => cellText(owner.get(dom)?.model ?? this.model, at)
    renderInline(raw(), el)
    el.addEventListener('focus', () => {
      el.textContent = raw()
      placeCaretAtEnd(el)
    })
    el.addEventListener('blur', () => {
      renderInline(raw(), el)
    })
    el.addEventListener('input', () => {
      const text = el.textContent.replaceAll('\n', ' ')
      this.#mutate(view, dom, m => withCellText(m, at, text), 'input.type')
    })
    el.addEventListener('keydown', event => {
      this.#keydown(event, view, dom, at)
    })
    return el
  }

  #keydown(event: KeyboardEvent, view: EditorView, dom: HTMLElement, at: CellPosition): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault()
      if (event.shiftKey) redo(view)
      else undo(view)
      return
    }
    const handler = KEY_HANDLERS[event.key]
    if (!handler) return
    event.preventDefault()
    handler({
      view,
      dom,
      model: owner.get(dom)?.model ?? this.model,
      at,
      shiftKey: event.shiftKey,
      sourceLength: owner.get(dom)?.source.length ?? 0,
      addRowAndFocus: target => {
        pendingFocus.set(view, target)
        this.#mutate(view, dom, m => ({ ...m, rows: [...m.rows, blankRow(m)] }))
      },
    })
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
    for (const column of header.keys()) headRow.append(this.#cell('th', { row: -1, column }, view, dom))
    for (const [row, cells] of rows.entries()) {
      const tr = tbody.insertRow()
      for (const column of cells.keys()) tr.append(this.#cell('td', { row, column }, view, dom))
    }

    const { addColumn, addRow } = this.#addButtons(view, dom)
    const columns = this.#columnControls(view, dom)
    const rowControls = this.#rowControls(view, dom)
    scroll.append(table)
    dom.append(scroll, columns, rowControls, addColumn, addRow)
    const place = (): void => {
      placeOverlays(dom)
    }
    dom.addEventListener('pointerenter', place)
    scroll.addEventListener('scroll', place)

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
      const raw = cellText(this.model, { row: Number(el.dataset['row']), column: Number(el.dataset['column']) })
      if (el === el.ownerDocument.activeElement) {
        // Undo or redo while the cell is focused: show the restored text.
        if (el.textContent !== raw) el.textContent = raw
      } else {
        renderInline(raw, el)
      }
    }
    return true
  }

  /** The grid handles its own mouse and keyboard input; CodeMirror must not move the selection for it. */
  override ignoreEvent(): boolean {
    return true
  }
}
