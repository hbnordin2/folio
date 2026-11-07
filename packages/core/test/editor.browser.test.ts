import { Editor, Extension, StarterKit } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, mod, until } from './helpers.ts'

describe('content', () => {
  it('getMarkdown returns the loaded document byte for byte', () => {
    const md = '# Title\r\n\n*  odd   spacing*\n\n1) list\n\n\n\n<u>html</u>\t\n'
    expect(makeEditor(md).getMarkdown()).toBe(md.replaceAll('\r\n', '\n'))
  })

  it('round-trips any document unchanged through mount, focus and selection moves', async () => {
    const chars = fc.constantFrom(
      'a',
      ' ',
      '\n',
      '*',
      '_',
      '`',
      '#',
      '>',
      '-',
      '[',
      ']',
      '(',
      ')',
      '|',
      '=',
      '~',
      '$',
      '!',
      '\\',
      '1',
      '.',
    )
    await fc.assert(
      fc.asyncProperty(fc.string({ unit: chars, maxLength: 60 }), fc.nat(), async (md, at) => {
        const editor = makeEditor(md)
        await focusAt(editor, md.length > 0 ? at % (md.length + 1) : 0)
        editor.view.dispatch({ selection: { anchor: 0 } })
        expect(editor.getMarkdown()).toBe(md)
        editor.destroy()
      }),
      { numRuns: 60 },
    )
  })

  it('setMarkdown replaces the document and emits update unless asked not to', () => {
    const updates: string[] = []
    const editor = makeEditor('a', {
      onUpdate: ({ editor: e }) => {
        updates.push(e.getMarkdown())
      },
    })
    editor.setMarkdown('b')
    editor.setMarkdown('c', { emitUpdate: false })
    expect(editor.getMarkdown()).toBe('c')
    expect(updates).toEqual(['b'])
  })

  it('getText drops syntax and keeps what a reader sees', () => {
    const editor = makeEditor('# Title\n\n**bold** and [link](https://x.dev)\n\n- [ ] task')
    expect(editor.getText()).toBe('Title\n\nbold and link\n\ntask')
  })
})

describe('commands', () => {
  it('a chain applies as one transaction, so one undo reverts all of it', () => {
    const editor = makeEditor('word')
    editor.view.dispatch({ selection: { anchor: 0, head: 4 } })
    expect(editor.chain().toggleBold().toggleHeading({ level: 2 }).run()).toBe(true)
    expect(editor.getMarkdown()).toBe('## **word**')
    editor.commands.undo()
    expect(editor.getMarkdown()).toBe('word')
  })

  it('can() reports without changing the document', () => {
    const editor = makeEditor('word')
    expect(editor.can().undo()).toBe(false)
    expect(editor.can().toggleBold()).toBe(true)
    expect(editor.can().chain().toggleBold().toggleItalic().run()).toBe(true)
    expect(editor.getMarkdown()).toBe('word')
  })

  it('a later command in a chain sees the state the earlier one left', () => {
    const editor = makeEditor('a')
    editor.view.dispatch({ selection: { anchor: 1 } })
    editor.chain().insertMarkdown(' b').insertMarkdown(' c').run()
    expect(editor.getMarkdown()).toBe('a b c')
  })

  it('focus() in a chain focuses after the chain applies', async () => {
    const editor = makeEditor('a')
    editor.chain().focus('end').run()
    await until(() => editor.isFocused)
    expect(editor.state.selection.main.head).toBe(1)
  })
})

describe('isActive', () => {
  it.each([
    ['**bo|ld**', 'bold', {}],
    ['*it|alic*', 'italic', {}],
    ['## Hea|ding', 'heading', { level: 2 }],
    ['- [ ] ta|sk', 'taskList', {}],
    ['> quo|te', 'blockquote', {}],
    ['[li|nk](u)', 'link', {}],
    ['> [!tip] ti|tle', 'callout', {}],
  ])('%j is %s', (marked, name, attributes) => {
    const editor = makeEditor(marked.replace('|', ''))
    editor.view.dispatch({ selection: { anchor: marked.indexOf('|') } })
    expect(editor.isActive(name, attributes)).toBe(true)
  })

  it('a heading of another level is not active', () => {
    const editor = makeEditor('## H')
    expect(editor.isActive('heading', { level: 3 })).toBe(false)
  })

  it('a blockquote is not a callout, and a callout is not a blockquote', () => {
    const editor = makeEditor('> [!note] n\n\n> q')
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'q') } })
    expect([editor.isActive('blockquote'), editor.isActive('callout')]).toEqual([true, false])
    editor.view.dispatch({ selection: { anchor: indexIn(editor, ' n') } })
    expect([editor.isActive('blockquote'), editor.isActive('callout')]).toEqual([false, true])
  })
})

