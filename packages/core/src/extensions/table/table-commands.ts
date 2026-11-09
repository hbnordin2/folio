import type { EditorState } from '@codemirror/state'
import type { Command } from '../../editor/types.ts'
import { ancestorAt } from '../../helpers/syntax.ts'
import {
  type Align,
  blankRow,
  insertAt,
  parseTable,
  removeAt,
  replaceAt,
  serializeTable,
  type TableFormatting,
  type TableModel,
} from './table-model.ts'
import {
  clearedColumn,
  clearedRow,
  type Direction,
  duplicatedColumn,
  duplicatedRow,
  movedColumn,
  movedRow,
} from './table-moves.ts'

/** A cell of the table at document position `table`; `row` -1 is the header. */
export interface TableCell {
  readonly table: number
  readonly row: number
  readonly column: number
}

const tableAt = (state: EditorState, pos: number): { from: number; to: number } | null => {
  const node = ancestorAt(state, pos, 'Table', 1)
  return node && { from: node.from, to: node.to }
}

/**
 * A command that rewrites the table at `cell.table` with `change`, deletes it when `change` gives
 * `null`, and cannot run when `change` gives `undefined`.
 */
const rewrite =
  (
    cell: TableCell,
    formatting: TableFormatting,
    change: (model: TableModel) => TableModel | null | undefined,
  ): Command =>
  ({ state, dispatch }) => {
    const range = tableAt(state, cell.table)
    if (!range) return false
    const next = change(parseTable(state.sliceDoc(range.from, range.to)))
    if (next === undefined) return false
    const insert = next ? serializeTable(next, formatting) : ''
    dispatch?.({ changes: { ...range, insert }, userEvent: 'input.table' })
    return true
  }

/** The table commands, each taking the cell it works on. */
type TableCommands = Readonly<
  Record<
    | 'addRowBefore'
    | 'addRowAfter'
    | 'addColumnBefore'
    | 'addColumnAfter'
    | 'deleteRow'
    | 'deleteColumn'
    | 'deleteTable'
    | 'duplicateRow'
    | 'duplicateColumn'
    | 'clearRow'
    | 'clearColumn',
    (cell: TableCell) => Command
  >
> & {
  readonly setColumnAlign: (cell: TableCell, align: Align) => Command
  readonly moveRow: (cell: TableCell, direction: Direction) => Command
  readonly moveColumn: (cell: TableCell, direction: Direction) => Command
}

/** The alignment of the cell's column, or `null` when it has no marker or no table is there. */
export const columnAlign = (state: EditorState, cell: TableCell): Align => {
  const range = tableAt(state, cell.table)
  return range ? (parseTable(state.sliceDoc(range.from, range.to)).align[cell.column] ?? null) : null
}

/** The table commands, which a menu runs on the cell it was opened over. */
export const tableCommands = (formatting: TableFormatting): TableCommands => ({
  addRowBefore: (cell: TableCell): Command => rewrite(cell, formatting, m => withRow(m, Math.max(0, cell.row))),
  addRowAfter: (cell: TableCell): Command => rewrite(cell, formatting, m => withRow(m, cell.row + 1)),
  addColumnBefore: (cell: TableCell): Command => rewrite(cell, formatting, m => withColumn(m, cell.column)),
  addColumnAfter: (cell: TableCell): Command => rewrite(cell, formatting, m => withColumn(m, cell.column + 1)),
  deleteRow: (cell: TableCell): Command =>
    rewrite(cell, formatting, m => {
      if (cell.row < 0) return m
      const rows = removeAt(m.rows, cell.row)
      return { ...m, rows: rows.length > 0 ? rows : [blankRow(m)] }
    }),
  deleteColumn: (cell: TableCell): Command =>
    rewrite(cell, formatting, m =>
      m.header.length <= 1
        ? null
        : {
            header: removeAt(m.header, cell.column),
            align: removeAt(m.align, cell.column),
            rows: m.rows.map(r => removeAt(r, cell.column)),
          },
    ),
  deleteTable: (cell: TableCell): Command => rewrite(cell, formatting, () => null),
  moveRow: (cell: TableCell, direction: Direction): Command =>
    rewrite(cell, formatting, m => movedRow(m, cell.row, direction)),
  moveColumn: (cell: TableCell, direction: Direction): Command =>
    rewrite(cell, formatting, m => movedColumn(m, cell.column, direction)),
  duplicateRow: (cell: TableCell): Command => rewrite(cell, formatting, m => duplicatedRow(m, cell.row)),
  duplicateColumn: (cell: TableCell): Command => rewrite(cell, formatting, m => duplicatedColumn(m, cell.column)),
  clearRow: (cell: TableCell): Command => rewrite(cell, formatting, m => clearedRow(m, cell.row)),
  clearColumn: (cell: TableCell): Command => rewrite(cell, formatting, m => clearedColumn(m, cell.column)),
  setColumnAlign: (cell: TableCell, align: Align): Command =>
    rewrite(cell, formatting, m => ({
      ...m,
      // Left is the default, so it is written as no marker at all.
      align: replaceAt(m.align, cell.column, align === 'left' ? null : align),
    })),
})

/** `m` with an empty body row inserted before body row `at`. */
const withRow = (m: TableModel, at: number): TableModel => ({ ...m, rows: insertAt(m.rows, at, blankRow(m)) })

const withColumn = (m: TableModel, at: number): TableModel => ({
  header: insertAt(m.header, at, ''),
  align: insertAt(m.align, at, null),
  rows: m.rows.map(r => insertAt(r, at, '')),
})
