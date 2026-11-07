import { StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { makeEditor, press } from './helpers.ts'

describe('extension metadata', () => {
  it("the shortcut in a feature's metadata runs that feature", () => {
    const editor = makeEditor('word')
    const shortcut = editor.getMeta('bold')?.shortcut
    if (shortcut === undefined) throw new Error('bold has no shortcut')
    editor.view.dispatch({ selection: { anchor: 0, head: 4 } })
    press(editor.view.contentDOM, shortcut)
    expect(editor.getMarkdown()).toBe('**word**')
  })

  it.each([
    ['italic', '*word*'],
    ['strike', '~~word~~'],
    ['code', '`word`'],
    ['highlight', '==word=='],
  ])('the described shortcut for %s produces %s', (feature, markdown) => {
    const editor = makeEditor('word')
    const shortcut = editor.getMeta(feature)?.shortcut
    if (shortcut === undefined) throw new Error(`${feature} has no shortcut`)
    editor.view.dispatch({ selection: { anchor: 0, head: 4 } })
    press(editor.view.contentDOM, shortcut)
    expect(editor.getMarkdown()).toBe(markdown)
  })

  it('every heading level is described, with its own shortcut', () => {
    const editor = makeEditor('')
    const shortcuts = [1, 2, 3, 4, 5, 6].map(level => editor.getMeta(`heading${String(level)}`)?.shortcut)
    expect(new Set(shortcuts).size).toBe(6)
    expect(editor.getMeta('heading2')?.label).toBe('Heading 2')
  })

  it('a feature no extension provides has no metadata', () => {
    const editor = makeEditor('', { extensions: [StarterKit.configure({ table: false })] })
    expect(editor.getMeta('table')).toBeUndefined()
  })
})
