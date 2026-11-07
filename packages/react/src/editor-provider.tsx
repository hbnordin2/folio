import type { Editor } from '@folio-editor/core'
import type { ReactNode } from 'react'
import { EditorContext } from './editor-context.ts'

export interface EditorProviderProps {
  readonly editor: Editor | null
  readonly children?: ReactNode
}

/** Makes `editor` available to every hook and component below, as TipTap's `EditorProvider` does. */
export const EditorProvider = ({ editor, children }: EditorProviderProps): ReactNode => (
  <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>
)
