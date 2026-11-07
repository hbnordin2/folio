import type { Editor } from '@folio-editor/core'
import { type Context, createContext, useContext } from 'react'

export const EditorContext: Context<Editor | null> = createContext<Editor | null>(null)

/** The editor from the nearest `EditorProvider`, or `null` outside one or before it exists. */
export const useCurrentEditor = (): Editor | null => useContext(EditorContext)

/** The editor passed in, or else the one from context. Hooks take an optional editor this way. */
export const useResolvedEditor = (editor?: Editor | null): Editor | null => {
  const fromContext = useContext(EditorContext)
  return editor ?? fromContext
}
