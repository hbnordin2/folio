import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, press } from './helpers.ts'

/** Select `text` in the editor and end the selection as a mouse drag does. */
const selectAndRelease = (editor: ReturnType<typeof makeEditor>, text: string): void => {
  const from = indexIn(editor, text)
  editor.view.dispatch({ selection: { anchor: from, head: from + text.length } })
  editor.view.contentDOM.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
}

describe('FormatPainter', () => {
  it('paints marks and block style once, in one undo step', async () => {
    const editor = makeEditor('## A **bold** title\n\nsome plain words')
    await focusAt(editor, indexIn(editor, 'bold'))
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'bold'), head: indexIn(editor, 'bold', 4) } })
    expect(editor.commands.startFormatPainter()).toBe(true)
    selectAndRelease(editor, 'plain')
    expect(editor.getMarkdown()).toBe('## A **bold** title\n\n## some **plain** words')
    // Off after one use: another selection changes nothing.
    selectAndRelease(editor, 'words')
    expect(editor.getMarkdown()).toBe('## A **bold** title\n\n## some **plain** words')
    editor.commands.undo()
    expect(editor.getMarkdown()).toBe('## A **bold** title\n\nsome plain words')
  })

  it('a sticky painter applies until Escape and never copies links', async () => {
    const editor = makeEditor('A [**link**](https://a.dev) here\n\none two three')
    await focusAt(editor, indexIn(editor, 'link'))
    editor.view.dispatch({ selection: { anchor: indexIn(editor, 'link'), head: indexIn(editor, 'link', 4) } })
    const events: boolean[] = []
    editor.on('formatPainter', ({ active }) => {
      events.push(active)
    })
    editor.commands.startFormatPainter({ sticky: true })
    selectAndRelease(editor, 'one')
    selectAndRelease(editor, 'three')
    press(editor.view.contentDOM, 'Escape')
    selectAndRelease(editor, 'two')
    expect(editor.getMarkdown()).toBe('A [**link**](https://a.dev) here\n\n**one** two **three**')
    expect(events).toEqual([true, false])
  })

  it('Mod-Alt-c and Mod-Alt-v copy and paste text formatting', async () => {
    const editor = makeEditor('*slanted* and plain', { mode: 'document' })
    await focusAt(editor, 1)
    editor.view.dispatch({ selection: { anchor: 1, head: 8 } })
    press(editor.view.contentDOM, 'Mod-Alt-c')
    const from = indexIn(editor, 'plain')
    editor.view.dispatch({ selection: { anchor: from, head: from + 5 } })
    press(editor.view.contentDOM, 'Mod-Alt-v')
    expect(editor.getMarkdown()).toBe('*slanted* and *plain*')
    // Live mode keeps Mod-Alt-c for the code block, as TipTap has it.
    editor.setMode('live')
    press(editor.view.contentDOM, 'Mod-Alt-c')
    expect(editor.getMarkdown()).toContain('```')
  })
})
