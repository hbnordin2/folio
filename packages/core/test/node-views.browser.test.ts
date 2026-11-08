import { undo } from '@codemirror/commands'
import { Callout, type Editor, Extension, Image, type NodeViewProps, StarterKit } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, until } from './helpers.ts'

/** One mounted test view: the props it last received, and what happened to it. */
interface Mounted {
  props: NodeViewProps
  updates: number
  destroyed: boolean
  readonly dom: HTMLElement
}

/** Node views that draw a `<span>` with the field `field`, recording every mount in `log`. */
const viewOf = (field: string, log: Mounted[], covers?: 'firstLine') => ({
  ...(covers !== undefined && { covers }),
  create: (props: NodeViewProps) => {
    const dom = document.createElement('span')
    dom.className = 'test-view'
    dom.textContent = String(props.fields[field])
    const entry: Mounted = { props, updates: 0, destroyed: false, dom }
    log.push(entry)
    return {
      dom,
      update: (next: NodeViewProps) => {
        entry.props = next
        entry.updates += 1
        dom.textContent = String(next.fields[field])
      },
      destroy: () => {
        entry.destroyed = true
      },
    }
  },
})

const withViews = (content: string, log: Mounted[] = []): Editor =>
  makeEditor(content, {
    extensions: [
      StarterKit.configure({ image: false, callout: false }),
      Image.extend({ addNodeView: () => viewOf('alt', log) }),
      Callout.extend({ addNodeView: () => viewOf('type', log, 'firstLine') }),
    ],
  })

const views = (editor: Editor): string[] =>
  Array.from(editor.view.contentDOM.querySelectorAll('.test-view'), el => el.textContent)

describe('node views', () => {
  it('a view draws the node until the cursor touches it', async () => {
    const editor = withViews('Text ![pic](a.png) more')
    await until(() => views(editor).length === 1)
    expect(views(editor)).toEqual(['pic'])
    expect(editor.view.contentDOM.querySelector('.folio-image')).toBeNull()
    await focusAt(editor, indexIn(editor, 'pic'))
    await until(() => views(editor).length === 0)
    expect(editor.view.contentDOM.textContent).toContain('![pic](a.png)')
  })

  it('a first-line view replaces only the header', async () => {
    const editor = withViews('> [!tip] Title\n> Body **bold**\n\nAfter')
    await until(() => views(editor).length === 1)
    expect(views(editor)).toEqual(['tip'])
    expect(editor.view.contentDOM.querySelector('.folio-callout-head')).toBeNull()
    const lines = editor.view.contentDOM.querySelectorAll('.folio-callout')
    expect(lines).toHaveLength(2)
    expect(lines[1]?.textContent).toBe('Body bold')
    expect(lines[1]?.querySelector('.folio-strong')).not.toBeNull()
  })

  it('a selection across a view selects it', async () => {
    const log: Mounted[] = []
    const editor = withViews('A ![pic](a.png) B', log)
    await until(() => views(editor).length === 1)
    await focusAt(editor, 0)
    editor.commands.selectAll()
    await until(() => log.at(-1)?.props.selected === true)
    expect(log.at(-1)?.dom.dataset['selected']).toBe('')
    expect(views(editor)).toEqual(['pic'])
  })

  it('update writes the field and the view stays mounted', async () => {
    const log: Mounted[] = []
    const editor = withViews('![old](a.png)\n\nText', log)
    await until(() => log.length === 1)
    const [first] = log
    expect(first?.props.update({ alt: 'new' })).toBe(true)
    expect(editor.getMarkdown()).toBe('![new](a.png)\n\nText')
    await until(() => first?.updates === 1)
    expect(log).toHaveLength(1)
    expect(first?.props.fields['alt']).toBe('new')
    expect(first?.destroyed).toBe(false)
    undo(editor.view)
    expect(editor.getMarkdown()).toBe('![old](a.png)\n\nText')
  })

  it('remove finds the node after earlier edits', async () => {
    const log: Mounted[] = []
    const editor = withViews('Lead ![pic](a.png) tail', log)
    await until(() => log.length === 1)
    editor.view.dispatch({ changes: { from: 0, insert: 'More ' } })
    expect(log[0]?.props.range()).toEqual({ from: 10, to: 23 })
    expect(log[0]?.props.remove()).toBe(true)
    expect(editor.getMarkdown()).toBe('More Lead  tail')
    expect(log[0]?.props.range()).toBeNull()
    expect(log[0]?.props.update({ alt: 'x' })).toBe(false)
  })

  it('select puts the cursor in the node', async () => {
    const log: Mounted[] = []
    const editor = withViews('A ![pic](a.png) B', log)
    await until(() => log.length === 1)
    log[0]?.props.select()
    await until(() => editor.isFocused && views(editor).length === 0)
    expect(editor.state.selection.main.head).toBe(indexIn(editor, ' B'))
    expect(log[0]?.destroyed).toBe(true)
  })

  it('a view without a syntax node fails at creation', () => {
    const Plain = Extension.create({ name: 'plain', addNodeView: () => viewOf('x', []) })
    expect(() => makeEditor('x', { extensions: [StarterKit, Plain] })).toThrow(
      /"plain" has addNodeView.*addSyntaxNodes/,
    )
  })

  it('views keep any document byte for byte', () => {
    const editor = withViews('')
    const pieces = fc.constantFrom('![a](b.png)', '> [!note] T', '> body', '\n', ' ', 'text', '**x**', '[!tip]', '>')
    fc.assert(
      fc.property(fc.array(pieces, { maxLength: 12 }), parts => {
        const doc = parts.join('')
        editor.setMarkdown(doc)
        expect(editor.getMarkdown()).toBe(doc)
      }),
    )
  })
})
