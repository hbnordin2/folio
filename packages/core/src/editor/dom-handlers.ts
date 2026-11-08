import { type Extension as CodeMirrorExtension, Prec, type Transaction } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { documentPaste, FOLIO_MARKDOWN } from '../document/paste-hook.ts'
import { type FeatureNode, featureAt } from '../extension/fields.ts'
import type { Editor } from './editor.ts'

/**
 * Handlers for the editor's DOM events, TipTap's `editorProps`. Each returns `true` when it handled
 * the event, which stops the handlers after it and the editor's default.
 */
export interface DOMHandlers {
  /** `node` is the innermost feature at `pos`, with its fields, or `null`. */
  readonly click?: (props: {
    readonly editor: Editor
    readonly event: MouseEvent
    readonly pos: number
    readonly node: FeatureNode | null
  }) => unknown
  readonly drop?: (props: {
    readonly editor: Editor
    readonly event: DragEvent
    readonly pos: number
    readonly files: readonly File[]
  }) => unknown
  /** `markdown` is what the paste would insert: the converted HTML, or the plain text. */
  readonly paste?: (props: {
    readonly editor: Editor
    readonly event: ClipboardEvent
    readonly markdown: string
    readonly files: readonly File[]
  }) => unknown
  readonly keydown?: (props: { readonly editor: Editor; readonly event: KeyboardEvent }) => unknown
}

const pointerPos = (view: EditorView, event: MouseEvent): number =>
  view.posAtCoords({ x: event.clientX, y: event.clientY }, false)

/** What a paste would insert, and whether it came from converted HTML. */
interface PendingPaste {
  readonly event: ClipboardEvent
  readonly markdown: string
  readonly plain: string
  readonly converted: boolean
}

/** Insert a paste nobody handled, or leave a plain one to CodeMirror, which handles many cursors. */
const insertPaste = (editor: Editor, { event, markdown, plain, converted }: PendingPaste): boolean => {
  const payload = { editor, event, markdown }
  editor.emit('paste', payload)
  if (!converted && payload.markdown === plain) return false
  editor.view.dispatch(editor.view.state.replaceSelection(payload.markdown), {
    userEvent: 'input.paste',
    scrollIntoView: true,
  })
  return true
}

/**
 * The DOM handlers in order, `handlers` first, run before keymaps and CodeMirror's own handling.
 * Focus and blur become the editor's events here too.
 */
export const domHandlers = (editor: Editor, handlers: readonly DOMHandlers[]): CodeMirrorExtension =>
  Prec.highest(
    EditorView.domEventHandlers({
      focus: event => {
        editor.emit('focus', { editor, event })
      },
      blur: (event, view) => {
        // Focus moving into a widget's own field, such as a table cell, stays inside the editor.
        if (event.relatedTarget instanceof Node && view.dom.contains(event.relatedTarget)) return
        editor.emit('blur', { editor, event })
      },
      click: (event, view) => {
        const pos = pointerPos(view, event)
        const props = { editor, event, pos, node: featureAt(view.state, editor.extensionManager.syntaxNodes, pos) }
        return handlers.some(h => h.click?.(props) === true)
      },
      drop: (event, view) => {
        const props = {
          editor,
          event,
          pos: pointerPos(view, event),
          files: [...(event.dataTransfer?.files ?? [])],
        }
        editor.emit('drop', props)
        return handlers.some(h => h.drop?.(props) === true)
      },
      keydown: event => handlers.some(h => h.keydown?.({ editor, event }) === true),
      paste: event => {
        const data = event.clipboardData
        if (!data) return false
        const html = data.getData('text/html')
        const plain = data.getData('text/plain')
        const converted = html === '' ? null : editor.extensionManager.pasteHTML(html)
        const markdown = converted ?? plain
        const props = { editor, event, markdown, files: [...data.files] }
        if (handlers.some(h => h.paste?.(props) === true)) return true
        const inDocument = editor.view.state.facet(documentPaste)
        if (inDocument) {
          return inDocument(editor.view, {
            markdown,
            converted: converted !== null,
            folio: data.getData(FOLIO_MARKDOWN),
          })
        }
        return insertPaste(editor, { event, markdown, plain, converted: converted !== null })
      },
    }),
  )

/** Emit `delete` for each range of text `transaction` removes, in the document before it. */
export const emitDeletions = (editor: Editor, transaction: Transaction): void => {
  transaction.changes.iterChanges((from, to) => {
    if (to > from)
      editor.emit('delete', { editor, transaction, from, to, text: transaction.startState.sliceDoc(from, to) })
  })
}
