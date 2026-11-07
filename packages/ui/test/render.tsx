import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, StarterKit } from '@folio-editor/core'
import { EditorContent, EditorProvider } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { onTestFinished } from 'vitest'
import { type RenderResult, render } from 'vitest-browser-react'

/** An editor with the StarterKit, destroyed after the test. */
export const makeEditor = (content: string): Editor => {
  const editor = new Editor({ content, extensions: [StarterKit] })
  onTestFinished(() => {
    editor.destroy()
  })
  return editor
}

/** Render `ui` with `editor` in context, and the editor itself below it. */
export const renderWith = async (editor: Editor, ui: ReactNode): Promise<RenderResult> =>
  render(
    <EditorProvider editor={editor}>
      {ui}
      <EditorContent editor={editor} />
    </EditorProvider>,
  )
