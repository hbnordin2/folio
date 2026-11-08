import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import { type Extension as CodeMirrorExtension, Prec } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import type { MarkdownExtension } from '@lezer/markdown'
import type { ExtensionManager } from '../extension/extension-manager.ts'
import { focusState, trackFocus } from '../preview/focus-state.ts'
import type { Editor } from './editor.ts'
import { emitTransaction } from './editor-setup.ts'

/** The block parsers of CommonMark and GFM, which an inline editor's text never has. */
const BLOCK_PARSERS = [
  'LinkReference',
  'IndentedCode',
  'FencedCode',
  'Blockquote',
  'HorizontalRule',
  'BulletList',
  'OrderedList',
  'ATXHeading',
  'HTMLBlock',
  'SetextHeading',
  'Table',
  'TaskList',
]

/** `extensions` with their block parsers taken out, keeping their inline syntax. */
const withoutBlocks = (extensions: readonly MarkdownExtension[]): MarkdownExtension[] =>
  extensions.map(extension => ('map' in extension ? withoutBlocks(extension) : { ...extension, parseBlock: [] }))

/**
 * What an inline editor holds: the Markdown grammar with inline syntax only, the current mode's
 * drawing and rules, and the shortcuts with a modifier. Plain keys such as Enter are left to its
 * owner, as extensions' bindings for them would act on the document's selection. Its selection
 * changes are the editor's events; its edits reach the editor through what its owner writes.
 */
export const inlineEditorExtensions = (
  editor: Editor,
  manager: ExtensionManager,
  mode: CodeMirrorExtension,
): CodeMirrorExtension => [
  markdown({
    base: markdownLanguage,
    addKeymap: false,
    extensions: [...withoutBlocks(manager.markdownSyntax), { remove: BLOCK_PARSERS }],
  }),
  focusState,
  trackFocus,
  EditorView.lineWrapping,
  mode,
  Prec.high(keymap.of(manager.modifierShortcuts)),
  EditorView.updateListener.of(update => {
    if (update.docChanged) return
    for (const transaction of update.transactions) emitTransaction(editor, transaction, false)
  }),
]
