import { Extension, Mark, Placeholder, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { indexIn, makeEditor, until } from './helpers.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    underscored: { toggleUnderscored: () => ReturnType }
  }
}

describe('changing a running editor', () => {
  it('setOptions changes attributes, editability and mode', () => {
    const editor = makeEditor('a **b**')
    editor.setOptions({ attributes: { 'aria-label': 'Notes' }, editable: false, mode: 'source' })
    const dom = editor.view.contentDOM
    expect(dom.getAttribute('aria-label')).toBe('Notes')
    expect(editor.isEditable).toBe(false)
    expect(editor.mode).toBe('source')
    expect(dom.textContent).toBe('a **b**')
  })

  it('a registered extension with syntax and commands works at once, and leaves when removed', async () => {
    const created: string[] = []
    const Underscored = Mark.create({
      name: 'underscored',
      syntax: { delimiter: '++' },
      onCreate: () => {
        created.push('underscored')
      },
    })
    const editor = makeEditor('x ++y++ z')
    expect(editor.view.contentDOM.querySelector('.folio-underscored')).toBeNull()
    const remove = editor.registerExtension(Underscored)
    expect(created).toEqual(['underscored'])
    await until(() => editor.view.contentDOM.querySelector('.folio-underscored') !== null)
    expect(editor.view.contentDOM.querySelector('.folio-underscored')?.textContent).toBe('y')
    editor.commands.setTextSelection({ from: 0, to: 1 })
    expect(editor.commands.toggleUnderscored()).toBe(true)
    expect(editor.getMarkdown()).toBe('++x++ ++y++ z')
    remove()
    expect(editor.view.contentDOM.querySelector('.folio-underscored')).toBeNull()
    expect('toggleUnderscored' in editor.commands).toBe(false)
  })

  it('configureExtension changes a running extension’s options and keeps its storage', async () => {
    const Counter = Extension.create<unknown, { count: number }>({
      name: 'counter',
      addStorage: () => ({ count: 0 }),
    })
    const editor = makeEditor('', {
      extensions: [StarterKit, Counter, Placeholder.configure({ placeholder: 'First' })],
    })
    const dom = editor.view.contentDOM
    await until(() => dom.querySelector('.folio-placeholder')?.textContent === 'First')
    const storage = editor.storage['counter']
    editor.configureExtension('placeholder', { placeholder: 'Second' })
    await until(() => dom.querySelector('.folio-placeholder')?.textContent === 'Second')
    expect(editor.storage['counter']).toBe(storage)
    expect(() => {
      editor.configureExtension('missing', {})
    }).toThrow(/no extension is named "missing"/)
  })

  it('a nested extension of a kit can be configured, and a rebuilt editor keeps its document', () => {
    const editor = makeEditor('[docs](https://a.dev)')
    expect(editor.extensionManager.extensions.find(e => e.name === 'link')?.options).toMatchObject({
      openOnClick: true,
    })
    editor.configureExtension('link', { openOnClick: false })
    expect(editor.extensionManager.extensions.find(e => e.name === 'link')?.options).toMatchObject({
      openOnClick: false,
    })
    expect(editor.getMarkdown()).toBe('[docs](https://a.dev)')
    editor.commands.setTextSelection(indexIn(editor, 'docs'))
    expect(editor.isActive('link')).toBe(true)
  })
})
