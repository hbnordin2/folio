import '@folio-editor/core/style.css'
import type { Editor } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { focusAt, makeEditor, press, typeChars } from './helpers.ts'

const open = async (content: string, at: number): Promise<Editor> => {
  const editor = makeEditor(content, { mode: 'document' })
  await focusAt(editor, at)
  return editor
}

const head = (editor: Editor): number => editor.view.state.selection.main.head

const lineOf = (editor: Editor): number => editor.view.state.doc.lineAt(head(editor)).number

/** Where the caret is across the page. */
const caretLeft = (editor: Editor): number => editor.view.coordsAtPos(head(editor), 1)?.left ?? Number.NaN

/** Where the line with `text` starts down the page. */
const topOf = (editor: Editor, text: string): number => {
  const line = [...editor.view.contentDOM.querySelectorAll('.cm-line')].find(l => l.textContent === text)
  if (!line) throw new Error(`no line reads "${text}"`)
  return line.getBoundingClientRect().top
}

const key = (editor: Editor, name: string): void => {
  press(editor.view.contentDOM, name)
}

/** Sub-pixel rounding differs between layouts. */
const SAME_HEIGHT = 0.5
/** One character's width, as a line's characters do not line up exactly between two lines. */
const SAME_COLUMN = 8

/** Whether the caret is on a break, other than one that ends the document. */
const onBreak = (editor: Editor): boolean => {
  const { doc } = editor.view.state
  const n = lineOf(editor)
  return n > 1 && n < doc.lines && doc.line(n).text.trim() === '' && doc.line(n - 1).text.trim() !== ''
}

/** A document of paragraphs, with up to two empty paragraphs between them. */
const paragraphs = fc
  .array(fc.tuple(fc.constantFrom('a', 'bc', 'hello world'), fc.integer({ min: 2, max: 4 })), {
    minLength: 1,
    maxLength: 4,
  })
  .map(parts => parts.map(([text, breaks], i) => (i === 0 ? text : `${'\n'.repeat(breaks)}${text}`)).join(''))

describe('the caret and breaks', () => {
  it('backspace on an empty paragraph after a break', async () => {
    const editor = await open('A\n\n\nB', 3)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\nB')
    expect(head(editor)).toBe(1)
  })

  it('backspace on an empty paragraph after another', async () => {
    const editor = await open('A\n\n\n\nB', 4)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\n\nB')
    expect(head(editor)).toBe(3)
  })

  it('backspace on the last empty paragraph', async () => {
    const editor = await open('A\n\n', 3)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A')
    expect(head(editor)).toBe(1)
  })

  it('Enter then Backspace restores the document', async () => {
    await fc.assert(
      fc.asyncProperty(paragraphs, fc.nat(), async (content, seed) => {
        const editor = makeEditor(content, { mode: 'document' })
        const { doc } = editor.view.state
        const texts = Array.from({ length: doc.lines }, (_, i) => doc.line(i + 1)).filter(l => l.text !== '')
        const at = texts[seed % texts.length]?.to ?? 0
        await focusAt(editor, at)
        key(editor, 'Enter')
        key(editor, 'Backspace')
        expect(editor.getMarkdown()).toBe(content)
        expect(head(editor)).toBe(at)
        editor.destroy()
      }),
      { numRuns: 60 },
    )
  })

  it('no key leaves the cursor on a break', async () => {
    const keys = fc.array(
      fc.constantFrom('Enter', 'Backspace', 'Delete', ' ', 'x', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'),
      {
        minLength: 1,
        maxLength: 14,
      },
    )
    await fc.assert(
      fc.asyncProperty(paragraphs, fc.nat(), keys, async (content, seed, sequence) => {
        const editor = makeEditor(content, { mode: 'document' })
        await focusAt(editor, seed % (content.length + 1))
        // A position inside a break is one the caret cannot be given by a person.
        if (onBreak(editor)) await focusAt(editor, head(editor) + 1)
        for (const name of sequence) {
          if (name === ' ' || name === 'x') typeChars(editor, name)
          else key(editor, name)
          expect(onBreak(editor), `after ${name} in ${JSON.stringify(editor.getMarkdown())}`).toBe(false)
        }
        editor.destroy()
      }),
      { numRuns: 100 },
    )
  })
})

describe('an empty paragraph holds its space', () => {
  it('typing on an empty paragraph moves nothing below', async () => {
    const editor = await open('A\n\n\nB', 3)
    const before = topOf(editor, 'B')
    typeChars(editor, 'x')
    expect(Math.abs(topOf(editor, 'B') - before)).toBeLessThan(SAME_HEIGHT)
  })

  it('a space moves nothing below', async () => {
    const editor = await open('A\n\n\nB', 3)
    const before = topOf(editor, 'B')
    typeChars(editor, ' ')
    expect(editor.getMarkdown()).toBe('A\n\n \nB')
    expect(Math.abs(topOf(editor, 'B') - before)).toBeLessThan(SAME_HEIGHT)
  })

  it('a document opened with blank lines is unchanged', () => {
    const editor = makeEditor('A\n\n\n\nB', { mode: 'document' })
    expect(editor.getMarkdown()).toBe('A\n\n\n\nB')
  })
})

describe('text and blank lines stay in balance', () => {
  it('typing and deleting a letter', async () => {
    const editor = await open('A\n\n\nB', 3)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('A\n\nx\n\nB')
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\n\nB')
    expect(head(editor)).toBe(3)
  })

  it('typing on the first of two empty paragraphs', async () => {
    const editor = await open('P\n\n\n\nQ', 3)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('P\n\nx\n\n\nQ')
  })

  it('typing on the last of two empty paragraphs', async () => {
    const editor = await open('P\n\n\n\nQ', 4)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('P\n\n\nx\n\nQ')
  })

  it('space then Backspace', async () => {
    const editor = await open('A\n\n\nB', 3)
    typeChars(editor, ' ')
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\n\nB')
  })

  it('space then a letter', async () => {
    const editor = await open('A\n\n\nB', 3)
    typeChars(editor, ' ')
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('A\n\n x\n\nB')
  })

  it('typing at the end of the document', async () => {
    const editor = await open('A\n\n', 3)
    typeChars(editor, 'x')
    expect(editor.getMarkdown()).toBe('A\n\nx')
  })

  it('deleting a selected paragraph', async () => {
    const editor = await open('A\n\nB\n\nC', 3)
    editor.commands.setTextSelection({ from: 3, to: 4 })
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\n\nC')
    expect(head(editor)).toBe(3)
  })

  it('pasting formatted text on an empty paragraph', async () => {
    const editor = await open('A\n\n\nB', 3)
    const clipboardData = new DataTransfer()
    clipboardData.setData('text/html', '<p><b>x</b></p>')
    clipboardData.setData('text/plain', 'x')
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }),
    )
    expect(editor.getMarkdown()).toBe('A\n\n**x**\n\nB')
  })
})

