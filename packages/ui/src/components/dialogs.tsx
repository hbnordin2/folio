import type { Editor } from '@folio-editor/core'
import { formatShortcut, useCurrentEditor } from '@folio-editor/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Input } from '../primitives/input.tsx'
import { Modal } from '../primitives/modal.tsx'
import { ImageDialog } from './insert-menu.tsx'
import { PreferencesDialog } from './preferences.tsx'
import { DEFAULT_PREFERENCES, type Preferences } from './preferences-state.ts'

const countWords = (text: string): number => text.split(/\s+/).filter(word => word !== '').length

/** Characters as a reader counts them: an emoji or an accented letter is one. */
const countCharacters = (text: string): number => {
  let count = 0
  const segments = new Intl.Segmenter().segment(text)
  for (const _ of segments) count++
  return count
}

/** Docs' word count: for the selection when there is one, otherwise the document. */
const WordCount = ({
  editor,
  live,
  onClose,
}: {
  readonly editor: Editor
  readonly live: LiveCount | undefined
  readonly onClose: () => void
}): ReactNode => {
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
      {live ? (
        <label className="folio-ui-check">
          <input
            type="checkbox"
            checked={live.shown}
            onChange={event => {
              live.set(event.target.checked)
            }}
          />
          <span>Display word count while typing</span>
        </label>
      ) : null}
    </Modal>
  )
}

/** Docs' "Display word count while typing": whether the count shows, and how to change it. */
interface LiveCount {
  readonly shown: boolean
  readonly set: (shown: boolean) => void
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

export interface EditorDialogsProps {
  /** Upload a file and resolve to its URL, for the image and media dialogs' upload. */
  readonly upload?: ((file: File) => Promise<string>) | undefined
  /** Offers "Display word count while typing" in the word count dialog. */
  readonly liveCount?: LiveCount | undefined
}

/**
 * Opens the dialog the editor asks for: word count (Mod-Shift-C), keyboard shortcuts (Mod-/),
 * preferences, and inserting an image or audio and video.
 */
export const EditorDialogs = ({ upload, liveCount }: EditorDialogsProps = {}): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState<string | null>(null)
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES)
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
  if (open === 'wordCount') return <WordCount editor={editor} live={liveCount} onClose={close} />
  if (open === 'shortcuts') return <Shortcuts editor={editor} onClose={close} />
  if (open === 'image' || open === 'media') return <ImageDialog kind={open} upload={upload} onClose={close} />
  if (open === 'preferences') {
    return <PreferencesDialog editor={editor} preferences={preferences} onChange={setPreferences} onClose={close} />
  }
  return null
}
