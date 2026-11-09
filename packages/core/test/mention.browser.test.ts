import '@folio-editor/core/style.css'
import { type EditorOptions, Mention, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, press, until } from './helpers.ts'

const open = (content: string, options: EditorOptions = {}) =>
  makeEditor(content, { mode: 'document', extensions: [StarterKit, Mention], ...options })
const chips = (): (string | null)[] => [...document.querySelectorAll('.folio-mention')].map(c => c.textContent)

describe('a mention draws as a chip', () => {
  it('a name draws as a chip', () => {
    const editor = open('See [[Ada Lovelace]]')
    expect(chips()).toEqual(['@Ada Lovelace'])
    expect(editor.view.contentDOM.textContent).not.toContain('[')
    expect(editor.getMarkdown()).toBe('See [[Ada Lovelace]]')
  })

  it('a label draws in place of its target', () => {
    open('[[ada|Ada L.]]')
    expect(chips()).toEqual(['@Ada L.'])
  })

  it('single brackets stay a link', () => {
    open('[a](b) [c]')
    expect(chips()).toEqual([])
  })

  it('live mode reveals the syntax', async () => {
    const editor = open('[[Ada]]', { mode: 'live' })
    await focusAt(editor, 3)
    await until(() => editor.view.contentDOM.textContent.includes('[[Ada]]'))
    expect(chips()).toEqual([])
  })

  it('backspace removes a chip whole', async () => {
    const editor = open('A [[Ada]]')
    await focusAt(editor, editor.getMarkdown().length)
    press(editor.view.contentDOM, 'Backspace')
    expect(editor.getMarkdown()).toBe('A ')
  })

  it('inside code a mention is text', () => {
    open('`[[Ada]]`')
    expect(chips()).toEqual([])
  })
})

describe('a host learns of a click', () => {
  it('clicking a chip emits the name', () => {
    const editor = open('[[Ada|A]]')
    const seen: string[] = []
    editor.on('mention', ({ name }) => {
      seen.push(name)
    })
    document
      .querySelector('.folio-mention')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    expect(seen).toEqual(['Ada'])
    expect(editor.getMarkdown()).toBe('[[Ada|A]]')
  })
})
