/** A GFM table as data. Cells hold their Markdown with `\|` already unescaped. */
export type Align = 'left' | 'center' | 'right' | null

export interface TableModel {
  readonly header: string[]
  readonly align: Align[]
  readonly rows: string[][]
}

/**
 * `aligned` pads every column to one width, so the source reads as a grid; one edit can then
 * touch every row. `compact` writes single spaces, so an edit changes only its own row.
 */
export type TableFormatting = 'aligned' | 'compact'

/** Split one table row into cells, honouring `\|` escapes. */
const splitRow = (line: string): string[] => {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|') && !s.endsWith(String.raw`\|`)) s = s.slice(0, -1)
  const cells: string[] = []
  let current = ''
  for (let i = 0; i < s.length; i++) {
    const ch = s[i] ?? ''
    if (ch === '\\' && s[i + 1] === '|') {
      current += '|'
      i++
    } else if (ch === '|') {
      cells.push(current.trim())
      current = ''
    } else {
      current += ch
    }
  }
  cells.push(current.trim())
  return cells
}

const parseAlign = (marker: string): Align => {
  const left = marker.startsWith(':')
  const right = marker.endsWith(':')
  if (left && right) return 'center'
  if (right) return 'right'
  return left ? 'left' : null
}

export const parseTable = (source: string): TableModel => {
  const lines = source.split('\n').filter(l => l.trim() !== '')
  const header = splitRow(lines[0] ?? '')
  const width = header.length
  const delimiters = splitRow(lines[1] ?? '')
  return {
    header,
    align: Array.from({ length: width }, (_, i) => parseAlign(delimiters[i] ?? '')),
    rows: lines.slice(2).map(line => {
      const cells = splitRow(line)
      return Array.from({ length: width }, (_, i) => cells[i] ?? '')
    }),
  }
}

const escapeCell = (cell: string): string => cell.split('|').join(String.raw`\|`).replaceAll('\n', ' ')

const colonCount = (align: Align): number => {
  if (align === 'center') return 2
  return align === null ? 0 : 1
}

const delimiter = (align: Align, width: number): string => {
  const inner = '-'.repeat(Math.max(1, width - colonCount(align)))
  if (align === 'center') return `:${inner}:`
  if (align === 'left') return `:${inner}`
  if (align === 'right') return `${inner}:`
  return inner
}

const pad = (cell: string, width: number, align: Align): string => {
  const gap = width - cell.length
  if (gap <= 0) return cell
  if (align === 'right') return ' '.repeat(gap) + cell
  if (align === 'center') {
    const left = Math.floor(gap / 2)
    return ' '.repeat(left) + cell + ' '.repeat(gap - left)
  }
  return cell + ' '.repeat(gap)
}

/** GFM needs at least three dashes in a delimiter cell, so no column is narrower. */
const MIN_WIDTH = 3

export const serializeTable = (model: TableModel, formatting: TableFormatting = 'aligned'): string => {
  const rows = [model.header, ...model.rows].map(r => r.map(cell => escapeCell(cell)))
  const columns = model.header.length
  const widths = Array.from({ length: columns }, (_, c) =>
    formatting === 'aligned' ? Math.max(MIN_WIDTH, ...rows.map(r => r[c]?.length ?? 0)) : MIN_WIDTH,
  )
  const line = (cells: readonly string[]): string =>
    `| ${cells
      .map((cell, c) => (formatting === 'aligned' ? pad(cell, widths[c] ?? MIN_WIDTH, model.align[c] ?? null) : cell))
      .join(' | ')} |`
  const header = rows[0] ?? []
  const delim = `| ${widths.map((w, c) => delimiter(model.align[c] ?? null, w)).join(' | ')} |`
  return [line(header), delim, ...rows.slice(1).map(cells => line(cells))].join('\n')
}

/** A table of `rows` body rows and `columns` columns, with empty header cells. */
export const emptyTable = (rows: number, columns: number): TableModel => {
  return {
    header: Array.from({ length: columns }, () => ''),
    align: Array.from({ length: columns }, () => null),
    rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => '')),
  }
}

/** Row -1 is the header. */
export interface CellPosition {
  row: number
  column: number
}

export const replaceAt = <T>(list: readonly T[], index: number, value: T): T[] =>
  list.map((item, i) => (i === index ? value : item))

export const removeAt = <T>(list: readonly T[], index: number): T[] => list.filter((_, i) => i !== index)

/** `list` with `value` inserted before `index`. */
export const insertAt = <T>(list: readonly T[], index: number, value: T): T[] => [
  ...list.slice(0, index),
  value,
  ...list.slice(index),
]

export const blankRow = (model: TableModel): string[] => model.header.map(() => '')

export const cellText = (model: TableModel, { row, column }: CellPosition): string =>
  (row < 0 ? model.header[column] : model.rows[row]?.[column]) ?? ''

export const withCellText = (model: TableModel, { row, column }: CellPosition, text: string): TableModel => {
  if (row < 0) return { ...model, header: replaceAt(model.header, column, text) }
  const cells = model.rows[row]
  if (!cells) return model
  return { ...model, rows: replaceAt(model.rows, row, replaceAt(cells, column, text)) }
}
