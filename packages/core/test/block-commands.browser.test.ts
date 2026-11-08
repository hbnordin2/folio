import '@folio-editor/core/style.css'
import { DragHandle, type Editor, type EditorEvents, type EditorOptions, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, press, until } from './helpers.ts'

const listening = (
  content: string,
  options: EditorOptions = {},
): { editor: Editor; opened: EditorEvents['blockMenu'][] } => {
  const opened: EditorEvents['blockMenu'][] = []
  const editor = makeEditor(content, {
    extensions: [StarterKit, DragHandle],
    onBlockMenu: props => {
      opened.push(props)
    },
    ...options,
  })
  return { editor, opened }
}

const pointAt = (editor: Editor, text: string): { clientX: number; clientY: number } => {
  const box = editor.view.coordsAtPos(indexIn(editor, text), 1)
  if (!box) throw new Error(`"${text}" is not drawn`)
  return { clientX: box.left, clientY: (box.top + box.bottom) / 2 }
}

/** Hover the block holding `text` and return its handle. */
const handleOf = (editor: Editor, text: string): HTMLElement => {
  editor.view.dom.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, ...pointAt(editor, text) }))
  const handle = editor.view.dom.querySelector<HTMLElement>('.folio-drag-handle.is-visible')
  if (!handle) throw new Error('no handle shows')
  return handle
}

const mouse = (type: string, at: { clientX: number; clientY: number }): MouseEvent =>
  new MouseEvent(type, { bubbles: true, cancelable: true, buttons: 1, ...at })

/** Press the handle of the block holding `text`, travel by `dy` pixels, and release. */
const pressHandle = (editor: Editor, text: string, dy = 0): void => {
  const handle = handleOf(editor, text)
  const start = { clientX: 10, clientY: 100 }
  handle.dispatchEvent(mouse('mousedown', start))
  if (dy !== 0) document.dispatchEvent(mouse('mousemove', { ...start, clientY: start.clientY + dy }))
  document.dispatchEvent(mouse('mouseup', { ...start, clientY: start.clientY + dy }))
}

/** The document after `run` has acted on the block holding `text`. */
const after = (
  { doc, text }: { readonly doc: string; readonly text: string },
  run: (editor: Editor, pos: number) => void,
): string => {
  const editor = makeEditor(doc)
  run(editor, indexIn(editor, text))
  return editor.getMarkdown()
}

const tint = (editor: Editor): HTMLElement | null =>
  editor.view.dom.querySelector<HTMLElement>('.folio-block-highlight:not([hidden])')

describe('opening the block menu', () => {
  it('a click on the handle emits blockMenu and moves nothing', () => {
    const doc = 'one\n\ntwo'
    const { editor, opened } = listening(doc)
    pressHandle(editor, 'two')
    expect(opened.map(o => o.pos)).toEqual([doc.indexOf('two')])
    expect(editor.getMarkdown()).toBe(doc)
  })

  it('a drag moves the block and emits no blockMenu', () => {
    const { editor, opened } = listening('one\n\ntwo')
    const handle = handleOf(editor, 'two')
    const from = pointAt(editor, 'two')
    const to = pointAt(editor, 'one')
    handle.dispatchEvent(mouse('mousedown', from))
    document.dispatchEvent(mouse('mousemove', to))
    document.dispatchEvent(mouse('mouseup', to))
    expect(editor.getMarkdown()).toBe('two\n\none')
    expect(opened).toEqual([])
  })

  it('a small tremble is still a click', () => {
    const doc = 'one\n\ntwo'
    const { editor, opened } = listening(doc)
    pressHandle(editor, 'two', 2)
    expect(opened).toHaveLength(1)
    expect(editor.getMarkdown()).toBe(doc)
  })

  it("Mod-. opens the menu for the cursor's block, and needs a listener", async () => {
    const doc = 'one\n\ntwo'
    const { editor, opened } = listening(doc)
    await focusAt(editor, doc.indexOf('two') + 1)
    press(editor.view.contentDOM, 'Mod-.')
    expect(opened.map(o => o.pos)).toEqual([doc.indexOf('two')])
    expect(makeEditor(doc).commands.openBlockMenu()).toBe(false)
  })
})

describe('the tint', () => {
  it('the tint covers the block, tables included, and writes nothing', async () => {
    const doc = 'one\ntwo\n\n| a |\n| - |\n| 1 |\n\nend'
    const editor = makeEditor(doc)
    const covers = (element: Element | null): boolean => {
      const box = tint(editor)?.getBoundingClientRect()
      const target = element?.getBoundingClientRect()
      return box !== undefined && target !== undefined && box.top <= target.top + 1 && box.bottom >= target.bottom - 1
    }
    const lines = editor.view.contentDOM.querySelectorAll('.cm-line')
    editor.commands.highlightBlock(0)
    await until(() => covers(lines[0] ?? null) && covers(lines[1] ?? null))
    editor.commands.highlightBlock(indexIn(editor, '| a'))
    await until(() => covers(editor.view.contentDOM.querySelector(':scope .folio-table table')))
    editor.commands.highlightBlock(null)
    await until(() => tint(editor) === null)
    expect(editor.getMarkdown()).toBe(doc)
  })
})

