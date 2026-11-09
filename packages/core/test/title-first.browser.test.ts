import { type Editor, type EditorOptions, StarterKit, TitleFirst } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, press, typeChars } from './helpers.ts'

const titled = (content: string, options: EditorOptions = {}): Editor =>
  makeEditor(content, { mode: 'document', extensions: [StarterKit, TitleFirst], ...options })

/** What typing `text` into a new, empty title-first editor writes. */
const afterTyping = (text: string, options: EditorOptions = {}): string => {
  const editor = titled('', options)
  typeChars(editor, text)
  return editor.getMarkdown()
}

describe('TitleFirst', () => {
  it('a letter on an empty document starts a title', () => {
    const editor = titled('')
    typeChars(editor, 'Hello')
    expect(editor.getMarkdown()).toBe('# Hello')
    expect(editor.getText()).toBe('Hello')
  })

  it('other first characters stay as they are', () => {
    for (const typed of ['- a', '1. a', '> a', '# a', '/', '2024']) expect(afterTyping(typed)).toBe(typed)
  })

  it('only the empty document starts a title', async () => {
    const written = titled('a')
    await focusAt(written, 1)
    typeChars(written, 'b')
    expect(written.getMarkdown()).toBe('ab')
    const blankLine = titled('\n')
    await focusAt(blankLine, 0)
    typeChars(blankLine, 'b')
    expect(blankLine.getMarkdown()).toBe('b\n')
  })

  it('undo and Backspace leave a title', async () => {
    const undone = titled('')
    typeChars(undone, 'H')
    undone.commands.undo()
    expect(undone.getMarkdown()).toBe('')
    const heading = titled('# Hello')
    await focusAt(heading, 2)
    press(heading.view.contentDOM, 'Backspace')
    expect(heading.getMarkdown()).toBe('Hello')
  })

  it('the rule is off where typing stays literal', () => {
    expect(afterTyping('Hello', { documentMode: { markdownShortcuts: 'none' } })).toBe('Hello')
    expect(afterTyping('Hello', { mode: 'live' })).toBe('Hello')
    expect(afterTyping('Hello', { extensions: [StarterKit] })).toBe('Hello')
  })
})
