import type { Editor } from './editor.ts'

const reported = new WeakMap<Editor, WeakSet<object>>()

/**
 * Report `error` from `key` (a preview handler or node view renderer) once per editor: to the
 * editor's `error` event, or to the page's error reporting when nothing listens.
 */
export const reportOnce = (editor: Editor, key: object, error: unknown, source: string): void => {
  const seen = reported.get(editor) ?? new WeakSet<object>()
  reported.set(editor, seen)
  if (seen.has(key)) return
  seen.add(key)
  if (editor.listens('error')) editor.emit('error', { editor, error, source })
  else reportError(error)
}
