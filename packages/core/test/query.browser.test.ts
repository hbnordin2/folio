import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

const DOC = '# Top\n\n## A [link](https://a.dev)\n\nText\n\n## B\n\n> ### Quoted\n> [inner](https://i.dev)'

describe('$nodes', () => {
  it('finds nodes by feature and fields, with their text and Markdown', () => {
    const editor = makeEditor(DOC)
    const seconds = editor.$nodes('heading', { level: 2 })
    expect(seconds.map(h => h.text)).toEqual(['A link', 'B'])
    expect(seconds[0]?.markdown).toBe('## A [link](https://a.dev)')
    expect(editor.$nodes('heading').map(h => h.fields['level'])).toEqual([1, 2, 2, 3])
    expect(editor.$node('link')?.fields['href']).toBe('https://a.dev')
    expect(editor.$node('heading', { level: 6 })).toBeNull()
    expect(editor.$nodes('noSuchFeature')).toEqual([])
  })

  it('a handle knows its parent and children, and writes until the document changes', () => {
    const editor = makeEditor(DOC)
    const quote = editor.$node('blockquote')
    expect(quote?.children.map(c => c.name)).toEqual(['heading', 'link'])
    expect(editor.$nodes('link')[1]?.parent?.name).toBe('blockquote')
    const heading = editor.$node('heading', { level: 2 })
    expect(heading?.update({ level: 3 })).toBe(true)
    expect(editor.getMarkdown()).toContain('### A [link]')
    expect(heading?.setMarkdown('## stale')).toBe(false)
    const fresh = editor.$node('heading', { level: 3 })
    expect(fresh?.setMarkdown('### A')).toBe(true)
    expect(editor.getMarkdown()).toContain('### A\n\nText')
  })
})
