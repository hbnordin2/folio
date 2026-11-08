import { Extension, Focus, Placeholder, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, indexIn, makeEditor, until } from './helpers.ts'

const lines = (root: HTMLElement, selector: string): string[] =>
  Array.from(root.querySelectorAll(selector), el => el.textContent)

describe('styling hooks', () => {
  it('global attributes reach other extensions’ elements: lines for a block, a span for inline text', () => {
    const Anchors = Extension.create({
      name: 'anchors',
      addGlobalAttributes: () => [
        {
          types: ['heading'],
          attributes: ({ node, state }) => ({
            id: state.sliceDoc(node.from, node.to).replace(/^#+ /, '').toLowerCase(),
          }),
        },
        { types: ['link'], attributes: ({ node }) => ({ 'data-href': String(node.fields['href']) }) },
      ],
    })
    const editor = makeEditor('## Intro\n\nSee [docs](https://a.dev).', { extensions: [StarterKit, Anchors] })
    const dom = editor.view.contentDOM
    expect(dom.querySelector('#intro')?.classList.contains('cm-line')).toBe(true)
    expect(dom.querySelector('[data-href="https://a.dev"]')?.textContent).toBe('docs')
  })

  it('Focus marks the lines of the block holding the cursor', async () => {
    const editor = makeEditor('Para one\n\n- a\n- b\n\nPara two', { extensions: [StarterKit, Focus] })
    const dom = editor.view.contentDOM
    expect(dom.querySelectorAll('.is-active-block')).toHaveLength(0)
    await focusAt(editor, indexIn(editor, 'b'))
    await until(() => dom.querySelectorAll('.is-active-block').length > 0)
    // The line holding the cursor shows its `- ` marker.
    expect(lines(dom, '.is-active-block')).toEqual(['a', '- b'])
    editor.destroy()
    const deep = makeEditor('- a\n- b', { extensions: [StarterKit, Focus.configure({ mode: 'deepest' })] })
    await focusAt(deep, indexIn(deep, 'b'))
    await until(() => deep.view.contentDOM.querySelectorAll('.is-active-block').length > 0)
    expect(lines(deep.view.contentDOM, '.is-active-block')).toEqual(['- b'])
  })

  it('Placeholder text depends on the block, and its line is marked empty', async () => {
    const editor = makeEditor('Text\n\n## ', {
      extensions: [
        StarterKit,
        Placeholder.configure({
          placeholder: ({ node }) => (node?.name === 'heading' ? `Heading ${String(node.fields['level'])}` : 'Write'),
        }),
      ],
    })
    await focusAt(editor, editor.state.doc.length)
    const dom = editor.view.contentDOM
    await until(() => dom.querySelector('.folio-placeholder') !== null)
    expect(dom.querySelector('.folio-placeholder')?.textContent).toBe('Heading 2')
    expect(dom.querySelector(':scope .is-empty .folio-placeholder')).not.toBeNull()
    editor.commands.setTextSelection(indexIn(editor, '\n\n', 1))
    await until(() => dom.querySelector('.folio-placeholder')?.textContent === 'Write')
  })

  it('attributes may be a function of the state', () => {
    const editor = makeEditor('a', {
      attributes: state => ({ 'data-length': String(state.doc.length) }),
    })
    expect(editor.view.contentDOM.dataset['length']).toBe('1')
    editor.commands.insertMarkdownAt(1, 'bc')
    expect(editor.view.contentDOM.dataset['length']).toBe('3')
    expect(editor.view.contentDOM.classList.contains('folio-content')).toBe(true)
  })
})
