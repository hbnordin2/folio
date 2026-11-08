import type { Editor } from '@folio-editor/core'
import { useCurrentEditor, useEditorState } from '@folio-editor/react'
import type { ReactNode } from 'react'

interface OutlineEntry {
  readonly text: string
  readonly level: number
  readonly from: number
}

const entriesOf = (editor: Editor): OutlineEntry[] =>
  editor.$nodes('heading').map(h => ({ text: h.text.trim(), level: Number(h.fields['level']), from: h.from }))

const sameEntries = (a: readonly OutlineEntry[], b: readonly OutlineEntry[]): boolean =>
  a.length === b.length &&
  a.every((e, i) => {
    const other = b.at(i)
    return e.text === other?.text && e.level === other.level && e.from === other.from
  })

/** How far each heading level indents in the outline. */
const INDENT_REM = 0.75

/**
 * Docs' document outline: the headings, indented by level, the one the cursor is under marked, and
 * a click jumps to it.
 */
export const DocumentOutline = (): ReactNode => {
  const editor = useCurrentEditor()
  const entries = useEditorState({ editor, selector: ({ editor: e }) => entriesOf(e), equalityFn: sameEntries }) ?? []
  const head = useEditorState({ editor, selector: ({ editor: e }) => e.state.selection.main.head }) ?? 0
  const current = entries.findLast(e => e.from <= head)
  return (
    <nav className="folio-theme folio-ui-outline" aria-label="Document outline">
      <h2 className="folio-ui-outline-title">Outline</h2>
      {entries.length === 0 ? (
        <p className="folio-ui-outline-empty">Headings you add to the document will appear here.</p>
      ) : (
        <ul>
          {entries.map(entry => (
            <li key={entry.from} style={{ paddingInlineStart: `${String((entry.level - 1) * INDENT_REM)}rem` }}>
              <button
                type="button"
                className="folio-ui-outline-item"
                aria-current={entry === current ? 'location' : undefined}
                onClick={() => {
                  if (!editor) return
                  const line = editor.state.doc.lineAt(entry.from)
                  editor.chain().focus().setTextSelection(line.to).run()
                }}
              >
                {entry.text === '' ? 'Untitled heading' : entry.text}
              </button>
            </li>
          ))}
        </ul>
      )}
    </nav>
  )
}
