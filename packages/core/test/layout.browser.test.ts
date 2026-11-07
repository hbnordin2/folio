import '@folio-editor/core/style.css'
import type { Editor } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, until, visibleText } from './helpers.ts'

/** Where the character at `pos` starts on screen. */
const leftOf = (editor: Editor, pos: number): number => {
  const coords = editor.view.coordsAtPos(pos, 1)
  if (!coords) throw new Error(`position ${String(pos)} is not drawn`)
  return coords.left
}

/** The drawn height of the editor line that holds `pos`. */
const lineHeight = (editor: Editor, pos: number): number => {
  const { node } = editor.view.domAtPos(pos)
  const element = node instanceof Element ? node : node.parentElement
  const line = element?.closest('.cm-line')
  if (!line) throw new Error(`position ${String(pos)} is not in a line`)
  return line.getBoundingClientRect().height
}

/** Sub-pixel rounding differs between layouts, so positions are compared to half a pixel. */
const SAME = 0.5

describe('revealed syntax', () => {
  it('a revealed heading marker leaves the text in place', async () => {
    const editor = makeEditor('## Title\n\nparagraph')
    const title = indexIn(editor, 'Title')
    const before = leftOf(editor, title)
    await focusAt(editor, title + 2)
    await until(() => visibleText(editor).startsWith('## '))
    expect(Math.abs(leftOf(editor, title) - before)).toBeLessThan(SAME)
  })

  it('a revealed list marker leaves the text in place', async () => {
    const editor = makeEditor('- item\n\nparagraph')
    const item = indexIn(editor, 'item')
    const before = leftOf(editor, item)
    await focusAt(editor, item + 2)
    await until(() => visibleText(editor).startsWith('- '))
    expect(Math.abs(leftOf(editor, item) - before)).toBeLessThan(SAME)
  })
})

describe('gaps', () => {
  it('a blank line between blocks is a short gap', async () => {
    const editor = makeEditor('a\n\nb')
    await focusAt(editor, 0)
    expect(lineHeight(editor, 2)).toBeLessThan(lineHeight(editor, 0))
  })

  it('the blank line holding the cursor is full height', async () => {
    const editor = makeEditor('a\n\nb')
    await focusAt(editor, 2)
    await until(() => lineHeight(editor, 2) >= lineHeight(editor, 0))
    expect(lineHeight(editor, 2)).toBeCloseTo(lineHeight(editor, 0), 0)
  })
})

describe('list lines', () => {
  it('a nested item starts one level further in', () => {
    const editor = makeEditor('- a\n  - b')
    expect(leftOf(editor, indexIn(editor, 'b'))).toBeGreaterThan(leftOf(editor, indexIn(editor, 'a')) + 8)
  })

  it('a wrapped list line hangs under its text', () => {
    const words = Array.from({ length: 40 }, (_, i) => `word${String(i)}`).join(' ')
    const editor = makeEditor(`- ${words}`)
    editor.view.dom.style.width = '320px'
    editor.view.requestMeasure()
    const start = indexIn(editor, 'word0')
    const firstTop = editor.view.coordsAtPos(start, 1)?.top
    // The first character whose top is below the first line's is where the second visual line starts.
    let pos = start
    while (editor.view.coordsAtPos(pos, 1)?.top === firstTop) pos++
    expect(Math.abs(leftOf(editor, pos) - leftOf(editor, start))).toBeLessThan(SAME)
  })
})

describe('widgets', () => {
  it('a table reserves no space for its hover controls', () => {
    const editor = makeEditor('| a | b |\n| - | - |\n| 1 | 2 |')
    const table = editor.view.contentDOM.querySelector(':scope .folio-table table')
    const firstCell = editor.view.contentDOM.querySelector(':scope .folio-table-cell')
    if (!table || !firstCell) throw new Error('no table')
    expect(firstCell.getBoundingClientRect().top - table.getBoundingClientRect().top).toBeLessThan(2)
  })
})
