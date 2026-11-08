import { type EditorEvents, Extension, Image, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, until } from './helpers.ts'

describe('a broken extension', () => {
  it('a throwing preview handler is reported once, its node shows as text, and typing carries on', async () => {
    const errors: EditorEvents['error'][] = []
    const Broken = Extension.create({
      name: 'broken',
      priority: 200,
      addPreview: () => ({
        StrongEmphasis: () => {
          throw new Error('boom')
        },
      }),
    })
    const editor = makeEditor('**a** and **b**', {
      extensions: [StarterKit, Broken],
      onError: event => {
        errors.push(event)
      },
    })
    expect(editor.view.contentDOM.textContent).toBe('**a** and **b**')
    expect(errors).toHaveLength(1)
    expect(errors[0]?.source).toBe('the preview handler for StrongEmphasis')
    await focusAt(editor, editor.state.doc.length)
    editor.commands.insertMarkdown(' c')
    expect(editor.getMarkdown()).toBe('**a** and **b** c')
    expect(errors).toHaveLength(1)
  })

  it('a node view that throws draws its Markdown instead', async () => {
    const sources: string[] = []
    const Throwing = Image.extend({
      addNodeView: () => ({
        create: () => {
          throw new Error('no view')
        },
      }),
    })
    const editor = makeEditor('A ![pic](a.png) B', {
      extensions: [StarterKit.configure({ image: false }), Throwing],
      onError: ({ source }) => {
        sources.push(source)
      },
    })
    await until(() => editor.view.contentDOM.querySelector('.folio-node-view-failed') !== null)
    expect(editor.view.contentDOM.querySelector('.folio-node-view-failed')?.textContent).toBe('![pic](a.png)')
    expect(sources).toEqual(['the node view for image'])
  })
})
