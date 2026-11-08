import { undo } from '@codemirror/commands'
import type { Editor } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { indexIn, makeEditor } from './helpers.ts'

/** Put the cursor just inside `text`. */
const cursorIn = (editor: Editor, text: string): void => {
  editor.view.dispatch({ selection: { anchor: indexIn(editor, text, 1) } })
}

describe('fields', () => {
  it("a heading's level is read, compared and written", () => {
    const editor = makeEditor('## Title\n\nSetext\n======')
    cursorIn(editor, 'Title')
    expect(editor.getAttributes('heading')).toEqual({ level: 2 })
    expect(editor.isActive('heading', { level: 2 })).toBe(true)
    expect(editor.isActive('heading', { level: 3 })).toBe(false)
    expect(editor.commands.updateAttributes('heading', { level: 3 })).toBe(true)
    expect(editor.getMarkdown()).toBe('### Title\n\nSetext\n======')
    cursorIn(editor, 'Setext')
    expect(editor.getAttributes('heading')).toEqual({ level: 1 })
    expect(editor.commands.updateAttributes('heading', { level: 2 })).toBe(true)
    expect(editor.getMarkdown()).toBe('### Title\n\nSetext\n------')
    // A setext heading has no form for level 3.
    expect(editor.commands.updateAttributes('heading', { level: 3 })).toBe(false)
  })

  it("updating a link's URL rewrites only the URL, as one undo step", () => {
    const md = '[Folio](https://a.example "Home")'
    const editor = makeEditor(md)
    cursorIn(editor, 'Folio')
    expect(editor.getAttributes('link')).toEqual({ href: 'https://a.example', title: 'Home', text: 'Folio' })
    expect(editor.isActive('link', { href: 'https://a.example' })).toBe(true)
    expect(editor.commands.updateAttributes('link', { href: 'https://b.example' })).toBe(true)
    expect(editor.getMarkdown()).toBe('[Folio](https://b.example "Home")')
    undo(editor.view)
    expect(editor.getMarkdown()).toBe(md)
  })

  it('images, callouts and code blocks report their fields', () => {
    const editor = makeEditor('![A cat](cat.png "Cat")\n\n> [!tip]- Read this\n> body\n\n```ts\ncode\n```')
    cursorIn(editor, 'A cat')
    expect(editor.getAttributes('image')).toEqual({ src: 'cat.png', alt: 'A cat', title: 'Cat' })
    cursorIn(editor, 'body')
    expect(editor.getAttributes('callout')).toEqual({ type: 'tip', folded: true, foldable: true, title: 'Read this' })
    expect(editor.commands.updateAttributes('callout', { type: 'warning', folded: false })).toBe(true)
    expect(editor.getMarkdown()).toContain('> [!warning]+ Read this')
    cursorIn(editor, 'code')
    expect(editor.getAttributes('codeBlock')).toEqual({ language: 'ts' })
    expect(editor.commands.updateAttributes('codeBlock', { language: 'js' })).toBe(true)
    expect(editor.getMarkdown()).toContain('```js\ncode')
  })

  it('titling an untitled callout writes the space before the title', () => {
    const editor = makeEditor('> [!note]\n> body')
    cursorIn(editor, 'body')
    expect(editor.getAttributes('callout')).toMatchObject({ title: '', foldable: false })
    expect(editor.commands.updateAttributes('callout', { title: 'Heads up' })).toBe(true)
    expect(editor.getMarkdown()).toBe('> [!note] Heads up\n> body')
    expect(editor.commands.updateAttributes('callout', { title: 'Later' })).toBe(true)
    expect(editor.getMarkdown()).toBe('> [!note] Later\n> body')
  })

  it('updateAttributes without a node at the cursor changes nothing', () => {
    const editor = makeEditor('plain [a](b)')
    cursorIn(editor, 'plain')
    expect(editor.getAttributes('link')).toEqual({})
    expect(editor.commands.updateAttributes('link', { href: 'x' })).toBe(false)
    expect(editor.can().updateAttributes('link', { href: 'x' })).toBe(false)
    expect(editor.getMarkdown()).toBe('plain [a](b)')
  })
})
