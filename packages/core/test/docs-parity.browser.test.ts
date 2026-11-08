import { undo } from '@codemirror/commands'
import { EditorView } from '@codemirror/view'
import {
  Autocorrect,
  type Editor,
  type EditorEvents,
  type EditorOptions,
  findState,
  StarterKit,
} from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, press } from './helpers.ts'

const inDocument = (content: string, options: EditorOptions = {}): Editor =>
  makeEditor(content, { mode: 'document', ...options })

const select = async (editor: Editor, anchor: number, head = anchor): Promise<void> => {
  await focusAt(editor, anchor)
  editor.view.dispatch({ selection: { anchor, head } })
}

const typeChars = (editor: Editor, text: string): void => {
  for (const ch of text) {
    const view = editor.view
    const { from, to } = view.state.selection.main
    const insert = () => view.state.update({ changes: { from, to, insert: ch }, selection: { anchor: from + 1 } })
    if (view.state.facet(EditorView.inputHandler).every(h => !h(view, from, to, ch, insert))) view.dispatch(insert())
  }
}

const key = (editor: Editor, name: string): void => {
  press(editor.view.contentDOM, name)
}

describe('Docs parity: fixes', () => {
  it('select all and type leaves no empty formatting', async () => {
    const editor = inDocument('# A\n\nb **c**')
    await select(editor, 0, editor.state.doc.length)
    typeChars(editor, 'z')
    expect(editor.getMarkdown()).toBe('# z')
  })

  it('bold over partly bold text makes the whole selection bold once, and again removes it', async () => {
    const editor = inDocument('a **b** c')
    await select(editor, 0, 9)
    key(editor, 'Mod-b')
    expect(editor.getMarkdown()).toBe('**a b c**')
    key(editor, 'Mod-b')
    expect(editor.getMarkdown()).toBe('a b c')
  })

  it('unbolding part of a bold run splits it, and spaces at the selection edge stay outside', async () => {
    const editor = makeEditor('**one two three**')
    await select(editor, 6, 9)
    key(editor, 'Mod-b')
    expect(editor.getMarkdown()).toBe('**one** two **three**')
    const spaced = makeEditor('say hello there')
    await select(spaced, 4, 10)
    key(spaced, 'Mod-b')
    expect(spaced.getMarkdown()).toBe('say **hello** there')
  })

  it('a toggle inside a word formats the word', async () => {
    const editor = inDocument('hello world')
    await select(editor, 2)
    key(editor, 'Mod-i')
    expect(editor.getMarkdown()).toBe('*hello* world')
    expect(editor.state.selection.main.head).toBe(3)
  })

  it('Enter and Backspace on an empty list item end the list', async () => {
    const editor = inDocument('- a\n- ')
    await select(editor, 6)
    key(editor, 'Enter')
    expect(editor.getMarkdown()).toBe('- a\n\n')
    typeChars(editor, 'p')
    expect(editor.getMarkdown()).toBe('- a\n\np')
    const back = inDocument('- a\n- ')
    await select(back, 6)
    key(back, 'Backspace')
    expect(back.getMarkdown()).toBe('- a\n\n')
  })

  it('Mod-K asks for the link dialog, and writes nothing itself', async () => {
    const asked: EditorEvents['linkEditor'][] = []
    const editor = inDocument('see word and [docs](https://a.dev)', {
      onLinkEditor: event => {
        asked.push(event)
      },
    })
    await select(editor, 4, 8)
    key(editor, 'Mod-k')
    await select(editor, 15)
    key(editor, 'Mod-k')
    expect(asked.map(({ from, to, href }) => ({ from, to, href }))).toEqual([
      { from: 4, to: 8, href: '' },
      { from: 13, to: 34, href: 'https://a.dev' },
    ])
    expect(editor.getMarkdown()).toBe('see word and [docs](https://a.dev)')
  })

  it('undo takes typed text back a word at a time', async () => {
    const editor = inDocument('')
    await select(editor, 0)
    typeChars(editor, 'one two three')
    undo(editor.view)
    expect(editor.getMarkdown()).toBe('one two ')
    undo(editor.view)
    expect(editor.getMarkdown()).toBe('one ')
  })
})

