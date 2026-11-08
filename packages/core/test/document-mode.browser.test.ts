import { EditorView } from '@codemirror/view'
import { defaultSlashItems, type Editor, type EditorOptions, StarterKit } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { focusAt, makeEditor, press, until } from './helpers.ts'

const inDocument = (content: string, options: EditorOptions = {}): Editor =>
  makeEditor(content, { mode: 'document', ...options })

/** Type `text` at the cursor through the editor's input handlers, as CodeMirror does for keystrokes. */
const typeChars = (editor: Editor, text: string): void => {
  for (const ch of text) {
    const view = editor.view
    const { from, to } = view.state.selection.main
    const handlers = view.state.facet(EditorView.inputHandler)
    const insert = () => view.state.update({ changes: { from, to, insert: ch }, selection: { anchor: from + 1 } })
    if (handlers.every(handler => !handler(view, from, to, ch, insert))) view.dispatch(insert())
  }
}

const key = (editor: Editor, name: string): void => {
  press(editor.view.contentDOM, name)
}

describe('document mode', () => {
  it('every default slash hint makes its block when typed', async () => {
    const hints = defaultSlashItems.flatMap(item => item.markdown ?? [])
    expect(hints).toStrictEqual(['#', '##', '###', '-', '1.', '- [ ]', '>'])
    for (const hint of hints) {
      const editor = inDocument('')
      await focusAt(editor, 0)
      typeChars(editor, `${hint} a`)
      expect(editor.getMarkdown()).toBe(`${hint} a`)
      expect(editor.getText()).toBe('a')
    }
  })

  it('editor.markdownShortcuts says what typed Markdown does', () => {
    expect(inDocument('').markdownShortcuts).toBe('blocks')
    expect(inDocument('', { documentMode: { markdownShortcuts: 'none' } }).markdownShortcuts).toBe('none')
    expect(makeEditor('', { documentMode: { markdownShortcuts: 'none' } }).markdownShortcuts).toBe('all')
  })

  it('never shows syntax, and switching modes changes no text', async () => {
    const doc = '# Title\n\nSome **bold** and [a link](https://a.dev).'
    const editor = inDocument(doc)
    await focusAt(editor, doc.indexOf('bold') + 2)
    expect(editor.view.contentDOM.textContent).not.toContain('*')
    expect(editor.view.contentDOM.textContent).not.toContain('#')
    expect(editor.view.contentDOM.textContent).not.toContain('](')
    for (const mode of ['live', 'source', 'document'] as const) {
      editor.setMode(mode)
      expect(editor.getMarkdown()).toBe(doc)
    }
  })

  it('the cursor passes hidden syntax in one step', async () => {
    const editor = inDocument('[docs](https://a.dev) next')
    await focusAt(editor, 5)
    await userEvent.keyboard('{ArrowRight}')
    await until(() => editor.state.selection.main.head !== 5)
    expect(editor.state.selection.main.head).toBe(21)
  })

  it('Backspace deletes the visible character before the cursor and keeps the formatting', async () => {
    const editor = inDocument('**bold**')
    await focusAt(editor, 8)
    key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('**bol**')
    for (let i = 0; i < 3; i++) key(editor, 'Backspace')
    expect(editor.getMarkdown()).toBe('')
  })

  it('typed text takes the formatting of the character before it', async () => {
    const editor = inDocument('**bold** text')
    await focusAt(editor, 8)
    typeChars(editor, 'er')
    expect(editor.getMarkdown()).toBe('**bolder** text')
    typeChars(editor, ' more')
    expect(editor.getText()).toBe('bolder more text')
    expect(editor.view.contentDOM.querySelector('.folio-strong')?.textContent).toContain('bolder')
  })

  it('a toggle with nothing selected applies to the next typed text, and writes nothing alone', async () => {
    const editor = inDocument('Hi ')
    await focusAt(editor, 3)
    key(editor, 'Mod-b')
    expect(editor.getMarkdown()).toBe('Hi ')
    typeChars(editor, 'there')
    expect(editor.getMarkdown()).toBe('Hi **there**')
    key(editor, 'Mod-b')
    typeChars(editor, '!')
    expect(editor.getMarkdown()).toBe('Hi **there**!')
    key(editor, 'Mod-b')
    editor.commands.setTextSelection(0)
    expect(editor.getMarkdown()).toBe('Hi **there**!')
  })

  it('typed asterisks stay asterisks, and a list marker still makes a list', async () => {
    const editor = inDocument('')
    await focusAt(editor, 0)
    typeChars(editor, '2 * 3 * 4')
    expect(editor.getText()).toBe('2 * 3 * 4')
    expect(editor.view.contentDOM.querySelector('.folio-em')).toBeNull()
    const list = inDocument('')
    await focusAt(list, 0)
    typeChars(list, '-')
    expect(list.getText()).toBe('-')
    typeChars(list, ' a')
    expect(list.getMarkdown()).toBe('- a')
    expect(list.isActive('bulletList')).toBe(true)
    const heading = inDocument('')
    await focusAt(heading, 0)
    typeChars(heading, '## Title')
    expect(heading.getMarkdown()).toBe('## Title')
  })

  it('Enter starts a paragraph, and Backspace unwinds a heading and then joins it', async () => {
    const editor = inDocument('One')
    await focusAt(editor, 3)
    key(editor, 'Enter')
    typeChars(editor, 'Two')
    expect(editor.getMarkdown()).toBe('One\n\nTwo')
    const heading = inDocument('Text\n\n## Title')
    await focusAt(heading, 9)
    key(heading, 'Backspace')
    expect(heading.getMarkdown()).toBe('Text\n\nTitle')
    key(heading, 'Backspace')
    expect(heading.getMarkdown()).toBe('TextTitle')
  })

  it('copy carries rendered HTML, reader text and Folio Markdown, and a Folio paste keeps it', async () => {
    const editor = inDocument('a **b** c')
    await focusAt(editor, 0)
    editor.commands.selectAll()
    const data = new DataTransfer()
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(data.getData('text/plain')).toBe('a b c')
    expect(data.getData('text/html')).toContain('folio-strong')
    const target = inDocument('')
    await focusAt(target, 0)
    target.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(target.getMarkdown()).toBe('a **b** c')
  })

  it('Mod-Alt-/ shows the Markdown of the block holding the cursor', async () => {
    const editor = inDocument('**bold** here\n\nother')
    await focusAt(editor, 3)
    key(editor, 'Mod-Alt-/')
    await until(() => editor.view.contentDOM.textContent.includes('**'))
    expect(editor.view.contentDOM.textContent).toContain('**bold** here')
    editor.commands.setTextSelection(editor.state.doc.length)
    await until(() => !editor.view.contentDOM.textContent.includes('**'))
    expect(editor.getMarkdown()).toBe('**bold** here\n\nother')
  })

  it('keystrokes reach the document-mode rules', async () => {
    const editor = inDocument('**bold**', { extensions: [StarterKit] })
    await focusAt(editor, 8)
    await userEvent.keyboard('er')
    expect(editor.getMarkdown()).toBe('**bolder**')
  })

  it('setOptions changes the shortcuts of a running editor', async () => {
    const editor = inDocument('')
    await focusAt(editor, 0)
    editor.setOptions({ documentMode: { markdownShortcuts: 'none' } })
    typeChars(editor, '- a')
    expect(editor.getText()).toBe('- a')
    expect(editor.getMarkdown()).toBe(String.raw`\- a`)
    editor.setMarkdown('')
    editor.setOptions({ documentMode: { markdownShortcuts: 'blocks' } })
    typeChars(editor, '- a')
    expect(editor.getMarkdown()).toBe('- a')
  })

  it('a typed backslash stays a backslash when punctuation follows it', async () => {
    const editor = inDocument('', { documentMode: { markdownShortcuts: 'none' } })
    await focusAt(editor, 0)
    typeChars(editor, String.raw`__\_`)
    expect(editor.getText()).toBe(String.raw`__\_`)
  })

  it('punctuation typed after four spaces of indent is written as typed', async () => {
    const editor = inDocument('', { documentMode: { markdownShortcuts: 'none' } })
    await focusAt(editor, 0)
    typeChars(editor, '    *')
    expect(editor.getMarkdown()).toBe('    *')
    expect(editor.getText()).toBe('    *')
  })

  it('with no shortcuts, any typed text is exactly what the reader sees', async () => {
    const editor = inDocument('', { documentMode: { markdownShortcuts: 'none' } })
    await focusAt(editor, 0)
    const chars = fc.constantFrom(...'ab 1*_~=#>-+.[]()<`!|\\:'.split(''))
    fc.assert(
      fc.property(fc.array(chars, { maxLength: 24 }), typed => {
        editor.setMarkdown('')
        editor.commands.setTextSelection(0)
        const text = typed.join('')
        typeChars(editor, text)
        expect(editor.getText()).toBe(text)
      }),
    )
  })

  it('formatting toggled while typing never changes the typed text', async () => {
    const editor = inDocument('', { documentMode: { markdownShortcuts: 'none' } })
    await focusAt(editor, 0)
    const step = fc.oneof(
      fc.constantFrom('a', 'b', ' ', '*', '1'),
      fc.constantFrom('Mod-b', 'Mod-i').map(shortcut => ({ shortcut })),
    )
    fc.assert(
      fc.property(fc.array(step, { maxLength: 20 }), steps => {
        editor.setMarkdown('')
        editor.commands.setTextSelection(0)
        let typed = ''
        for (const s of steps) {
          if (typeof s === 'string') {
            typeChars(editor, s)
            typed += s
          } else key(editor, s.shortcut)
        }
        expect(editor.getText()).toBe(typed)
      }),
    )
  })

  it('with every shortcut on, typed inline syntax formats', async () => {
    const editor = inDocument('', { documentMode: { markdownShortcuts: 'all' } })
    await focusAt(editor, 0)
    typeChars(editor, 'a **b** c')
    expect(editor.getMarkdown()).toBe('a **b** c')
    expect(editor.view.contentDOM.querySelector('.folio-strong')?.textContent).toBe('b')
  })
})
