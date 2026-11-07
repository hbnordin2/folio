import { Editor, type EditorOptions } from '@folio-editor/core'
import { type DependencyList, useEffect, useInsertionEffect, useRef, useState, useSyncExternalStore } from 'react'

export type UseEditorOptions = EditorOptions

/**
 * Create an editor for the component's lifetime. It is created once, after mount, and destroyed on
 * unmount; pass `deps` to recreate it when they change. Returns `null` until the editor exists.
 *
 * The editor does not re-render the component on every keystroke. Read changing values with
 * `useEditorState`, which re-renders only when the value it selects changes.
 */
export const useEditor = (options: UseEditorOptions = {}, deps: DependencyList = []): Editor | null => {
  const [editor, setEditor] = useState<Editor | null>(null)
  // The latest callbacks, so an inline `onUpdate` sees fresh props without recreating the editor.
  const latest = useRef(options)
  useInsertionEffect(() => {
    latest.current = options
  })
  const version = useDepsVersion(deps)

  useEffect(() => {
    const { element: _element, ...rest } = latest.current
    const handlers = Object.fromEntries(
      Object.keys(rest)
        .filter(key => /^on[A-Z]/.test(key))
        .map(key => [
          key,
          (payload: unknown) => {
            const handler: unknown = Reflect.get(latest.current, key)
            if (isHandler(handler)) handler(payload)
          },
        ]),
    )
    const instance = new Editor({ ...rest, ...handlers })
    setEditor(instance)
    return () => {
      instance.destroy()
      setEditor(null)
    }
  }, [version])

  return editor
}

const isHandler = (value: unknown): value is (payload: unknown) => void => typeof value === 'function'

const sameDeps = (a: DependencyList, b: DependencyList): boolean =>
  a.length === b.length && a.every((d, i) => Object.is(d, b[i]))

/** A number that changes whenever `deps` changes, compared item by item as React compares deps. */
const useDepsVersion = (deps: DependencyList): number => {
  const previous = useRef(deps)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (sameDeps(previous.current, deps)) return
    previous.current = deps
    setVersion(v => v + 1)
  }, [deps])
  return version
}

export interface UseEditorStateOptions<Selected> {
  readonly editor: Editor | null
  /** Picks the value to watch, such as `({ editor }) => editor.isActive('bold')`. */
  readonly selector: (props: { editor: Editor }) => Selected
  /** Whether two selected values are the same. Default `Object.is`. */
  readonly equalityFn?: (a: Selected, b: Selected) => boolean
}

/**
 * Subscribe to part of the editor's state. The component re-renders only when the selected value
 * changes, as TipTap 3's `useEditorState` does. Returns `null` while there is no editor.
 */
export const useEditorState = <Selected>({
  editor,
  selector,
  equalityFn = Object.is,
}: UseEditorStateOptions<Selected>): Selected | null => {
  const cache = useRef<{ editor: Editor | null; value: Selected | null }>({ editor: null, value: null })
  const select = (): Selected | null => {
    if (!editor || editor.isDestroyed) return null
    const next = selector({ editor })
    const previous = cache.current
    if (previous.editor === editor && previous.value !== null && equalityFn(previous.value, next)) return previous.value
    cache.current = { editor, value: next }
    return next
  }
  return useSyncExternalStore(
    notify =>
      editor
        ? editor.on('transaction', notify)
        : () => {
            // Without an editor there is nothing to listen to.
          },
    select,
    select,
  )
}
