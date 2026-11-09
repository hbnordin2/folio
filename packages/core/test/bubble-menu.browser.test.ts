import { BubbleMenu, type Editor, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { cellAt, focusAt, indexIn, makeEditor, until } from './helpers.ts'

const withMenu = async (content: string): Promise<{ editor: Editor; menu: HTMLElement }> => {
  const menu = document.createElement('div')
  menu.textContent = 'menu'
  const editor = makeEditor(content, { extensions: [StarterKit, BubbleMenu.configure({ element: menu })] })
  document.body.append(menu)
  await focusAt(editor, 0)
  return { editor, menu }
}

const isOpen = (menu: HTMLElement): boolean => menu.dataset['state'] === 'open'

/** Let CodeMirror finish a measure cycle, so a menu that was going to change has changed. */
const measured = async (editor: Editor): Promise<void> => {
  let done = false
  editor.view.requestMeasure({
    read: () => null,
    write: () => {
      done = true
    },
  })
  await until(() => done)
}

const pointAt = (editor: Editor, pos: number): { clientX: number; clientY: number } => {
  const box = editor.view.coordsAtPos(pos, 1)
  if (!box) throw new Error('no box')
  return { clientX: box.left, clientY: (box.top + box.bottom) / 2 }
}

const mouse = (type: string, at: { clientX: number; clientY: number }): MouseEvent =>
  new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: 1, detail: 1, ...at })

describe('a bubble menu', () => {
  it('a bubble menu shows on release, not while dragging', async () => {
    const { editor, menu } = await withMenu('hello world')
    const end = pointAt(editor, indexIn(editor, 'world') + 4)
    editor.view.contentDOM.dispatchEvent(mouse('mousedown', pointAt(editor, 0)))
    document.dispatchEvent(mouse('mousemove', end))
    expect(editor.state.selection.main.empty).toBe(false)
    await measured(editor)
    expect(isOpen(menu)).toBe(false)
    document.dispatchEvent(mouse('mouseup', end))
    await until(() => isOpen(menu))
  })

  it('a selection made without the pointer shows at once', async () => {
    const { editor, menu } = await withMenu('hello world')
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}')
    expect(editor.state.selection.main.empty).toBe(false)
    await until(() => isOpen(menu))
    editor.commands.setTextSelection(3)
    await until(() => !isOpen(menu))
    editor.commands.setTextSelection({ from: 0, to: 5 })
    await until(() => isOpen(menu))
  })

  it('a bubble menu follows the selection in a table cell', async () => {
    const { editor, menu } = await withMenu('| a |\n| - |\n| word |')
    const cell = cellAt(editor)
    cell.focus()
    const nested = editor.inlineEditor
    if (!nested) throw new Error('no cell in use')
    nested.dispatch({ selection: { anchor: 0, head: 4 } })
    await until(() => isOpen(menu))
    const box = cell.getBoundingClientRect()
    await until(() => menu.getBoundingClientRect().bottom <= box.bottom)
    nested.dispatch({ selection: { anchor: 2 } })
    await until(() => !isOpen(menu))
    expect(editor.getMarkdown()).toContain('word')
  })
})

const centreOf = (rect: DOMRect): number => rect.left + rect.width / 2

const menuOver = async (content: string, selection: { from: number; to: number }): Promise<HTMLElement> => {
  const element = document.createElement('div')
  element.textContent = 'toolbar'
  element.style.width = '120px'
  document.body.append(element)
  const editor = makeEditor(content, { extensions: [StarterKit, BubbleMenu.configure({ element })] })
  await focusAt(editor, selection.from)
  editor.commands.setTextSelection(selection)
  await until(() => element.dataset['state'] === 'open' && element.style.visibility === 'visible')
  return element
}

describe('centring over a selection of several lines', () => {
  const WRAPPED = 'word '.repeat(60).trim()
  /** Within this many pixels counts as centred: the menu's own position is rounded. */
  const CENTRED = 2

  it('the menu is centred over a paragraph that wraps', async () => {
    const element = await menuOver(`${WRAPPED}\n\nnext`, { from: 0, to: WRAPPED.length })
    const line = document.querySelector('.cm-line')?.getBoundingClientRect()
    if (!line) throw new Error('no line')
    await until(() => Math.abs(centreOf(element.getBoundingClientRect()) - centreOf(line)) < CENTRED)
    expect(Math.abs(centreOf(element.getBoundingClientRect()) - centreOf(line))).toBeLessThan(CENTRED)
  })

  it('the menu is centred over the widest of several short lines', async () => {
    const content = 'short\nmuch longer line of text\ntiny'
    const element = await menuOver(content, { from: 0, to: content.length })
    const lines = [...document.querySelectorAll('.cm-line')]
    const text = document.createRange()
    const widest = lines[1]
    if (!widest) throw new Error('no line')
    text.selectNodeContents(widest)
    const expected = centreOf(text.getBoundingClientRect())
    await until(() => Math.abs(centreOf(element.getBoundingClientRect()) - expected) < CENTRED)
    expect(Math.abs(centreOf(element.getBoundingClientRect()) - expected)).toBeLessThan(CENTRED)
  })
})
