import '@folio-editor/core/style.css'
import type { Editor, EditorOptions } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { cellAt, focusAt, indexIn, makeEditor, until } from './helpers.ts'

const ONE = (cell: string): string => `| a |\n| - |\n| ${cell} |`

const inUse = (editor: Editor): number => editor.view.contentDOM.querySelectorAll('[data-editing]').length

const inDocument = (content: string, options: EditorOptions = {}): Editor =>
  makeEditor(content, { mode: 'document', ...options })

/** The screen point of `text`'s character at `offset` in `cell`, from the text as drawn. */
const pointOf = (cell: HTMLElement, text: string, offset: number): { x: number; y: number } => {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const at = (node.textContent ?? '').indexOf(text)
    if (at !== -1) {
      const range = document.createRange()
      range.setStart(node, at + offset)
      range.setEnd(node, at + offset + 1)
      const rect = range.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    }
  }
  throw new Error(`"${text}" is not drawn in the cell`)
}

/** Click the middle of `text`'s character at `offset`, with the real pointer. */
const clickText = async (cell: HTMLElement, text: string, offset = 0): Promise<void> => {
  const point = pointOf(cell, text, offset)
  const box = cell.getBoundingClientRect()
  await userEvent.click(cell, { position: { x: point.x - box.left, y: point.y - box.top } })
}

const selectionIn = (editor: Editor): string => {
  const { state } = editor.inlineEditor ?? editor.view
  const { from, to } = state.selection.main
  return state.sliceDoc(from, to)
}

const selectAllInCell = (editor: Editor): void => {
  const nested = editor.inlineEditor
  if (!nested) throw new Error('no cell in use')
  nested.dispatch({ selection: { anchor: 0, head: nested.state.doc.length } })
}

/** A body cell holding `word`, in use and with `word` selected, under a paragraph. */
const selected = (word: string, mode: EditorOptions['mode'] = 'live'): Editor => {
  const editor = makeEditor(`other\n\n${ONE(word)}`, { mode })
  cellAt(editor).focus()
  selectAllInCell(editor)
  return editor
}

describe('how a cell in use looks', () => {
  it('document mode: a cell in use shows no syntax', async () => {
    const doc = ONE('**bold** x')
    const editor = inDocument(doc)
    const cell = cellAt(editor)
    await clickText(cell, 'x')
    expect(inUse(editor)).toBe(1)
    expect(cell.textContent).toBe('bold x')
    expect(cell.querySelector('.folio-strong')?.textContent).toBe('bold')
    expect(editor.getMarkdown()).toBe(doc)
  })

  it('live mode: a cell in use shows syntax at the cursor only', async () => {
    const editor = makeEditor(ONE('**bold** x'))
    const cell = cellAt(editor)
    await clickText(cell, 'x')
    expect(cell.textContent).toBe('bold x')
    await clickText(cell, 'bold', 1)
    expect(cell.textContent).toBe('**bold** x')
  })

  it("a cell's text is inline only", async () => {
    const editor = inDocument(`| a |\n| - |\n| # not a heading |\n| - not a list |`)
    for (const [row, text] of ['# not a heading', '- not a list'].entries()) {
      const cell = cellAt(editor, row)
      cell.focus()
      expect(cell.textContent).toBe(text)
      expect(cell.querySelector('.folio-heading, .folio-list-marker')).toBeNull()
    }
  })

  it('clicking a cell changes neither its font nor its box', async () => {
    const editor = inDocument(`| a | b |\n| - | - |\n| **bold** and *em* | other |`)
    const cell = cellAt(editor)
    const textLeft = (): number => pointOf(cell, 'bold', 0).x
    const before = cell.getBoundingClientRect()
    const left = textLeft()
    await clickText(cell, 'and')
    const after = cell.getBoundingClientRect()
    expect(after.width).toBeCloseTo(before.width, 0)
    expect(after.height).toBeCloseTo(before.height, 0)
    expect(textLeft()).toBeCloseTo(left, 0)
    const line = cell.querySelector('.cm-line')
    if (!line) throw new Error('no cell editor')
    expect(getComputedStyle(line).fontFamily).toBe(getComputedStyle(cellAt(editor, 0, 1)).fontFamily)
    expect(getComputedStyle(line).fontSize).toBe(getComputedStyle(cellAt(editor, 0, 1)).fontSize)
  })
})

