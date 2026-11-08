import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'

export interface FileHandlerOptions {
  /** Upload a file and resolve to its URL. Without it, the extension does nothing. */
  readonly upload: ((file: File) => Promise<string>) | null
  /** MIME types to take, such as `image/png` or `image/*`. Default images, audio and video. */
  readonly accept: readonly string[]
  /** Called with each upload that fails; that file inserts nothing. */
  readonly onError: (error: unknown, file: File) => void
}

const accepts = (patterns: readonly string[], type: string): boolean =>
  patterns.some(p => (p.endsWith('/*') ? type.startsWith(p.slice(0, -1)) : type === p))

/** A destination as Markdown writes it: in `<…>` when it holds a space or a parenthesis. */
const destination = (url: string): string => (/[\s()]/.test(url) ? `<${url}>` : url)

/**
 * Upload `files` and insert them at `pos`, moved through every edit made while the uploads run,
 * so the document never holds a placeholder.
 */
const insertUploads = async (editor: Editor, files: readonly File[], pos: number, options: FileHandlerOptions) => {
  const { upload, onError } = options
  if (!upload) return
  let at = pos
  const stop = editor.on('transaction', ({ transaction }) => {
    at = transaction.changes.mapPos(at, 1)
  })
  const urls = await Promise.all(
    files.map(async file => {
      try {
        return await upload(file)
      } catch (error) {
        onError(error, file)
        return null
      }
    }),
  )
  stop()
  const images = urls.filter(url => url !== null).map(url => `![](${destination(url)})`)
  if (images.length === 0 || editor.isDestroyed) return
  const insert = images.join('\n\n')
  editor.view.dispatch({
    changes: { from: at, insert },
    selection: { anchor: at + insert.length },
    userEvent: 'input.drop',
  })
}

/**
 * Turns pasted and dropped files into `![](url)` through your `upload` function, which `Image` draws
 * as an image or a player by the URL. Files it does not
 * accept are left to the editor.
 */
export const FileHandler: Extension<FileHandlerOptions> = Extension.create<FileHandlerOptions>({
  name: 'fileHandler',
  addOptions: () => ({
    upload: null,
    accept: ['image/*', 'audio/*', 'video/*'],
    // Without an `onError`, a failure reaches the page's error reporting, as an uncaught error would.
    onError: error => {
      reportError(error)
    },
  }),
  addDOMHandlers() {
    const { options, editor } = this
    const take = (files: readonly File[], pos: number): boolean => {
      const accepted = files.filter(f => accepts(options.accept, f.type))
      if (accepted.length === 0 || !options.upload) return false
      void insertUploads(editor, accepted, pos, options)
      return true
    }
    return {
      paste: ({ files }) => take(files, editor.state.selection.main.head),
      drop: ({ files, pos }) => take(files, pos),
    }
  },
})
