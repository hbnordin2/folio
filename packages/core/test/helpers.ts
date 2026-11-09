import { EditorView } from '@codemirror/view'
import { Editor, type EditorOptions, StarterKit } from '@folio-editor/core'
import { onTestFinished } from 'vitest'

/** A mounted editor with the StarterKit, destroyed after the test. */
export function makeEditor(content: string, options: EditorOptions = {}): Editor {
  const element = document.createElement('div')
  document.body.append(element)
  const editor = new Editor({ element, content, extensions: [StarterKit], ...options })
  onTestFinished(() => {
    editor.destroy()
    document.body.replaceChildren()
  })
  return editor
}

/** Type `text` at the cursor through the editor's input handlers, as CodeMirror does for keystrokes. */
export const typeChars = (editor: Editor, text: string): void => {
  for (const ch of text) {
    const view = editor.view
    const { from, to } = view.state.selection.main
    const handlers = view.state.facet(EditorView.inputHandler)
    const insert = () => view.state.update({ changes: { from, to, insert: ch }, selection: { anchor: from + 1 } })
    if (handlers.every(handler => !handler(view, from, to, ch, insert))) view.dispatch(insert())
  }
}

/** The text the reader sees: the editable content without hidden syntax. */
export function visibleText(editor: Editor): string {
  return Array.from(editor.view.contentDOM.querySelectorAll('.cm-line'), line => line.textContent).join('\n')
}

/** Focus the editor with the cursor at `pos`, and wait for the focus to reach the editor state. */
export async function focusAt(editor: Editor, pos: number): Promise<void> {
  editor.focusNow(pos)
  await until(() => editor.isFocused)
}

/** Resolve once `check` passes, failing after the test's own deadline rather than a sleep. */
export async function until(check: () => boolean): Promise<void> {
  while (!check()) await new Promise(requestAnimationFrame)
}

/** The markdown-relative positions of a substring, for placing the cursor. */
export function indexIn(editor: Editor, text: string, offset = 0): number {
  const at = editor.getMarkdown().indexOf(text)
  if (at === -1) throw new Error(`"${text}" is not in the document`)
  return at + offset
}

/** CodeMirror's "Mod": Command on macOS, Control elsewhere. */
export const mod: { metaKey: true } | { ctrlKey: true } = /Mac|iP(?:hone|ad)/.test(navigator.platform)
  ? { metaKey: true }
  : { ctrlKey: true }

/** Press a CodeMirror key name such as `Mod-Shift-x` on the editor. */
export const press = (target: HTMLElement, shortcut: string): void => {
  const parts = shortcut.split('-')
  const key = parts.at(-1) ?? ''
  target.dispatchEvent(
    new KeyboardEvent('keydown', {
      key,
      ...(parts.includes('Mod') && mod),
      shiftKey: parts.includes('Shift'),
      altKey: parts.includes('Alt'),
      bubbles: true,
      cancelable: true,
    }),
  )
}

/** The table cell at `row` and `column`; row -1 is the header. */
export const cellAt = (editor: Editor, row = 0, column = 0): HTMLElement => {
  const cell = editor.view.contentDOM.querySelector<HTMLElement>(
    `.folio-table-cell[data-row="${CSS.escape(String(row))}"][data-column="${CSS.escape(String(column))}"]`,
  )
  if (!cell) throw new Error(`no cell at ${String(row)}, ${String(column)}`)
  return cell
}
