import type { Editor } from '@folio-editor/core'
import { useCurrentEditor, useEditorState } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Button } from '../primitives/button.tsx'
import { defaultStarters, type Starter, startsWithTitle } from './starters.ts'

const phaseOf = (editor: Editor): 'title' | 'plain' | 'none' => {
  if (!editor.isEditable || editor.mode !== 'document' || editor.state.doc.length > 0) return 'none'
  return startsWithTitle(editor) ? 'title' : 'plain'
}

const start = (editor: Editor, { markdown }: Starter): void => {
  editor.setMarkdown(markdown)
  editor.focusNow(editor.state.doc.line(1).to)
}

/** What an empty document offers: one hint, and starters that write their Markdown. */
export const BlankPage = ({ starters = defaultStarters }: { readonly starters?: readonly Starter[] }): ReactNode => {
  const editor = useCurrentEditor()
  const phase = useEditorState({ editor, selector: ({ editor: e }) => phaseOf(e) }) ?? 'none'
  if (!editor || phase === 'none') return null
  return (
    <div className="folio-ui-blank-page" data-title={phase === 'title' ? 'true' : undefined}>
      <p className="folio-ui-blank-hint">Type / to add a block</p>
      {starters.length === 0 ? null : (
        <div className="folio-ui-blank-starters" role="group" aria-label="Start from a template">
          {starters.map(starter => (
            <Button
              key={starter.title}
              onClick={() => {
                start(editor, starter)
              }}
            >
              {starter.title}
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}
