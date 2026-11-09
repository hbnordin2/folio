import '@folio-editor/core/style.css'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { focusAt, indexIn, makeEditor, typeChars, until } from './helpers.ts'

const checkbox = (): HTMLInputElement => {
  const box = document.querySelector<HTMLInputElement>('.folio-task-checkbox input')
  if (!box) throw new Error('no checkbox is drawn')
  return box
}

/** The tint over a moved block, while one is showing. */
const tint = (): HTMLElement | null => document.querySelector<HTMLElement>('.folio-block-moved:not([hidden])')

const mouseDownOn = (element: HTMLElement): void => {
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
}

describe('a task checkbox', () => {
  it('a toggled checkbox animates in place', () => {
    const editor = makeEditor('- [ ] a')
    const box = checkbox()
    expect(box.getAnimations()).toEqual([])
    mouseDownOn(box)
    expect(editor.getMarkdown()).toBe('- [x] a')
    expect(checkbox()).toBe(box)
    expect(box.getAnimations().length).toBeGreaterThan(0)
  })

  it('a click leaves the checkbox checked', async () => {
    const editor = makeEditor('- [ ] a')
    await userEvent.click(checkbox())
    expect(editor.getMarkdown()).toBe('- [x] a')
    expect(checkbox().checked).toBe(true)
  })

  it('a checkbox drawn checked does not animate', () => {
    makeEditor('- [x] a')
    const marker = checkbox().parentElement
    expect(marker?.getAnimations({ subtree: true })).toEqual([])
  })
})

describe('a moved block', () => {
  it('a moved block is tinted where it landed', async () => {
    const editor = makeEditor('a\n\nb')
    editor.commands.moveBlockDown(0)
    expect(editor.getMarkdown()).toBe('b\n\na')
    await until(() => tint() !== null)
    const line = editor.view.coordsAtPos(indexIn(editor, 'a'), 1)
    const box = tint()?.getBoundingClientRect()
    expect(box?.top).toBeLessThanOrEqual(line?.top ?? 0)
    expect(box?.bottom).toBeGreaterThanOrEqual(line?.bottom ?? 0)
  })

  it('a moved table is tinted', async () => {
    const editor = makeEditor('| a |\n| - |\n| b |\n\nc')
    editor.commands.moveBlockDown(0)
    expect(editor.getMarkdown()).toBe('c\n\n| a |\n| - |\n| b |')
    await until(() => tint() !== null)
    expect(tint()?.getBoundingClientRect().height).toBeGreaterThan(editor.view.defaultLineHeight)
  })

  it('the tint clears on the next action', async () => {
    const editor = makeEditor('a\n\nb')
    editor.commands.moveBlockDown(0)
    await until(() => tint() !== null)
    editor.commands.setTextSelection(0)
    await until(() => tint() === null)
    expect(editor.getMarkdown()).toBe('b\n\na')
  })

  it('typing does not tint', async () => {
    const editor = makeEditor('a\n\nb')
    await focusAt(editor, 1)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('ax\n\nb')
    expect(tint()).toBeNull()
  })
})

describe('typing', () => {
  it('typing starts no animation in the text', async () => {
    const editor = makeEditor('a')
    await focusAt(editor, 1)
    typeChars(editor, 'x')
    const running = editor.view.contentDOM
      .getAnimations({ subtree: true })
      .filter(({ effect }) => !(effect instanceof KeyframeEffect) || !effect.target?.closest('.folio-syntax'))
    expect(running).toEqual([])
  })
})
