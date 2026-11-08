import { useCurrentEditor } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'
import { downloadDocument, printDocument } from './document-files.ts'

/** Print, as Docs' toolbar has it. */
export const PrintButton = (): ReactNode => {
  const editor = useCurrentEditor()
  return (
    <Button
      tooltip="Print"
      shortcut="Mod-p"
      disabled={!editor}
      onClick={() => {
        if (editor) printDocument(editor)
      }}
    >
      <Icon name="printer" />
    </Button>
  )
}

/** Download the document as a Markdown file. */
export const DownloadButton = ({ fileName = 'document.md' }: { readonly fileName?: string }): ReactNode => {
  const editor = useCurrentEditor()
  return (
    <Button
      tooltip="Download as Markdown"
      disabled={!editor}
      onClick={() => {
        if (editor) downloadDocument(editor, 'markdown', fileName.replace(/\.md$/, ''))
      }}
    >
      <Icon name="download" />
    </Button>
  )
}
