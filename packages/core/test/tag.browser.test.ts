import '@folio-editor/core/style.css'
import { type EditorOptions, StarterKit, Tag, TitleFirst } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, typeChars } from './helpers.ts'

const open = (content: string, options: EditorOptions = {}) =>
  makeEditor(content, { mode: 'document', extensions: [StarterKit, Tag], ...options })
const tags = (): (string | null)[] => [...document.querySelectorAll('.folio-tag')].map(t => t.textContent)

describe('recognising a tag', () => {
  it('a word after a space draws as a tag', () => {
    open('See #tag-one now')
    expect(tags()).toEqual(['#tag-one'])
  })

  it('a nested tag draws whole', () => {
    open('#a/b')
    expect(tags()).toEqual(['#a/b'])
  })

  it('a number stays text', () => {
    open('Issue #123')
    expect(tags()).toEqual([])
  })

  it('a hash after a letter stays text', () => {
    open('C# and x#y')
    expect(tags()).toEqual([])
  })

  it('a heading stays a heading', () => {
    const editor = open('# Title')
    expect(editor.view.contentDOM.querySelector('.folio-heading')).not.toBeNull()
    expect(tags()).toEqual([])
  })

  it('an escaped hash stays text', () => {
    open(String.raw`\#tag`)
    expect(tags()).toEqual([])
  })

  it('inside code a tag is text', () => {
    open('`#tag`')
    expect(tags()).toEqual([])
  })
})

describe('typing', () => {
  it('a tag typed at the start of a line is a tag', async () => {
    const editor = open('', { extensions: [StarterKit, Tag, TitleFirst] })
    await focusAt(editor, 0)
    typeChars(editor, '#tag')
    expect(editor.getMarkdown()).toBe('#tag')
    expect(tags()).toEqual(['#tag'])
  })

  it('a hash and a space still start a heading', async () => {
    const editor = open('')
    await focusAt(editor, 0)
    typeChars(editor, '# x')
    expect(editor.getMarkdown()).toBe('# x')
  })
})

describe('clicking', () => {
  it('clicking a tag emits its name', () => {
    const editor = open('#a/b')
    const seen: string[] = []
    editor.on('tag', ({ name }) => {
      seen.push(name)
    })
    document.querySelector('.folio-tag')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    expect(seen).toEqual(['a/b'])
  })
})
