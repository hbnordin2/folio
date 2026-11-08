import { type Editor, findState } from '@folio-editor/core'
import { useCurrentEditor, useEditorState } from '@folio-editor/react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { Input } from '../primitives/input.tsx'

interface Position {
  readonly current: number
  readonly count: number
}

const samePosition = (a: Position, b: Position): boolean => a.current === b.current && a.count === b.count

/** The current match and how many there are, re-rendering only when they change. */
const useFindPosition = (editor: Editor): Position =>
  useEditorState({
    editor,
    selector: ({ editor: e }): Position => {
      const s = findState(e.state)
      return { current: s.current, count: s.matches.length }
    },
    equalityFn: samePosition,
  }) ?? { current: -1, count: 0 }

/** The search box, its count, previous, next, match case and close. */
const FindRow = ({ editor, close }: { readonly editor: Editor; readonly close: () => void }): ReactNode => {
  const [query, setQuery] = useState('')
  const [caseSensitive, setCaseSensitive] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  const position = useFindPosition(editor)
  // The bar opens to type in, as Docs' does.
  useEffect(() => {
    box.current?.focus()
  }, [])
  const run = (next: string, sensitive: boolean): void => {
    setQuery(next)
    setCaseSensitive(sensitive)
    editor.commands.findText(next, { caseSensitive: sensitive })
  }
  return (
    <div className="folio-ui-find-row">
      <Input
        ref={box}
        aria-label="Find"
        placeholder="Find in document"
        value={query}
        onChange={event => {
          run(event.target.value, caseSensitive)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') close()
          if (event.key !== 'Enter') return
          event.preventDefault()
          if (event.shiftKey) editor.commands.findPrevious()
          else editor.commands.findNext()
        }}
      />
      <span className="folio-ui-find-count" aria-live="polite">
        {query === '' ? '' : `${String(position.current + 1)} of ${String(position.count)}`}
      </span>
      <Button tooltip="Previous" onClick={() => editor.commands.findPrevious()}>
        <Icon name="chevron-up" />
      </Button>
      <Button tooltip="Next" onClick={() => editor.commands.findNext()}>
        <Icon name="chevron-down" />
      </Button>
      <Button
        tooltip="Match case"
        active={caseSensitive}
        onClick={() => {
          run(query, !caseSensitive)
        }}
      >
        Aa
      </Button>
      <Button tooltip="Close" onClick={close}>
        <Icon name="x" />
      </Button>
    </div>
  )
}

/** The replacement box, Replace and Replace all. */
const ReplaceRow = ({ editor, close }: { readonly editor: Editor; readonly close: () => void }): ReactNode => {
  const [replacement, setReplacement] = useState('')
  return (
    <div className="folio-ui-find-row">
      <Input
        aria-label="Replace with"
        placeholder="Replace with"
        value={replacement}
        onChange={event => {
          setReplacement(event.target.value)
        }}
        onKeyDown={event => {
          if (event.key === 'Escape') close()
        }}
      />
      <Button onClick={() => editor.commands.replace(replacement)}>Replace</Button>
      <Button onClick={() => editor.commands.replaceAll(replacement)}>Replace all</Button>
    </div>
  )
}

/**
 * Google Docs' find bar at the top right: Mod-F finds, Mod-H also replaces. It shows "2 of 5",
 * steps with Enter and Shift+Enter, and closes on Escape.
 */
export const FindBar = (): ReactNode => {
  const editor = useCurrentEditor()
  const [open, setOpen] = useState<'find' | 'replace' | null>(null)
  useEffect(
    () =>
      editor?.on('dialog', ({ name }) => {
        if (name === 'replace') setOpen('replace')
        else if (name === 'find') setOpen(current => current ?? 'find')
      }),
    [editor],
  )
  if (!editor || open === null) return null
  const close = (): void => {
    editor.commands.clearFind()
    setOpen(null)
    editor.view.focus()
  }
  return (
    <div className="folio-theme folio-ui-find" role="search" aria-label="Find in document">
      <FindRow editor={editor} close={close} />
      {open === 'replace' ? <ReplaceRow editor={editor} close={close} /> : null}
    </div>
  )
}