describe('the pointer in a cell', () => {
  it('a click puts the caret where it landed', async () => {
    const editor = inDocument(ONE('window'))
    await clickText(cellAt(editor), 'window', 3)
    await userEvent.keyboard('X')
    expect(editor.getMarkdown()).toMatch(/winXdow|windXow/)
  })

  it('dragging selects, and a double press selects the word', async () => {
    const editor = inDocument(ONE('one two'))
    const cell = cellAt(editor)
    const from = pointOf(cell, 'one', 0)
    const to = pointOf(cell, 'one', 2)
    const init = { bubbles: true, cancelable: true, button: 0, detail: 1, clientY: from.y }
    cell.dispatchEvent(new MouseEvent('mousedown', { ...init, clientX: from.x - 4 }))
    document.dispatchEvent(new MouseEvent('mousemove', { ...init, buttons: 1, clientX: to.x + 4 }))
    document.dispatchEvent(new MouseEvent('mouseup', { ...init, clientX: to.x + 4 }))
    expect(selectionIn(editor)).toBe('one')

    const other = inDocument(ONE('one two'))
    const point = pointOf(cellAt(other), 'two', 1)
    const box = cellAt(other).getBoundingClientRect()
    await userEvent.dblClick(cellAt(other), { position: { x: point.x - box.left, y: point.y - box.top } })
    await until(() => selectionIn(other) === 'two')
  })
})

describe('editing writes the Markdown', () => {
  it('a space between words survives', async () => {
    const editor = inDocument(ONE('x'))
    cellAt(editor).focus()
    await userEvent.keyboard(' y z')
    expect(editor.getMarkdown()).toContain('| x y z |')
  })

  it('a pipe is escaped and a line break becomes a space', async () => {
    const editor = makeEditor(ONE('x'))
    const cell = cellAt(editor)
    cell.focus()
    selectAllInCell(editor)
    await userEvent.keyboard('a|b')
    const data = new DataTransfer()
    data.setData('text/plain', 'c\nd')
    editor.inlineEditor?.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    await until(() => editor.getMarkdown().includes(String.raw`a\|bc d`))
    expect(editor.getMarkdown().split('\n')).toHaveLength(3)
    expect(cell.textContent).toBe('a|bc d')
  })

  it('entering and leaving cells writes nothing', async () => {
    const doc = '|a|b|\n|-|-|\n|**1**|2|'
    const editor = inDocument(doc)
    for (const [row, column] of [
      [-1, 0],
      [-1, 1],
      [0, 0],
      [0, 1],
    ] as const) {
      cellAt(editor, row, column).focus()
      expect(inUse(editor)).toBe(1)
    }
    await userEvent.keyboard('{Escape}')
    expect(inUse(editor)).toBe(0)
    expect(editor.getMarkdown()).toBe(doc)
  })

  it('undo restores the cell and keeps the caret in it', async () => {
    const doc = ONE('abc')
    const editor = inDocument(doc)
    const cell = cellAt(editor)
    cell.focus()
    await userEvent.keyboard('x')
    expect(cell.textContent).toBe('abcx')
    await userEvent.keyboard('{ControlOrMeta>}z{/ControlOrMeta}')
    expect(editor.getMarkdown()).toBe(doc)
    expect(cell.textContent).toBe('abc')
    expect(cell.contains(document.activeElement)).toBe(true)
  })
})

