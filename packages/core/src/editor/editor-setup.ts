import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  type Extension as CodeMirrorExtension,
  Compartment,
  EditorSelection,
  EditorState,
  StateEffect,
  type Transaction,
} from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { ExtensionManager } from '../extension/extension-manager.ts'
import { focusState, trackFocus } from '../preview/focus-state.ts'
import { mergeAttributes } from '../preview/preview-context.ts'
import { previewEngine, type ResolvedPreview, resolvePreview } from '../preview/preview-plugin.ts'
import { type DOMHandlers, domHandlers, emitDeletions } from './dom-handlers.ts'
import type { Editor } from './editor.ts'
import { reportOnce } from './report-error.ts'
import type { EditorOptions, FocusPosition } from './types.ts'

export const editableExtensions = (editable: boolean): CodeMirrorExtension => [
  EditorView.editable.of(editable),
  EditorState.readOnly.of(!editable),
]

/** The editable element's attributes, fixed or worked out from the state on every update. */
export const contentAttributes = (attributes: EditorOptions['attributes']): CodeMirrorExtension =>
  typeof attributes === 'function'
    ? EditorView.contentAttributes.of(view => mergeAttributes({ class: 'folio-content' }, attributes(view.state)))
    : EditorView.contentAttributes.of(mergeAttributes({ class: 'folio-content' }, attributes))

/** The preview for the manager's extensions, and its engines for Live and document mode. */
export interface Previews {
  readonly resolved: ResolvedPreview
  readonly live: CodeMirrorExtension
  readonly document: CodeMirrorExtension
}

export const previewFor = (editor: Editor, manager: ExtensionManager): Previews => {
  const resolved = resolvePreview(manager.preview, {
    views: manager.nodeViews,
    globalAttributes: manager.globalAttributes,
    syntaxNodes: manager.syntaxNodes,
    report: (key, error, source) => {
      reportOnce(editor, key, error, source)
    },
  })
  return {
    resolved,
    live: previewEngine(resolved, { document: false }),
    document: previewEngine(resolved, { document: true }),
  }
}

/** Everything the extensions contribute apart from the preview: grammar, DOM handlers, keymaps, raw extensions. */
export const featureExtensions = (
  editor: Editor,
  manager: ExtensionManager,
  handlers: DOMHandlers | undefined,
): CodeMirrorExtension => [
  markdown({ base: markdownLanguage, extensions: manager.markdownSyntax, codeLanguages: manager.codeLanguages }),
  domHandlers(editor, [...(handlers ? [handlers] : []), ...manager.domHandlers]),
  ...manager.codeMirrorExtensions,
]

/** Emit the editor's and extensions' events for one transaction of an update. */
export const emitTransaction = (editor: Editor, transaction: Transaction, docChanged: boolean): void => {
  const payload = { editor, transaction }
  editor.emit('transaction', payload)
  editor.extensionManager.emit('onTransaction', payload)
  if (transaction.docChanged) {
    emitDeletions(editor, transaction)
    editor.emit('update', payload)
    editor.extensionManager.emit('onUpdate', payload)
  } else if (!docChanged && transaction.selection !== undefined) {
    editor.emit('selectionUpdate', payload)
    editor.extensionManager.emit('onSelectionUpdate', payload)
  }
}

/** The editor's first state: `parts`, focus tracking, line wrapping and the editor's events. */
export const editorState = (editor: Editor, doc: string, parts: readonly CodeMirrorExtension[]): EditorState =>
  EditorState.create({
    doc,
    extensions: [
      ...parts,
      focusState,
      trackFocus,
      EditorView.lineWrapping,
      EditorView.updateListener.of(update => {
        for (const transaction of update.transactions) emitTransaction(editor, transaction, update.docChanged)
      }),
    ],
  })

/** Focus `view`, moving the cursor as `position` says. */
export const focusAt = (view: EditorView, position: FocusPosition): void => {
  view.focus()
  const length = view.state.doc.length
  if (position === 'all') {
    view.dispatch({ selection: EditorSelection.single(0, length) })
    return
  }
  const anchor =
    position === 'start'
      ? 0
      : position === 'end'
        ? length
        : typeof position === 'number'
          ? Math.min(position, length)
          : null
  if (anchor !== null) view.dispatch({ selection: { anchor }, scrollIntoView: true })
}

/** Add `extensions` to the running editor. Returns a function that removes them again. */
export const appendRemovably = (editor: Editor, extensions: CodeMirrorExtension): (() => void) => {
  const compartment = new Compartment()
  editor.view.dispatch({ effects: StateEffect.appendConfig.of(compartment.of(extensions)) })
  return () => {
    if (!editor.isDestroyed) editor.view.dispatch({ effects: compartment.reconfigure([]) })
  }
}

/** The error for `configureExtension` with a name no installed extension has. */
export const noSuchExtension = (name: string): Error =>
  new Error(
    `Folio: no extension is named "${name}". configureExtension() changes an installed extension; add new ones with registerExtension().`,
  )
