import { Extension } from '../../extension/extension.ts'
import { isInside } from '../../helpers/syntax.ts'
import { insertBlock } from '../../helpers/text-commands.ts'
import { tableCellEditing } from './table-cell-editor.ts'
import { type TableCell, tableCommands } from './table-commands.ts'
import { tableControls } from './table-controls.ts'
import { type Align, emptyTable, serializeTable, type TableFormatting } from './table-model.ts'
import type { Direction } from './table-moves.ts'
import { TableWidget } from './table-widget.ts'

export interface TableOptions {
  /** How an edit writes the table back. See `TableFormatting`. */
  readonly formatting: TableFormatting
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    table: {
      insertTable: (attributes?: { rows?: number; columns?: number }) => ReturnType
      /** Add a body row above the cell's row (the first row for a header cell). */
      addRowBefore: (cell: TableCell) => ReturnType
      addRowAfter: (cell: TableCell) => ReturnType
      addColumnBefore: (cell: TableCell) => ReturnType
      addColumnAfter: (cell: TableCell) => ReturnType
      /** Delete the cell's body row; the header row stays. */
      deleteRow: (cell: TableCell) => ReturnType
      /** Delete the cell's column, or the table when it is the last one. */
      deleteColumn: (cell: TableCell) => ReturnType
      deleteTable: (cell: TableCell) => ReturnType
      /** Align the cell's column. Left clears the column's marker, as left is the default. */
      setColumnAlign: (cell: TableCell, align: Align) => ReturnType
      /** Move the cell's body row among the body rows. The header row stays first. */
      moveRow: (cell: TableCell, direction: Direction) => ReturnType
      /** Move the cell's column, with its alignment. */
      moveColumn: (cell: TableCell, direction: Direction) => ReturnType
      /** Copy the cell's body row to just below it. */
      duplicateRow: (cell: TableCell) => ReturnType
      /** Copy the cell's column, with its alignment, to just after it. */
      duplicateColumn: (cell: TableCell) => ReturnType
      /** Empty every cell of the cell's row. */
      clearRow: (cell: TableCell) => ReturnType
      /** Empty every cell of the cell's column, its header included. */
      clearColumn: (cell: TableCell) => ReturnType
    }
  }
}

/** GFM tables, edited as a grid. Source mode shows the pipes. */
export const Table: Extension<TableOptions> = Extension.create<TableOptions>({
  name: 'table',
  addMeta: () => ({ table: { label: 'Table', icon: 'table', group: 'Insert' } }),
  addOptions: () => ({ formatting: 'aligned' }),
  addPreview() {
    const { formatting } = this.options
    return {
      Table: {
        block: true,
        handle: ctx => {
          ctx.skipChildren()
          ctx.replace(ctx.from, ctx.to, new TableWidget(ctx.text, formatting), { block: true })
        },
      },
    }
  },
  addCodeMirrorExtensions() {
    return [tableControls(this.editor), tableCellEditing(this.editor)]
  },
  addIsActive: () => ({ table: ({ editor }) => isInside(editor.state, 'Table') }),
  addCommands() {
    const { formatting } = this.options
    return {
      insertTable:
        ({ rows = 2, columns = 2 } = {}) =>
        props =>
          insertBlock(props, serializeTable(emptyTable(rows, columns), formatting), 2),
      ...tableCommands(formatting),
    }
  },
})
