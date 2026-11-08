import { ViewPlugin } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import type { EditorMode } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { type FeatureNode, featureAt } from '../extension/fields.ts'
import { ancestorAt } from '../helpers/syntax.ts'

/** A table cell under the pointer: the table's position and the cell, row -1 being the header. */
export interface ContextCell {
  readonly table: number
  readonly row: number
  readonly column: number
}

/** What is under a right-click: where to draw the menu, and what the menu should offer. */
export interface ContextMenuProps {
  readonly editor: Editor
  /** The pointer, in viewport pixels. */
  readonly x: number
  readonly y: number
  /** The innermost feature at the click, with its fields, such as a link and its `href`. */
  readonly node: FeatureNode | null
  /** Whether the selection is empty after the click. */
  readonly empty: boolean
  readonly cell: ContextCell | null
  readonly inList: boolean
}

export interface ContextMenuOptions {
  /** The modes the menu replaces the browser's in. Default document mode only. */
  readonly modes: readonly EditorMode[]
}

const cellOf = (editor: Editor, target: Element): ContextCell | null => {
  const cell = target.closest<HTMLElement>('.folio-table-cell')
  const table = cell?.closest('.folio-table')
  if (!cell || !table) return null
  return {
    table: editor.view.posAtDOM(table),
    row: Number(cell.dataset['row']),
    column: Number(cell.dataset['column']),
  }
}

/**
 * Google Docs' right-click: it moves the cursor to the click unless the click is in the
 * selection, and emits `contextMenu` with what is under the pointer, for a UI to draw its menu.
 * Shift+right-click keeps the browser's menu, and with it the spelling suggestions.
 */
export const ContextMenu: Extension<ContextMenuOptions> = Extension.create<ContextMenuOptions>({
  name: 'contextMenu',
  addOptions: () => ({ modes: ['document'] }),
  addCodeMirrorExtensions() {
    const { editor, options } = this
    return [
      // A native listener, because CodeMirror leaves events inside widgets, such as a table, alone.
      ViewPlugin.define(view => {
        const open = (event: MouseEvent): void => {
          if (event.shiftKey || !options.modes.includes(editor.mode) || !editor.listens('contextMenu')) return
          if (!(event.target instanceof Element)) return
          event.preventDefault()
          const cell = cellOf(editor, event.target)
          const widget = event.target.closest(
            '.folio-node-view, .folio-image, .folio-media, .folio-audio, .folio-video, .folio-table',
          )
          const pos = widget ? view.posAtDOM(widget) : view.posAtCoords({ x: event.clientX, y: event.clientY }, false)
          const sel = view.state.selection.main
          if (!cell && (sel.empty || pos < sel.from || pos > sel.to)) {
            view.focus()
            view.dispatch({ selection: { anchor: pos } })
          }
          const state = view.state
          editor.emit('contextMenu', {
            editor,
            x: event.clientX,
            y: event.clientY,
            node: featureAt(state, editor.extensionManager.syntaxNodes, pos),
            empty: state.selection.main.empty,
            cell,
            inList: ancestorAt(state, pos, 'ListItem', -1) !== null,
          })
        }
        view.contentDOM.addEventListener('contextmenu', open)
        return {
          destroy: () => {
            view.contentDOM.removeEventListener('contextmenu', open)
          },
        }
      }),
    ]
  },
})
