import { type Extension as CodeMirrorExtension, EditorState, Prec } from '@codemirror/state'
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { Editor } from '../../editor/editor.ts'
import { fromTable } from './cell-text.ts'
import { renderInline } from './render-inline.ts'
import { placeOverlays } from './table-overlays.ts'
import { onTableGone, owner, positionOf } from './table-widget.ts'

const cellOf = (target: EventTarget | null): HTMLElement | null =>
  target instanceof Element ? target.closest<HTMLElement>('.folio-table-cell') : null

/** A GFM cell is one line: a line break that arrives, as from a paste, becomes one space. */
const oneLine = EditorState.transactionFilter.of(tr => {
  if (!tr.docChanged || tr.newDoc.lines === 1) return tr
  const changes = Array.from(tr.newDoc.toString().matchAll(/\n+/g), match => ({
    from: match.index,
    to: match.index + match[0].length,
    insert: ' ',
  }))
  return [tr, { changes, sequential: true }]
})

interface Session {
  readonly cell: HTMLElement
  readonly table: HTMLElement
  readonly nested: EditorView
}

/**
 * The one cell editor: a nested CodeMirror holding the text of the cell in use, so the cell follows
 * the editor's mode as the text around the table does. See
 * `openspec/specs/table-cell-editing/spec.md`.
 */
class CellEditing {
  readonly #view: EditorView
  readonly #editor: Editor
  readonly #stopWatchingMode: () => void
  #session: Session | null = null

  /** A press on a cell not in use opens it, then CodeMirror handles the press: caret, drag and clicks. */
  readonly #press = (event: MouseEvent): void => {
    const cell = cellOf(event.target)
    if (!cell || event.button !== 0 || cell === this.#session?.cell) return
    const nested = this.#open(cell)
    if (!nested) return
    event.preventDefault()
    nested.contentDOM.dispatchEvent(new MouseEvent('mousedown', event))
  }

  /** The main text taking focus ends the edit; a cell taking focus, from the keyboard, starts one. */
  readonly #focusIn = (event: FocusEvent): void => {
    if (event.target === this.#view.contentDOM) this.#close()
    else if (event.target === cellOf(event.target)) this.#open(cellOf(event.target))?.focus()
  }

  readonly #close = (): void => {
    const session = this.#session
    if (!session) return
    this.#session = null
    this.#editor.setInlineEditor(null)
    session.nested.destroy()
    delete session.cell.dataset['editing']
    const widget = owner.get(session.table)
    if (widget) renderInline(widget.textAt(positionOf(session.cell)), session.cell)
    placeOverlays(session.table)
  }

  constructor(view: EditorView, editor: Editor) {
    this.#view = view
    this.#editor = editor
    view.contentDOM.addEventListener('mousedown', this.#press)
    view.contentDOM.addEventListener('focusin', this.#focusIn)
    this.#stopWatchingMode = editor.on('modeChange', this.#close)
  }

  #open(cell: HTMLElement | null): EditorView | null {
    const table = cell?.closest<HTMLElement>('.folio-table')
    if (!cell || !table || !this.#editor.isEditable) return null
    this.#close()
    const at = positionOf(cell)
    const doc = owner.get(table)?.textAt(at) ?? ''
    const view = this.#view
    cell.replaceChildren()
    const nested = new EditorView({
      parent: cell,
      state: EditorState.create({
        doc,
        selection: { anchor: doc.length },
        extensions: [
          Prec.highest(
            EditorView.domEventHandlers({
              keydown: event => owner.get(table)?.keydown(event, view, table, at) ?? false,
            }),
          ),
          oneLine,
          EditorView.updateListener.of(update => {
            if (update.docChanged && update.transactions.every(tr => tr.annotation(fromTable) !== true)) {
              owner.get(table)?.writeCell(view, table, at, update.state.doc.toString())
            }
          }),
          this.#editor.inlineEditorExtensions(),
        ],
      }),
    })
    const session = { cell, table, nested }
    session.cell.dataset['editing'] = ''
    this.#session = session
    onTableGone(table, this.#close)
    this.#editor.setInlineEditor(nested)
    // On the table, the document's selection says truthfully where the cursor is.
    view.dispatch({ selection: { anchor: view.posAtDOM(table) } })
    placeOverlays(table)
    return nested
  }

  update(update: ViewUpdate): void {
    if (!update.state.facet(EditorView.editable)) this.#close()
  }

  destroy(): void {
    this.#view.contentDOM.removeEventListener('mousedown', this.#press)
    this.#view.contentDOM.removeEventListener('focusin', this.#focusIn)
    this.#stopWatchingMode()
    this.#close()
  }
}

/** Edit the cell in use with a nested editor. Needs `editor`, so it is not part of the widget. */
export const tableCellEditing = (editor: Editor): CodeMirrorExtension =>
  ViewPlugin.define(view => new CellEditing(view, editor))
