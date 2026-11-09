import { blankRow, insertAt, replaceAt, type TableModel } from './table-model.ts'

/** Which way a row or column goes: towards the start of the table, or its end. */
export type Direction = -1 | 1

/** `list` with the items at `a` and `b` swapped, or `undefined` if either is not there. */
const swapped = <T>(list: readonly T[], a: number, b: number): T[] | undefined => {
  const first = list[a]
  const second = list[b]
  return first === undefined || second === undefined ? undefined : replaceAt(replaceAt(list, a, second), b, first)
}

const isHeader = (row: number): boolean => row < 0

/** `m` with body row `row` moved one place, or `undefined` past either end or for the header. */
export const movedRow = (m: TableModel, row: number, direction: Direction): TableModel | undefined => {
  if (isHeader(row)) return undefined
  const rows = swapped(m.rows, row, row + direction)
  return rows && { ...m, rows }
}

/** `m` with `column` moved one place, with its alignment, or `undefined` past either end. */
export const movedColumn = (m: TableModel, column: number, direction: Direction): TableModel | undefined => {
  const target = column + direction
  const header = swapped(m.header, column, target)
  const align = swapped(m.align, column, target)
  if (!header || !align) return undefined
  return { header, align, rows: m.rows.map(row => swapped(row, column, target) ?? row) }
}

/** `m` with a copy of body row `row` below it, or `undefined` for the header. */
export const duplicatedRow = (m: TableModel, row: number): TableModel | undefined => {
  const copy = m.rows[row]
  return copy && { ...m, rows: insertAt(m.rows, row + 1, copy) }
}

/** `m` with a copy of `column`, with its alignment, after it. */
export const duplicatedColumn = (m: TableModel, column: number): TableModel | undefined => {
  const at = column + 1
  const copied = <T>(list: readonly T[], blank: T): T[] => insertAt(list, at, list[column] ?? blank)
  return { header: copied(m.header, ''), align: copied(m.align, null), rows: m.rows.map(row => copied(row, '')) }
}

/** `m` with every cell of `row` emptied; a negative `row` is the header. */
export const clearedRow = (m: TableModel, row: number): TableModel =>
  isHeader(row) ? { ...m, header: blankRow(m) } : { ...m, rows: replaceAt(m.rows, row, blankRow(m)) }

/** `m` with every cell of `column` emptied, its header included. */
export const clearedColumn = (m: TableModel, column: number): TableModel => ({
  ...m,
  header: replaceAt(m.header, column, ''),
  rows: m.rows.map(row => replaceAt(row, column, '')),
})
