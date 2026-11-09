import '@folio-editor/core/style.css'
import type { Editor } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, press, typeChars, until } from './helpers.ts'

const DOC = 'One[^1]\n\n[^1]: note'
const AFTER_REFERENCE = 'One[^1]'.length

const open = async (content: string, at: number): Promise<Editor> => {
  const editor = makeEditor(content, { mode: 'document' })
  await focusAt(editor, at)
  return editor
}

const key = (editor: Editor, name: string): void => {
  press(editor.view.contentDOM, name)
}

const head = (editor: Editor): number => editor.view.state.selection.main.head
const references = (): Element[] => [...document.querySelectorAll('.folio-footnote-ref')]
const numbers = (): Element[] => [...document.querySelectorAll('.folio-footnote-number')]
const mouseDownOn = (element: Element | undefined): void => {
  element?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
}
const text = (editor: Editor): string => editor.view.contentDOM.textContent

describe('drawing', () => {
  it('a reference and its note', () => {
    const editor = makeEditor('One[^a]\n\n[^a]: The note', { mode: 'document' })
    expect(references().map(r => r.textContent)).toEqual(['1'])
    expect(numbers().map(n => n.textContent)).toEqual(['1'])
    expect(text(editor)).toContain('The note')
    expect(text(editor)).not.toContain('[^a]')
  })

  it('numbers follow the references', () => {
    makeEditor('A[^z] B[^a]\n\n[^a]: first\n\n[^z]: second', { mode: 'document' })
    expect(references().map(r => r.textContent)).toEqual(['1', '2'])
    expect(numbers().map(n => n.textContent)).toEqual(['2', '1'])
  })

  it('a reference with no note is text', () => {
    const editor = makeEditor('One[^a]', { mode: 'document' })
    expect(text(editor)).toBe('One[^a]')
    expect(references()).toEqual([])
  })

  it('formatting in a note', () => {
    const editor = makeEditor('A[^1]\n\n[^1]: **bold** note', { mode: 'document' })
    expect(editor.view.contentDOM.querySelector('.folio-strong')?.textContent).toBe('bold')
    expect(text(editor)).not.toContain('*')
  })

  it('live mode reveals it', async () => {
    const editor = makeEditor('One[^a]\n\n[^a]: note', { mode: 'live' })
    await focusAt(editor, 5)
    await until(() => text(editor).includes('[^a]'))
    expect(references()).toEqual([])
  })

  it('a long document', () => {
    const lines = Array.from({ length: 4999 }, (_, i) => (i === 0 ? 'One[^1]' : 'text'))
    makeEditor([...lines, '', '[^1]: at the end'].join('\n'), { mode: 'document' })
    expect(references().map(r => r.textContent)).toEqual(['1'])
  })

  it('any document round-trips with footnotes', () => {
    const pieces = fc.constantFrom(
      'a',
      ' ',
      '[^',
      '[^1',
      ']',
      ':',
      ']:',
      '\n',
      '\n\n',
      ' '.repeat(4),
      '[^1]',
      '[^1]: x',
    )
    fc.assert(
      fc.property(fc.array(pieces, { maxLength: 24 }), parts => {
        const content = parts.join('')
        for (const mode of ['document', 'live'] as const) {
          const editor = makeEditor(content, { mode })
          expect(editor.getMarkdown()).toBe(content)
          editor.destroy()
        }
      }),
      { numRuns: 150 },
    )
  })
})

describe('adding', () => {
  it('the first footnote', async () => {
    const editor = await open('One', 3)
    expect(editor.commands.insertFootnote()).toBe(true)
    expect(editor.getMarkdown()).toBe('One[^1]\n\n[^1]: ')
    expect(head(editor)).toBe(editor.getMarkdown().length)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('One[^1]\n\n[^1]: x')
  })

  it('the next number', async () => {
    const editor = await open('A[^1] B[^3]\n\n[^1]: a\n\n[^3]: b', 1)
    editor.commands.insertFootnote()
    expect(editor.getMarkdown()).toContain('[^2]: ')
  })

  it('the shortcut adds a footnote', async () => {
    const editor = await open('One', 3)
    key(editor, 'Mod-Alt-f')
    expect(editor.getMarkdown()).toBe('One[^1]\n\n[^1]: ')
  })

  it('not inside code', async () => {
    const editor = await open('```\ncode\n```', 5)
    expect(editor.can().insertFootnote()).toBe(false)
  })
})

describe('in document mode', () => {
  it('deleting the reference', async () => {
    const editor = await open(DOC, AFTER_REFERENCE)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('One')
  })

  it('undo brings both back', async () => {
    const editor = await open(DOC, AFTER_REFERENCE)
    key(editor, 'Backspace')
    editor.commands.undo()
    expect(editor.getMarkdown()).toBe(DOC)
  })

  it('another reference keeps the note', async () => {
    const editor = await open('A[^1] B[^1]\n\n[^1]: note', 'A[^1]'.length)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A B[^1]\n\n[^1]: note')
  })

  it('cutting keeps the note', async () => {
    const editor = await open(DOC, 3)
    editor.commands.setTextSelection({ from: 3, to: AFTER_REFERENCE })
    const clipboardData = new DataTransfer()
    editor.view.contentDOM.dispatchEvent(new ClipboardEvent('cut', { clipboardData, bubbles: true, cancelable: true }))
    expect(editor.getMarkdown()).toBe('One\n\n[^1]: note')
  })

  it('backspace at the start of a note', async () => {
    const editor = await open(DOC, DOC.indexOf('note'))
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe(DOC)
  })

  it('enter in a note', async () => {
    const editor = await open(DOC, DOC.length)
    key(editor, 'Enter')
    expect(editor.getMarkdown()).toBe(DOC)
  })

  it('going to the note and back', async () => {
    const editor = await open(DOC, 0)
    mouseDownOn(references()[0])
    expect(head(editor)).toBe(DOC.indexOf('note'))
    mouseDownOn(numbers()[0])
    expect(head(editor)).toBe(AFTER_REFERENCE)
  })
})
