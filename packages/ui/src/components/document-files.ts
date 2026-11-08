import { type Editor, renderToHTML } from '@folio-editor/core'

/** The whole document drawn as HTML with the editor's classes, from its own extensions. */
const documentHTML = (editor: Editor): string => {
  // The flattened list already holds every bundled extension, so none brings its bundle again.
  const extensions = editor.extensionManager.extensions.map(ext => ext.extend({ addExtensions: () => [] }))
  return renderToHTML(editor.getMarkdown(), extensions)
}

/** The page's stylesheets, so a printed or saved document looks as it does in the editor. */
const pageStyles = (): string =>
  Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'), el => el.outerHTML).join('')

/**
 * Print the whole document. The editor draws only what is on screen, so the document is drawn in
 * full with `renderToHTML` into a frame that carries the page's stylesheets.
 */
export const printDocument = (editor: Editor): void => {
  const body = documentHTML(editor)
  const styles = pageStyles()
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

/** What File › Download offers, as Docs' Download submenu does. */
export type DownloadFormat = 'markdown' | 'html' | 'text'

const FORMATS: Readonly<Record<DownloadFormat, { extension: string; type: string; body: (editor: Editor) => string }>> =
  {
    markdown: { extension: 'md', type: 'text/markdown', body: e => e.getMarkdown() },
    html: {
      extension: 'html',
      type: 'text/html',
      body: e =>
        `<!doctype html><html><head><meta charset="utf-8">${pageStyles()}</head><body class="folio-theme">${documentHTML(e)}</body></html>`,
    },
    text: { extension: 'txt', type: 'text/plain', body: e => e.getText() },
  }

/** Save the document as `name` with the format's extension: Markdown, a web page or plain text. */
export const downloadDocument = (editor: Editor, format: DownloadFormat, name = 'document'): void => {
  const { extension, type, body } = FORMATS[format]
  const url = URL.createObjectURL(new Blob([body(editor)], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.${extension}`
  link.click()
  URL.revokeObjectURL(url)
}