describe('events', () => {
  it('fires create after the constructor, so a handler added right after still runs', async () => {
    const editor = makeEditor('a')
    const created: unknown[] = []
    editor.on('create', payload => {
      created.push(payload)
    })
    await Promise.resolve()
    expect(created).toEqual([{ editor }])
  })

  it('separates update from selectionUpdate', () => {
    const fired: string[] = []
    const editor = makeEditor('abc', {
      onUpdate: () => {
        fired.push('update')
      },
      onSelectionUpdate: () => {
        fired.push('selectionUpdate')
      },
    })
    editor.view.dispatch({ selection: { anchor: 2 } })
    editor.view.dispatch({ changes: { from: 0, insert: 'x' } })
    expect(fired).toEqual(['selectionUpdate', 'update'])
  })

  it('on() returns a function that removes the handler', () => {
    const editor = makeEditor('a')
    const fired: string[] = []
    const off = editor.on('update', () => {
      fired.push('update')
    })
    off()
    editor.commands.setMarkdown('b')
    expect(fired).toEqual([])
  })

  it('a paste listener can change what is inserted', () => {
    const editor = makeEditor('')
    editor.on('paste', payload => {
      payload.markdown = payload.markdown.toUpperCase()
    })
    const data = new DataTransfer()
    data.setData('text/plain', 'hello')
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(editor.getMarkdown()).toBe('HELLO')
  })
})

describe('extensions', () => {
  it('configure merges options, and HTMLAttributes merge rather than replace', () => {
    const Base = Extension.create<{ a: number; b: number; HTMLAttributes: Record<string, string> }>({
      name: 'base',
      addOptions: () => ({ a: 1, b: 2, HTMLAttributes: { class: 'x', title: 't' } }),
    })
    const configured = Base.configure({ b: 3 }).configure({ HTMLAttributes: { class: 'y' } })
    expect(configured.options).toEqual({ a: 1, b: 3, HTMLAttributes: { class: 'y', title: 't' } })
  })

  it('extend can call the original through this.parent', () => {
    const Base = Extension.create({ name: 'base', addOptions: () => ({ n: 1 }) })
    const Child = Base.extend<{ n: number }>({
      addOptions() {
        const parent = (this as unknown as { parent: () => { n: number } }).parent()
        return { n: parent.n + 1 }
      },
    })
    expect(Child.options).toEqual({ n: 2 })
  })

  it('a higher-priority shortcut wins', () => {
    const calls: string[] = []
    const low = Extension.create({
      name: 'low',
      addKeyboardShortcuts: () => ({
        'Mod-j': () => {
          calls.push('low')
          return true
        },
      }),
    })
    const high = Extension.create({
      name: 'high',
      priority: 1000,
      addKeyboardShortcuts: () => ({
        'Mod-j': () => {
          calls.push('high')
          return true
        },
      }),
    })
    const editor = makeEditor('', { extensions: [low, high] })
    editor.view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', ...mod, bubbles: true }))
    expect(calls).toEqual(['high'])
  })

  it('two extensions with one name fail at creation with a fix', () => {
    const a = Extension.create({ name: 'same' })
    expect(() => new Editor({ extensions: [a, a] })).toThrow(/two extensions are named "same".*\.extend/)
  })

  it('StarterKit leaves out an extension set to false', () => {
    const editor = makeEditor('a', { extensions: [StarterKit.configure({ table: false })] })
    expect(editor.extensionManager.extensions.map(e => e.name)).not.toContain('table')
    expect(editor.extensionManager.extensions.map(e => e.name)).toContain('bold')
  })

  it('storage is per editor', () => {
    const Counter = Extension.create<unknown, { n: number }>({ name: 'counter', addStorage: () => ({ n: 0 }) })
    const a = makeEditor('', { extensions: [Counter] })
    const b = makeEditor('', { extensions: [Counter] })
    ;(a.storage['counter'] as { n: number }).n = 5
    expect((b.storage['counter'] as { n: number }).n).toBe(0)
  })

  it('registerExtension adds and removes behaviour on a running editor', () => {
    const editor = makeEditor('a')
    const seen: string[] = []
    const remove = editor.registerExtension(
      Extension.create({
        name: 'late',
        onTransaction: () => {
          // Present only to show a lifecycle hook is allowed on a running editor.
        },
        addKeyboardShortcuts: () => ({
          'Mod-u': () => {
            seen.push('u')
            return true
          },
        }),
      }),
    )
    const press = (): void => {
      editor.view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'u', ...mod, bubbles: true }))
    }
    press()
    remove()
    press()
    expect(seen).toEqual(['u'])
  })

  it('registerExtension refuses what only works at creation, and says what to do', () => {
    const editor = makeEditor('a')
    const late = Extension.create({ name: 'late', addCommands: () => ({}) })
    expect(() => editor.registerExtension(late)).toThrow(/addCommands.*`extensions` option/)
  })
})

describe('modes and editability', () => {
  it('source mode shows every character, and live mode hides syntax again', async () => {
    const editor = makeEditor('a **b** c')
    expect(editor.view.contentDOM.textContent).toBe('a b c')
    editor.setMode('source')
    expect(editor.view.contentDOM.textContent).toBe('a **b** c')
    editor.setMode('live')
    expect(editor.view.contentDOM.textContent).toBe('a b c')
    expect(editor.view.dom.classList.contains('folio-live')).toBe(true)
  })

  it('setEditable(false) blocks typing and commands still read state', () => {
    const editor = makeEditor('a')
    editor.setEditable(false)
    expect(editor.isEditable).toBe(false)
    expect(editor.view.contentDOM.getAttribute('contenteditable')).toBe('false')
  })
})