describe('Backspace and Delete beside an empty paragraph', () => {
  it('backspace with an empty paragraph above', async () => {
    const editor = await open('A\n\n\nB', 4)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('A\n\nB')
    expect(head(editor)).toBe(3)
  })

  it('delete with an empty paragraph below', async () => {
    const editor = await open('A\n\n\nB', 1)
    key(editor, 'Delete')
    expect(editor.getMarkdown()).toBe('A\n\nB')
    expect(head(editor)).toBe(1)
  })

  it('joining with no empty paragraph', async () => {
    const editor = await open('A\n\nB', 3)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('AB')
  })
})

describe('Up and Down across a break', () => {
  it('down across a break', async () => {
    const editor = await open('Hello world again\n\nAnother line here', 8)
    const left = caretLeft(editor)
    await userEvent.keyboard('{ArrowDown}')
    expect(lineOf(editor)).toBe(3)
    expect(Math.abs(caretLeft(editor) - left)).toBeLessThan(SAME_COLUMN)
  })

  it('up across a break', async () => {
    const editor = await open('Hello world again\n\nAnother line here', 27)
    const left = caretLeft(editor)
    await userEvent.keyboard('{ArrowUp}')
    expect(lineOf(editor)).toBe(1)
    expect(Math.abs(caretLeft(editor) - left)).toBeLessThan(SAME_COLUMN)
  })

  it('down through an empty paragraph', async () => {
    const editor = await open('Hello world\n\n\nHello world', 8)
    const left = caretLeft(editor)
    await userEvent.keyboard('{ArrowDown}')
    expect(lineOf(editor)).toBe(3)
    await userEvent.keyboard('{ArrowDown}')
    expect(lineOf(editor)).toBe(4)
    expect(Math.abs(caretLeft(editor) - left)).toBeLessThan(SAME_COLUMN)
  })

  it('extending the selection', async () => {
    const editor = await open('Hello world again\n\nAnother line here', 8)
    const left = caretLeft(editor)
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}')
    expect(editor.view.state.selection.main.anchor).toBe(8)
    expect(lineOf(editor)).toBe(3)
    expect(Math.abs(caretLeft(editor) - left)).toBeLessThan(SAME_COLUMN)
  })
})

describe('a blank line in a code block', () => {
  it('the caret reaches it', async () => {
    const editor = await open('```\none\n\ntwo\n```', 7)
    await userEvent.keyboard('{ArrowDown}')
    expect(lineOf(editor)).toBe(3)
  })

  it('drawn as a line', () => {
    const editor = makeEditor('```\none\n\ntwo\n```', { mode: 'document' })
    expect(editor.view.contentDOM.querySelector('.folio-gap, .folio-empty-paragraph')).toBeNull()
  })
})