describe('duplicating', () => {
  it('duplicates a paragraph', () => {
    const editor = makeEditor('one\n\ntwo')
    editor.commands.duplicateBlock(0)
    expect(editor.getMarkdown()).toBe('one\n\none\n\ntwo')
    editor.commands.undo()
    expect(editor.getMarkdown()).toBe('one\n\ntwo')
  })

  it('duplicates a list item with its children', () => {
    expect(after({ doc: '- a\n  - b\n- c', text: 'a' }, (e, p) => e.commands.duplicateBlock(p))).toBe(
      '- a\n  - b\n- a\n  - b\n- c',
    )
  })

  it('duplicates the last block', () => {
    expect(after({ doc: 'one', text: 'one' }, (e, p) => e.commands.duplicateBlock(p))).toBe('one\n\none')
  })
})

describe('moving', () => {
  it('moves top-level blocks past one neighbour', () => {
    const editor = makeEditor('one\n\ntwo\n\nthree')
    editor.commands.moveBlockDown(indexIn(editor, 'one'))
    expect(editor.getMarkdown()).toBe('two\n\none\n\nthree')
    editor.commands.moveBlockUp(indexIn(editor, 'three'))
    expect(editor.getMarkdown()).toBe('two\n\nthree\n\none')
  })

  it('a list item moves within its list only', () => {
    expect(after({ doc: '- a\n- b\n\nafter', text: 'a' }, (e, p) => e.commands.moveBlockDown(p))).toBe(
      '- b\n- a\n\nafter',
    )
    const editor = makeEditor('- a\n- b\n\nafter')
    expect(editor.commands.moveBlockDown(indexIn(editor, 'b'))).toBe(false)
    expect(editor.getMarkdown()).toBe('- a\n- b\n\nafter')
    expect(after({ doc: '- a\n- b', text: 'b' }, (e, p) => e.commands.moveBlockUp(p))).toBe('- b\n- a')
  })

  it('no move past the ends', () => {
    const editor = makeEditor('one\n\ntwo')
    expect(editor.can().moveBlockUp(0)).toBe(false)
    expect(editor.can().moveBlockDown(indexIn(editor, 'two'))).toBe(false)
  })
})

describe('deleting', () => {
  it('deletes a block between two others', () => {
    expect(after({ doc: 'one\n\ntwo\n\nthree', text: 'two' }, (e, p) => e.commands.deleteBlock(p))).toBe('one\n\nthree')
  })

  it('deletes the last and the only block', () => {
    expect(after({ doc: 'one\n\ntwo', text: 'two' }, (e, p) => e.commands.deleteBlock(p))).toBe('one')
    expect(after({ doc: 'one', text: 'one' }, (e, p) => e.commands.deleteBlock(p))).toBe('')
    expect(after({ doc: '- a\n\nafter', text: 'a' }, (e, p) => e.commands.deleteBlock(p))).toBe('after')
  })
})

describe('turning', () => {
  it('turns a paragraph into each type', () => {
    const cases = {
      heading2: '## one',
      bulletList: '- one',
      orderedList: '1. one',
      taskList: '- [ ] one',
      blockquote: '> one',
      codeBlock: '```\none\n```',
      callout: '> [!note]\n> one',
    } as const
    for (const [type, markdown] of Object.entries(cases)) {
      const editor = makeEditor('one')
      expect(editor.commands.turnBlockInto(0, type as keyof typeof cases)).toBe(true)
      expect(editor.getMarkdown()).toBe(markdown)
    }
  })

  it('turns each type back to text', () => {
    for (const doc of ['## one', '> one', '- one']) {
      expect(after({ doc: doc, text: 'one' }, (e, p) => e.commands.turnBlockInto(p, 'paragraph'))).toBe('one')
    }
  })

  it("a heading joins the paragraph's lines", () => {
    expect(after({ doc: 'one\ntwo', text: 'one' }, (e, p) => e.commands.turnBlockInto(p, 'heading1'))).toBe('# one two')
  })

  it('a list item leaves its list with blank lines around it', () => {
    expect(after({ doc: '- a\n- b\n- c', text: 'b' }, (e, p) => e.commands.turnBlockInto(p, 'paragraph'))).toBe(
      '- a\n\nb\n\n- c',
    )
  })

  it('a list item with children keeps to list types', () => {
    const editor = makeEditor('- a\n  - b')
    expect(editor.can().turnBlockInto(indexIn(editor, 'a'), 'paragraph')).toBe(false)
    expect(editor.can().turnBlockInto(indexIn(editor, 'a'), 'orderedList')).toBe(true)
    editor.commands.turnBlockInto(indexIn(editor, 'a'), 'orderedList')
    expect(editor.getMarkdown()).toBe('1. a\n  - b')
  })

  it('a nested list item keeps to list types', () => {
    const editor = makeEditor('- a\n  - b')
    expect(editor.can().turnBlockInto(indexIn(editor, 'b'), 'paragraph')).toBe(false)
    expect(editor.can().turnBlockInto(indexIn(editor, 'b'), 'orderedList')).toBe(true)
  })

  it('tables, code, callouts and rules do not turn', () => {
    for (const doc of ['| a |\n| - |\n| 1 |', '```\nx\n```', '> [!note]\n> x', '---']) {
      const editor = makeEditor(doc)
      expect(editor.can().turnBlockInto(0, 'paragraph')).toBe(false)
    }
  })
})
