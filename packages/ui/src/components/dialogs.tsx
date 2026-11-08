import type { Editor } from '@folio-editor/core'
import { formatShortcut, useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Input } from '../primitives/input.tsx'
import { Modal } from '../primitives/modal.tsx'

const countWords = (text: string): number => text.split(/\s+/).filter(word => word !== '').length

/** Characters as a reader counts them: an emoji or an accented letter is one. */
const countCharacters = (text: string): number => {
  let count = 0
  const segments = new Intl.Segmenter().segment(text)
  for (const _ of segments) count++
  return count
}

/** Docs' word count: for the selection when there is one, otherwise the document. */
const WordCount = ({ editor, onClose }: { readonly editor: Editor; readonly onClose: () => void }): ReactNode => {
  const { from, to, empty } = editor.state.selection.main
  const text = empty ? editor.getText() : editor.getText({ from, to })
  const rows: readonly [string, number][] = [
    ['Words', countWords(text)],
    ['Characters', countCharacters(text.replaceAll('\n', ''))],
    ['Characters excluding spaces', countCharacters(text.replaceAll(/\s/g, ''))],
  ]
  return (
    <Modal label="Word count" onClose={onClose}>
      {empty ? null : <p className="folio-ui-modal-note">Counts for the selected text.</p>}
      <table className="folio-ui-count-table">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  )
}

/** Shortcuts beyond the features' own: the keys document mode adds. */
const EXTRA: readonly { readonly label: string; readonly shortcut: string }[] = [
  { label: 'Show Markdown of the block', shortcut: 'Mod-Alt-/' },
  { label: 'New line in the paragraph', shortcut: 'Shift-Enter' },
]

/** Docs' keyboard shortcut list: every installed feature's shortcut, searchable. */
const Shortcuts = ({ editor, onClose }: { readonly editor: Editor; readonly onClose: () => void }): ReactNode => {
  const [query, setQuery] = useState('')
  const all: { label: string; shortcut: string }[] = []
  for (const meta of editor.extensionManager.meta.values()) {
    if (meta.shortcut !== undefined) all.push({ label: meta.label, shortcut: meta.shortcut })
  }
  all.push(...EXTRA)
  const shown = all.filter(s => s.label.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Modal label="Keyboard shortcuts" onClose={onClose}>
      <Input
        aria-label="Search shortcuts"
        placeholder="Search shortcuts"
        value={query}
        onChange={event => {
          setQuery(event.target.value)
        }}
      />
      <table className="folio-ui-count-table">
        <tbody>
          {shown.map(s => (
            <tr key={`${s.label}-${s.shortcut}`}>
              <th scope="row">{s.label}</th>
              <td>
                <kbd className="folio-ui-kbd">{formatShortcut(s.shortcut)}</kbd>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Modal>
  )
}

/** Opens the dialog the editor asks for: word count (Mod-Shift-C) and keyboard shortcuts (Mod-/). */
export const EditorDialogs = (): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState<string | null>(null)
  useEffect(
    () =>
      editor?.on('dialog', ({ name }) => {
        setOpen(name)
      }),
    [editor],
  )
  if (!editor || open === null) return null
  const close = (): void => {
    setOpen(null)
  }
  if (open === 'wordCount') return <WordCount editor={editor} onClose={close} />
  if (open === 'shortcuts') return <Shortcuts editor={editor} onClose={close} />
  return null
}
