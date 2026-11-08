import { indentLess, indentMore } from '@codemirror/commands'
import type { EditorState } from '@codemirror/state'
import { clearFormattingChanges } from '../document/clear-formatting.ts'
import { inline } from '../editor/command-targets.ts'
import { Extension } from '../extension/extension.ts'
import { ancestorAt } from '../helpers/syntax.ts'

const inList = (state: EditorState): boolean => ancestorAt(state, state.selection.main.head, 'ListItem', -1) !== null

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    docsKeymap: {
      /** Remove inline formatting from the selection, keeping the text and links. Mod-\. */
      clearFormatting: () => ReturnType
      /** Indent the selected list items a level. Mod-]. */
      indent: () => ReturnType
      /** Outdent the selected list items a level. Mod-[. */
      outdent: () => ReturnType
      /**
       * Ask the UI to open a dialog, such as `wordCount` (Mod-Shift-C) or `shortcuts` (Mod-/), with
       * the `dialog` event. False when nothing listens.
       */
      openDialog: (name: string) => ReturnType
    }
  }
}

const CLEAR = 'Mod-\\'
const INDENT = 'Mod-]'
const OUTDENT = 'Mod-['
const WORD_COUNT = 'Mod-Shift-c'
const SHORTCUTS = 'Mod-/'

/** Google Docs' keyboard shortcuts that Markdown can carry, with the commands behind them. */
export const DocsKeymap: Extension = Extension.create({
  name: 'docsKeymap',
  addMeta: () => ({
    clearFormatting: { label: 'Clear formatting', icon: 'remove-formatting', shortcut: CLEAR, group: 'Text' },
    indent: { label: 'Increase indent', icon: 'indent-increase', shortcut: INDENT, group: 'Lists' },
    outdent: { label: 'Decrease indent', icon: 'indent-decrease', shortcut: OUTDENT, group: 'Lists' },
    wordCount: { label: 'Word count', icon: 'hash', shortcut: WORD_COUNT },
    shortcuts: { label: 'Keyboard shortcuts', icon: 'keyboard', shortcut: SHORTCUTS },
  }),
  addCommands: () => ({
    clearFormatting: () =>
      inline(({ state, dispatch }) => {
        const { from, to } = state.selection.main
        const changes = clearFormattingChanges(state, from, to)
        if (changes.length === 0) return false
        dispatch?.({ changes, userEvent: 'input.format' })
        return true
      }),
    indent:
      () =>
      ({ editor, dispatch }) =>
        inList(editor.state) && (dispatch === undefined || indentMore(editor.view)),
    outdent:
      () =>
      ({ editor, dispatch }) =>
        inList(editor.state) && (dispatch === undefined || indentLess(editor.view)),
    openDialog:
      name =>
      ({ editor, dispatch }) => {
        if (!editor.listens('dialog')) return false
        if (dispatch) editor.emit('dialog', { editor, name })
        return true
      },
  }),
  addKeyboardShortcuts: () => ({
    [CLEAR]: ({ editor }) => editor.commands.clearFormatting(),
    [INDENT]: ({ editor }) => editor.commands.indent(),
    [OUTDENT]: ({ editor }) => editor.commands.outdent(),
    [WORD_COUNT]: ({ editor }) => editor.commands.openDialog('wordCount'),
    [SHORTCUTS]: ({ editor }) => editor.commands.openDialog('shortcuts'),
    // Docs' strikethrough, beside Folio's Mod-Shift-X.
    'Alt-Shift-5': ({ editor }) => editor.commands.toggleNode('strike'),
  }),
})
