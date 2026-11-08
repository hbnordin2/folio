import { type Editor, Image, type NodeViewProps, StarterKit } from '@folio-editor/core'
import { EditorContent, ReactNodeViewRenderer, useEditor } from '@folio-editor/react'
import { createContext, type ReactNode, useContext, useEffect } from 'react'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const Theme = createContext('none')

/** How many image views have unmounted. */
const lifecycle = { unmounts: 0 }

const ImageView = ({ fields, update }: NodeViewProps): ReactNode => {
  const theme = useContext(Theme)
  useEffect(
    () => () => {
      lifecycle.unmounts += 1
    },
    [],
  )
  return (
    <span data-testid="view">
      <output>{theme}</output>
      <input aria-label="Alt text" value={String(fields['alt'])} onChange={e => update({ alt: e.target.value })} />
    </span>
  )
}

const ViewImage = Image.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) })

const Harness = ({ onEditor }: { readonly onEditor: (editor: Editor) => void }): ReactNode => {
  const editor = useEditor({
    content: '![cat](c.png)\n\nText',
    extensions: [StarterKit.configure({ image: false }), ViewImage],
  })
  useEffect(() => {
    if (editor) onEditor(editor)
  }, [editor, onEditor])
  return (
    <Theme.Provider value="dark">
      <EditorContent editor={editor} />
    </Theme.Provider>
  )
}

describe('React node views', () => {
  it('a React node view renders in context and edits its node', async () => {
    let editor: Editor | null = null
    const screen = await render(
      <Harness
        onEditor={e => {
          editor = e
        }}
      />,
    )
    const view = screen.getByTestId('view')
    await expect.element(view).toHaveTextContent('dark')
    const input = screen.getByLabelText('Alt text')
    await expect.element(input).toHaveValue('cat')
    await userEvent.type(input, 's')
    const instance = editor as Editor | null
    expect(instance?.getMarkdown()).toBe('![cats](c.png)\n\nText')
    await expect.element(input).toHaveValue('cats')
    expect(lifecycle.unmounts).toBe(0)
    instance?.focusNow(3)
    await expect.poll(() => lifecycle.unmounts).toBe(1)
    expect(document.querySelector('[data-testid="view"]')).toBeNull()
  })
})