describe('Docs parity: shortcuts', () => {
  it(String.raw`Mod-\ clears formatting in the selection, splitting what reaches outside, and keeps links`, async () => {
    const editor = inDocument('a **b** *c* [d](https://d.dev)')
    await select(editor, 0, editor.state.doc.length)
    key(editor, 'Mod-\\')
    expect(editor.getMarkdown()).toBe('a b c [d](https://d.dev)')
    const partial = inDocument('**one two three**')
    await select(partial, 6, 9)
    key(partial, 'Mod-\\')
    expect(partial.getMarkdown()).toBe('**one** two **three**')
  })

  it('Mod-] and Mod-[ indent and outdent list items, and Alt+Shift+5 strikes through', async () => {
    const editor = inDocument('- a\n- b')
    await select(editor, 7)
    key(editor, 'Mod-]')
    expect(editor.getMarkdown()).toBe('- a\n  - b')
    key(editor, 'Mod-[')
    expect(editor.getMarkdown()).toBe('- a\n- b')
    const strike = inDocument('word')
    await select(strike, 0, 4)
    key(strike, 'Alt-Shift-5')
    expect(strike.getMarkdown()).toBe('~~word~~')
  })

  it('Mod-/ and Mod-Shift-C ask for the shortcut and word count dialogs', async () => {
    const asked: string[] = []
    const editor = inDocument('text', {
      onDialog: ({ name }) => {
        asked.push(name)
      },
    })
    await select(editor, 2)
    key(editor, 'Mod-/')
    key(editor, 'Mod-Shift-c')
    expect(asked).toEqual(['shortcuts', 'wordCount'])
    expect(editor.getMeta('shortcuts')).toMatchObject({ label: 'Keyboard shortcuts', shortcut: 'Mod-/' })
  })

  it('a plain-text paste stays literal', async () => {
    const editor = inDocument('')
    await select(editor, 0)
    const data = new DataTransfer()
    data.setData('text/plain', 'a **b** # c')
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(editor.getText()).toBe('a **b** # c')
  })
})

describe('Docs parity: find and replace', () => {
  it('finds the text the reader sees, across formatting and not in addresses', () => {
    const editor = inDocument('**bo**ld and [bold](https://bold.example)')
    editor.commands.findText('bold')
    const { matches, current } = findState(editor.state)
    expect(matches).toEqual([
      { from: 2, to: 8 },
      { from: 14, to: 18 },
    ])
    expect(current).toBe(0)
    editor.commands.findNext()
    expect(findState(editor.state).current).toBe(1)
    editor.commands.findNext()
    expect(findState(editor.state).current).toBe(0)
    editor.commands.findPrevious()
    expect(editor.state.sliceDoc(editor.state.selection.main.from, editor.state.selection.main.to)).toBe('bold')
  })

  it('replaces as typed text, keeping it literal, and replaces all', async () => {
    const editor = inDocument('cat and cat and Cat')
    await select(editor, 0)
    editor.commands.findText('cat')
    expect(findState(editor.state).matches).toHaveLength(3)
    editor.commands.replace('*dog*')
    expect(editor.getText()).toBe('*dog* and cat and Cat')
    editor.commands.findText('cat', { caseSensitive: true })
    editor.commands.replaceAll('bird')
    expect(editor.getText()).toBe('*dog* and bird and Cat')
    editor.commands.clearFind()
    expect(findState(editor.state).matches).toEqual([])
  })
})

describe('Docs parity: automatic substitutions', () => {
  it('curls quotes, makes dashes and ellipses, and one undo brings back what was typed', async () => {
    const editor = inDocument('', { extensions: [StarterKit, Autocorrect] })
    await select(editor, 0)
    typeChars(editor, '"Hi" -- it\'s...')
    expect(editor.getMarkdown()).toBe('\u{201C}Hi\u{201D} \u{2013} it\u{2019}s\u{2026}')
    undo(editor.view)
    expect(editor.getMarkdown()).toBe('\u{201C}Hi\u{201D} \u{2013} it\u{2019}s...')
  })

  it('substitutes nothing in code, and only in document mode by default', async () => {
    const editor = inDocument('`x`', { extensions: [StarterKit, Autocorrect] })
    await select(editor, 2)
    typeChars(editor, '...')
    expect(editor.getMarkdown()).toBe('`x...`')
    const live = makeEditor('', { extensions: [StarterKit, Autocorrect] })
    await select(live, 0)
    typeChars(live, '(c)')
    expect(live.getMarkdown()).toBe('(c)')
  })
})

describe('Docs parity: tables', () => {
  it('inserts and deletes rows and columns, and deleting the last column deletes the table', () => {
    const editor = makeEditor('| a | b |\n| --- | --- |\n| 1 | 2 |', {
      extensions: [StarterKit.configure({ table: { formatting: 'compact' } })],
    })
    const cell = { table: 0, row: 0, column: 0 }
    editor.commands.addRowAfter(cell)
    expect(editor.getMarkdown()).toBe('| a | b |\n| --- | --- |\n| 1 | 2 |\n|  |  |')
    editor.commands.addColumnBefore(cell)
    expect(editor.getMarkdown().split('\n', 1)[0]).toBe('|  | a | b |')
    editor.commands.deleteRow({ table: 0, row: 1, column: 0 })
    editor.commands.deleteColumn(cell)
    expect(editor.getMarkdown()).toBe('| a | b |\n| --- | --- |\n| 1 | 2 |')
    editor.commands.deleteColumn(cell)
    editor.commands.deleteColumn(cell)
    expect(editor.getMarkdown()).toBe('')
  })
})
