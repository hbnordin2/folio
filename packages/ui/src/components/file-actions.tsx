import { type Editor, renderToHTML } from '@folio-editor/core'
import { useCurrentEditor } from '@folio-editor/react'
import type { ReactNode } from 'react'
import { Icon } from '../icons.tsx'
import { Button } from '../primitives/button.tsx'

/**
 * Print the whole document. The editor draws only what is on screen, so the document is drawn in
 * full with `renderToHTML` into a frame that carries the page's stylesheets.
 */
const printDocument = (editor: Editor): void => {
  // The flattened list already holds every bundled extension, so none brings its bundle again.
  const extensions = editor.extensionManager.extensions.map(ext => ext.extend({ addExtensions: () => [] }))
  const body = renderToHTML(editor.getMarkdown(), extensions)
  const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'), el => el.outerHTML).join('')
  const frame = document.createElement('iframe')
  frame.className = 'folio-ui-print-frame'
  frame.addEventListener('load', () => {
    const win = frame.contentWindow
    if (!win) return
    win.addEventListener('afterprint', () => {
      frame.remove()
    })
    win.focus()
    win.print()
  })
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8">${styles}</head><body class="folio-theme folio-print">${body}</body></html>`
  document.body.append(frame)
}

const download = (editor: Editor, name: string): void => {
  const url = URL.createObjectURL(new Blob([editor.getMarkdown()], { type: 'text/markdown' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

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
        if (editor) download(editor, fileName)
      }}
    >
      <Icon name="download" />
    </Button>
  )
}