describe('commands in a cell', () => {
  it("Mod-B formats the cell's selection only", async () => {
    const editor = selected('word', 'document')
    await userEvent.keyboard('{ControlOrMeta>}b{/ControlOrMeta}')
    expect(editor.getMarkdown()).toBe(`other\n\n| a        |\n| -------- |\n| **word** |`)
    expect(cellAt(editor).querySelector('.folio-strong')?.textContent).toBe('word')
    expect(editor.isActive('bold')).toBe(true)
  })

  it('a focus chain formats the cell and stays in it', () => {
    const editor = selected('word')
    const cell = cellAt(editor)
    editor.chain().focus().toggleItalic().run()
    expect(editor.getMarkdown()).toContain('| *word* |')
    expect(cell.contains(document.activeElement)).toBe(true)
  })

  it('a toggle with nothing selected applies to the next typed text', async () => {
    const editor = inDocument(ONE('x'))
    cellAt(editor).focus()
    await userEvent.keyboard(' ')
    editor.commands.toggleBold()
    await userEvent.keyboard('hi')
    expect(editor.getMarkdown()).toContain('x **hi** |')
  })

  it('block commands refuse in a cell', () => {
    const editor = selected('word')
    const doc = editor.getMarkdown()
    expect(editor.can().toggleHeading({ level: 1 })).toBe(false)
    expect(editor.can().toggleBulletList()).toBe(false)
    expect(editor.can().setHorizontalRule()).toBe(false)
    expect(editor.commands.toggleHeading({ level: 1 })).toBe(false)
    expect(editor.commands.toggleBulletList()).toBe(false)
    expect(editor.commands.setHorizontalRule()).toBe(false)
    expect(editor.getMarkdown()).toBe(doc)
  })

  it("table commands and isActive('table') work from a cell", () => {
    const editor = selected('word')
    expect(editor.isActive('table')).toBe(true)
    editor.commands.addRowAfter({ table: indexIn(editor, '| a'), row: 0, column: 0 })
    expect(editor.getMarkdown().split('\n')).toHaveLength(6)
  })
})

describe('moving and ending', () => {
  it('Tab moves to the next cell and leaves the last one drawn', async () => {
    const editor = inDocument('| a | b |\n| - | - |\n| **1** |  |')
    const first = cellAt(editor)
    first.focus()
    await userEvent.keyboard('x')
    await userEvent.keyboard('{Tab}')
    await userEvent.keyboard('y')
    expect(first.dataset['editing']).toBeUndefined()
    expect(first.querySelector('.folio-strong')?.textContent).toBe('1x')
    expect(cellAt(editor, 0, 1).textContent).toBe('y')
  })

  it('Escape leaves the table', async () => {
    const editor = inDocument(`${ONE('x')}\n\nafter`)
    cellAt(editor).focus()
    await userEvent.keyboard('{Escape}')
    expect(inUse(editor)).toBe(0)
    await until(() => editor.view.hasFocus)
    await userEvent.keyboard('z')
    expect(editor.getMarkdown()).toMatch(/\| x \|\n\nz?after|z/)
    expect(editor.getMarkdown().startsWith(ONE('x'))).toBe(true)
  })

  it('a read-only editor edits no cell', async () => {
    const doc = ONE('x')
    const editor = makeEditor(doc, { editable: false })
    await clickText(cellAt(editor), 'x')
    await userEvent.keyboard('y')
    expect(inUse(editor)).toBe(0)
    expect(editor.getMarkdown()).toBe(doc)
  })

  it("a link dialog's focus keeps the cell in use", () => {
    const editor = selected('word')
    const input = document.createElement('input')
    document.body.append(input)
    input.focus()
    expect(inUse(editor)).toBe(1)
    editor.commands.setLink({ href: 'https://a.dev' })
    expect(editor.getMarkdown()).toContain('| [word](https://a.dev) |')
  })

  it('one cell is in use at a time', async () => {
    const editor = makeEditor(`para\n\n| a | b |\n| - | - |\n| x | y |`)
    await clickText(cellAt(editor, 0, 0), 'x')
    expect(inUse(editor)).toBe(1)
    await clickText(cellAt(editor, 0, 1), 'y')
    expect(inUse(editor)).toBe(1)
    expect(cellAt(editor, 0, 1).dataset['editing']).toBe('')
    await focusAt(editor, 2)
    await until(() => inUse(editor) === 0)
    expect(editor.inlineEditor).toBeNull()
  })

  it('changing mode ends the edit and changes no text', () => {
    const doc = ONE('**x**')
    const editor = inDocument(doc)
    cellAt(editor).focus()
    editor.setMode('source')
    expect(inUse(editor)).toBe(0)
    expect(editor.inlineEditor).toBeNull()
    editor.setMode('live')
    expect(inUse(editor)).toBe(0)
    expect(editor.getMarkdown()).toBe(doc)
  })
})
