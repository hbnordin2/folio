import { Editor } from '../editor/editor.ts'
import type { AnyExtension } from '../extension/extension.ts'
import { resolvePreview } from '../preview/preview-plugin.ts'
import { serializeState } from './serialize.ts'

/**
 * Draw `markdown` as the editor draws it without focus, with the same classes, so
 * `@folio-editor/core/style.css` gives it the same look: for previews, emails and printing. It
 * needs a DOM, because widgets draw themselves with one: a browser, or a DOM implementation such
 * as happy-dom on a server. Node views are not drawn; their preview handlers' drawing is.
 */
export const renderToHTML = (markdown: string, extensions: readonly AnyExtension[]): string => {
  const editor = new Editor({ content: markdown, extensions })
  try {
    const manager = editor.extensionManager
    const resolved = resolvePreview(manager.preview, {
      globalAttributes: manager.globalAttributes,
      syntaxNodes: manager.syntaxNodes,
    })
    return serializeState(editor.state, editor.view, resolved)
  } finally {
    editor.destroy()
  }
}
