import type { Editor } from '@folio-editor/core'

/** The clipboard's HTML and plain text, as a paste event would carry them. */
const readClipboard = async (plain: boolean): Promise<DataTransfer> => {
  const data = new DataTransfer()
  if (plain) {
    data.setData('text/plain', await navigator.clipboard.readText())
    return data
  }
  const items = await navigator.clipboard.read()
  for (const item of items) {
    const types = item.types.filter(t => t === 'text/html' || t === 'text/plain')
    for (const type of types) {
      const blob = await item.getType(type)
      data.setData(type, await blob.text())
    }
  }
  return data
}

/** Paste what the clipboard holds through the editor's own paste handling, as a keyboard paste would. */
export const pasteFromClipboard = async (editor: Editor, plain: boolean): Promise<void> => {
  const data = await readClipboard(plain)
  editor.view.focus()
  editor.view.contentDOM.dispatchEvent(
    new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
  )
}

/**
 * Copy the selection as a keyboard copy would: the editor's copy handling fills the formats, which
 * then go to the system clipboard.
 */
export const copyToClipboard = async (editor: Editor): Promise<void> => {
  const data = new DataTransfer()
  editor.view.focus()
  editor.view.contentDOM.dispatchEvent(
    new ClipboardEvent('copy', { clipboardData: data, bubbles: true, cancelable: true }),
  )
  const html = data.getData('text/html')
  const text = data.getData('text/plain')
  const formats: Record<string, Blob> = { 'text/plain': new Blob([text], { type: 'text/plain' }) }
  if (html !== '') formats['text/html'] = new Blob([html], { type: 'text/html' })
  await navigator.clipboard.write([new ClipboardItem(formats)])
}
