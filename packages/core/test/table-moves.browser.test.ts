import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

const TABLE = '| a | b |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |'
const HEADER = -1

const isDelimiter = (line: string): boolean => line.includes('-') && !/[^\s:|-]/.test(line)

/** The table's cells as `a b`, one string per row, the delimiter row left out. */
const rowsOf = (markdown: string): string[] =>
  markdown
    .split('\n')
    .filter(line => !isDelimiter(line))
    .map(line =>
      line
        .slice(1, -1)
        .split('|')
        .map(c => c.trim())
        .join(' '),
    )

const cell = (row: number, column: number) => ({ table: 0, row, column })

describe('moving', () => {
  it('moving a row down', () => {
    const editor = makeEditor(TABLE)
    expect(editor.commands.moveRow(cell(0, 0), 1)).toBe(true)
    expect(rowsOf(editor.getMarkdown())).toEqual(['a b', '3 4', '1 2'])
  })

  it('a first body row cannot move up', () => {
    expect(makeEditor(TABLE).can().moveRow(cell(0, 0), -1)).toBe(false)
  })

  it('the header row cannot move', () => {
    expect(makeEditor(TABLE).can().moveRow(cell(HEADER, 0), 1)).toBe(false)
  })

  it('moving a column carries its alignment', () => {
    const editor = makeEditor('| a | b |\n| :-: | - |\n| 1 | 2 |')
    expect(editor.commands.moveColumn(cell(0, 0), 1)).toBe(true)
    const markdown = editor.getMarkdown()
    expect(rowsOf(markdown)).toEqual(['b a', '2 1'])
    const delimiter = markdown.split('\n', 2)[1]?.slice(1, -1).split('|') ?? []
    expect(delimiter[0]).not.toContain(':')
    expect(delimiter[1]).toMatch(/:-+:/)
  })

  it('a last column cannot move right', () => {
    expect(makeEditor(TABLE).can().moveColumn(cell(0, 1), 1)).toBe(false)
  })
})

describe('duplicating', () => {
  it('duplicating a row', () => {
    const editor = makeEditor(TABLE)
    editor.commands.duplicateRow(cell(0, 0))
    expect(rowsOf(editor.getMarkdown())).toEqual(['a b', '1 2', '1 2', '3 4'])
  })

  it('duplicating a column', () => {
    const editor = makeEditor(TABLE)
    editor.commands.duplicateColumn(cell(0, 1))
    expect(rowsOf(editor.getMarkdown())).toEqual(['a b b', '1 2 2', '3 4 4'])
  })

  it('the header cannot be duplicated', () => {
    expect(makeEditor(TABLE).can().duplicateRow(cell(HEADER, 0))).toBe(false)
  })
})

describe('clearing', () => {
  it('clearing a row', () => {
    const editor = makeEditor(TABLE)
    editor.commands.clearRow(cell(0, 0))
    expect(rowsOf(editor.getMarkdown())).toEqual(['a b', ' ', '3 4'])
  })

  it('clearing a column', () => {
    const editor = makeEditor(TABLE)
    editor.commands.clearColumn(cell(0, 0))
    expect(rowsOf(editor.getMarkdown())).toEqual([' b', ' 2', ' 4'])
  })
})
