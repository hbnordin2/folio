import '@folio-editor/core/style.css'
import { renderToHTML, StarterKit } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, until } from './helpers.ts'

const DOC = '---\ntitle: Hello\ntags: [a, b]\n---\n\nBody'
const panel = (): Element | null => document.querySelector('.folio-properties')
const lineTexts = (): (string | null)[] => [...document.querySelectorAll('.cm-line')].map(l => l.textContent)
const open = (content: string) => makeEditor(content, { mode: 'document' })

describe('recognising frontmatter', () => {
  it('a closed block at the start draws as a panel', () => {
    open(DOC)
    expect(panel()?.textContent).toContain('title')
    expect(panel()?.textContent).toContain('Hello')
    expect(panel()?.textContent).toContain('tags')
    expect(lineTexts()).not.toContain('---')
  })

  it('an unclosed block stays a rule', () => {
    open('---\nnot closed')
    expect(panel()).toBeNull()
    expect(lineTexts()).toContain('not closed')
  })

  it('a block later in the document stays a rule', () => {
    open('Text\n\n---\na: b\n---')
    expect(panel()).toBeNull()
  })

  it('live mode reveals the source', async () => {
    const editor = makeEditor(DOC, { mode: 'live' })
    await focusAt(editor, 6)
    await until(() => lineTexts().includes('title: Hello'))
    expect(panel()).toBeNull()
  })

  it('closing a block by typing makes it frontmatter', () => {
    const editor = makeEditor('---\na: b\n', { mode: 'source' })
    editor.setMode('document')
    expect(panel()).toBeNull()
    editor.view.dispatch({ changes: { from: editor.getMarkdown().length, insert: '---' } })
    expect(panel()).not.toBeNull()
  })

  it('any document round-trips with frontmatter', () => {
    const pieces = fc.constantFrom('---', '...', 'a: b', '[', ']', ' ', '\n', '\n\n')
    fc.assert(
      fc.property(fc.array(pieces, { maxLength: 16 }), parts => {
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

describe('the reading text', () => {
  it('the text leaves frontmatter out', () => {
    expect(open(DOC).getText()).toBe('Body')
  })

  it('the exported page leaves frontmatter out', () => {
    expect(renderToHTML(DOC, [StarterKit])).not.toContain('Hello')
  })
})

describe('setting properties', () => {
  it('a block with a comment cannot be set', () => {
    const content = '---\ntitle:   Hello\n# nope: x\n---'
    const editor = open(content)
    expect(editor.can().setProperty('title', 'New')).toBe(false)
    expect(editor.getMarkdown()).toBe(content)
  })

  it('an edit keeps the other lines byte for byte', () => {
    const editor = open('---\na:   1\nb: 1\n---')
    editor.commands.setProperty('b', '2')
    expect(editor.getMarkdown()).toBe('---\na:   1\nb: 2\n---')
  })

  it('a new property is added before the closing line', () => {
    const editor = open('---\na: 1\n---')
    editor.commands.setProperty('b', '2')
    expect(editor.getMarkdown()).toBe('---\na: 1\nb: 2\n---')
  })

  it('a value YAML would misread is quoted', () => {
    const editor = open('---\na: 1\n---')
    editor.commands.setProperty('a', 'x: y')
    expect(editor.getMarkdown()).toBe('---\na: "x: y"\n---')
  })

  it('removing a property removes its line', () => {
    const editor = open('---\na: 1\nb: 2\n---')
    editor.commands.removeProperty('a')
    expect(editor.getMarkdown()).toBe('---\nb: 2\n---')
  })
})
