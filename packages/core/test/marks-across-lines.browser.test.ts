import type { Editor } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

/** An editor holding `doc`, in document mode, with everything selected. */
const selectedAll = (doc: string): Editor => {
  const editor = makeEditor(doc, { mode: 'document' })
  editor.commands.selectAll()
  return editor
}

describe('a mark cutting another', () => {
  it('a selection that cuts through another mark takes it in', () => {
    const doc = 'has **no document model** besides'
    const editor = makeEditor(doc, { mode: 'document' })
    editor.commands.setTextSelection({ from: 0, to: doc.indexOf('document') + 4 })
    editor.commands.toggleItalic()
    expect(editor.getMarkdown()).toBe('*has **no document model*** besides')
    expect(editor.getText()).toBe('has no document model besides')
  })

  it('a selection cutting the other side takes it in too', () => {
    const doc = 'has **no document** model'
    const editor = makeEditor(doc, { mode: 'document' })
    editor.commands.setTextSelection({ from: doc.indexOf('document'), to: doc.length })
    editor.commands.toggleStrike()
    expect(editor.getMarkdown()).toBe('has ~~**no document** model~~')
  })

  it('a selection wholly inside another mark nests in it', () => {
    const doc = 'has **no document model** besides'
    const editor = makeEditor(doc, { mode: 'document' })
    editor.commands.setTextSelection({ from: doc.indexOf('document'), to: doc.indexOf(' model') })
    editor.commands.toggleItalic()
    expect(editor.getMarkdown()).toBe('has **no *document* model** besides')
  })
})

describe('a mark across lines', () => {
  it('two paragraphs are marked one by one, and unmarked', () => {
    const editor = selectedAll('one\n\ntwo')
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('**one**\n\n**two**')
    editor.commands.selectAll()
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('one\n\ntwo')
  })

  it('only the selected part of each line is marked', () => {
    const editor = makeEditor('one\n\ntwo', { mode: 'document' })
    editor.commands.setTextSelection({ from: 1, to: 7 })
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('o**ne**\n\n**tw**o')
  })

  it('block markers stay outside the mark', () => {
    const editor = selectedAll('# a\n\n- b\n- c\n\n> d')
    editor.commands.toggleItalic()
    expect(editor.getMarkdown()).toBe('# *a*\n\n- *b*\n- *c*\n\n> *d*')
  })

  it('a line already marked is left alone when others are not', () => {
    const editor = selectedAll('**one**\n\ntwo')
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('**one**\n\n**two**')
  })

  it('code, tables and rules are left alone', () => {
    const code = '```\nx\n```'
    const table = '| a |\n| - |\n| 1 |'
    const editor = selectedAll(`one\n\n${code}\n\n${table}\n\n---\n\ntwo`)
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe(`**one**\n\n${code}\n\n${table}\n\n---\n\n**two**`)
  })

  it("a callout's type stays outside the mark", () => {
    const editor = selectedAll('> [!note] Title\n> body')
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('> [!note] **Title**\n> **body**')
  })

  it('inline code is written on each line', () => {
    const editor = selectedAll('one\n\ntwo')
    editor.commands.toggleCode()
    expect(editor.getMarkdown()).toBe('`one`\n\n`two`')
  })

  it("one undo removes every line's mark", () => {
    const editor = selectedAll('one\n\ntwo')
    editor.commands.toggleBold()
    editor.commands.undo()
    expect(editor.getMarkdown()).toBe('one\n\ntwo')
  })

  it('one mark over a soft line break comes off as one', () => {
    const editor = selectedAll('**a\nb**')
    editor.commands.toggleBold()
    expect(editor.getMarkdown()).toBe('a\nb')
  })
})
