import { type Editor, StarterKit } from '@folio-editor/core'
import { EditorContent, useEditor, useEditorState } from '@folio-editor/react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'

function Harness({ onEditor, onRender }: { onEditor: (e: Editor) => void; onRender: () => void }): React.ReactNode {
  const editor = useEditor({ extensions: [StarterKit], content: 'word' })
  const isBold = useEditorState({ editor, selector: ({ editor: e }) => e.isActive('bold') })
  const words = useEditorState({ editor, selector: ({ editor: e }) => e.getMarkdown().length })
  onRender()
  useEffect(() => {
    if (editor) onEditor(editor)
  }, [editor, onEditor])
  return (
    <>
      <output data-testid="bold">{String(isBold)}</output>
      <output data-testid="length">{String(words)}</output>
      <EditorContent editor={editor} className="host" />
    </>
  )
}

describe('React bindings', () => {
  it('mounts the editor into EditorContent and destroys it on unmount', async () => {
    let editor: Editor | null = null
    const screen = await render(
      <Harness
        onEditor={e => (editor = e)}
        onRender={() => {
          // This case does not count renders.
        }}
      />,
    )
    await expect.poll(() => document.querySelector('.host .folio')).not.toBeNull()
    const instance = editor as Editor | null
    await screen.unmount()
    expect(instance?.isDestroyed).toBe(true)
  })

  it('useEditorState re-renders when its selection changes, and not on unrelated transactions', async () => {
    let editor: Editor | null = null
    let renders = 0
    const screen = await render(
      <Harness
        onEditor={e => {
          editor = e
        }}
        onRender={() => {
          renders++
        }}
      />,
    )
    await expect.poll(() => editor).not.toBeNull()
    const e = editor as unknown as Editor
    e.view.dispatch({ selection: { anchor: 0, head: 4 } })
    e.commands.toggleBold()
    await expect.element(screen.getByTestId('bold')).toHaveTextContent('true')
    await expect.element(screen.getByTestId('length')).toHaveTextContent('8')
    const before = renders
    // A selection move inside the bold text changes neither selected value.
    e.view.dispatch({ selection: { anchor: 3 } })
    e.view.dispatch({ selection: { anchor: 4 } })
    expect(renders).toBe(before)
  })
})
