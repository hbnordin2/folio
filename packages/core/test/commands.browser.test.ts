import { describe, expect, it } from 'vitest'
import { indexIn, makeEditor } from './helpers.ts'

describe('commands', () => {
  it('insertMarkdownAt, deleteRange and setTextSelection edit and select by position', () => {
    const editor = makeEditor('one three')
    expect(editor.commands.insertMarkdownAt(4, 'two ')).toBe(true)
    expect(editor.getMarkdown()).toBe('one two three')
    expect(editor.commands.insertMarkdownAt({ from: 0, to: 3 }, '**1**')).toBe(true)
    expect(editor.getMarkdown()).toBe('**1** two three')
    expect(editor.commands.deleteRange({ from: 5, to: 9 })).toBe(true)
    expect(editor.getMarkdown()).toBe('**1** three')
    expect(editor.commands.deleteRange({ from: 3, to: 3 })).toBe(false)
    editor.commands.setTextSelection({ from: 6, to: 99 })
    expect(editor.state.selection.main).toMatchObject({ from: 6, to: 11 })
  })

  it('extendRange selects the whole node at the selection', () => {
    const editor = makeEditor('see [docs](https://a.dev) now')
    editor.commands.setTextSelection(indexIn(editor, 'docs', 2))
    expect(editor.commands.extendRange('link')).toBe(true)
    expect(editor.state.sliceDoc(editor.state.selection.main.from, editor.state.selection.main.to)).toBe(
      '[docs](https://a.dev)',
    )
    editor.commands.setTextSelection(0)
    expect(editor.commands.extendRange('link')).toBe(false)
  })

  it('toggleNode runs the feature toggle, and first stops at the first command that applies', () => {
    const editor = makeEditor('Title')
    expect(editor.commands.toggleNode('heading', { level: 2 })).toBe(true)
    expect(editor.getMarkdown()).toBe('## Title')
    expect(editor.commands.toggleNode('noSuchFeature')).toBe(false)
    const ran: string[] = []
    const result = editor.commands.first([
      () => {
        ran.push('no')
        return false
      },
      ({ commands }) => {
        ran.push('yes')
        return commands.insertMarkdownAt(0, '> ')
      },
      () => {
        ran.push('never')
        return true
      },
    ])
    expect(result).toBe(true)
    expect(ran).toEqual(['no', 'yes'])
    expect(editor.getMarkdown()).toBe('> ## Title')
    expect(
      editor
        .chain()
        .command(({ commands }) => commands.deleteRange({ from: 0, to: 2 }))
        .run(),
    ).toBe(true)
    expect(editor.getMarkdown()).toBe('## Title')
  })
})
