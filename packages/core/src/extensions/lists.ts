import { indentLess, indentMore } from '@codemirror/commands'
import { deleteMarkupBackward, insertNewlineContinueMarkup } from '@codemirror/lang-markdown'
import type { EditorView } from '@codemirror/view'
import { Extension } from '../extension/extension.ts'
import { ancestorAt } from '../helpers/syntax.ts'
import { linePrefix, setLinePrefix } from '../helpers/text-commands.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    bulletList: { toggleBulletList: () => ReturnType }
    orderedList: { toggleOrderedList: () => ReturnType }
    taskList: {
      toggleTaskList: () => ReturnType
      /** Check or uncheck the task at the cursor. */
      toggleTask: () => ReturnType
    }
  }
}

/** `- item` and `* item`. Mod-Shift-8. Its look comes from `ListItem`. */
export const BulletList: Extension = Extension.create({
  name: 'bulletList',
  addIsActive: () => ({
    bulletList: ({ editor }) =>
      /^[-*+] (?!\[)/.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({ toggleBulletList: () => props => setLinePrefix(props, '- ', true) }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-8': ({ editor }) => editor.commands.toggleBulletList() }),
})

/** `1. item`. Mod-Shift-7. */
export const OrderedList: Extension = Extension.create({
  name: 'orderedList',
  addIsActive: () => ({
    orderedList: ({ editor }) =>
      /^\d+[.)] $/.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({ toggleOrderedList: () => props => setLinePrefix(props, '1. ', true) }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-7': ({ editor }) => editor.commands.toggleOrderedList() }),
})

/** `- [ ] task` (GFM). Mod-Shift-9; Mod-Enter checks the task. Its checkbox comes from `ListItem`. */
export const TaskList: Extension = Extension.create({
  name: 'taskList',
  addIsActive: () => ({
    taskList: ({ editor }) =>
      /^[-*+] \[[ x]\] $/i.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({
    toggleTaskList: () => props => setLinePrefix(props, '- [ ] ', true),
    toggleTask:
      () =>
      ({ state, dispatch }) => {
        const line = state.doc.lineAt(state.selection.main.head)
        const m = /^(\s*[-*+] \[)([ x])\]/i.exec(line.text)
        if (m?.[1] === undefined || m[2] === undefined) return false
        const at = line.from + m[1].length
        dispatch?.({ changes: { from: at, to: at + 1, insert: m[2] === ' ' ? 'x' : ' ' }, userEvent: 'input.toggle' })
        return true
      },
  }),
  addKeyboardShortcuts: () => ({
    'Mod-Shift-9': ({ editor }) => editor.commands.toggleTaskList(),
    'Mod-Enter': ({ editor }) => editor.commands.toggleTask(),
  }),
})

const inList = (view: EditorView): boolean =>
  ancestorAt(view.state, view.state.selection.main.head, 'ListItem', -1) !== null

/**
 * List editing keys: Enter continues a list or quote (and ends it on an empty item), Backspace
 * removes a marker, Tab and Shift-Tab nest and un-nest.
 */
export const ListKeymap: Extension = Extension.create({
  name: 'listKeymap',
  addKeyboardShortcuts: () => ({
    Enter: ({ editor }) => insertNewlineContinueMarkup(editor.view),
    Backspace: ({ editor }) => deleteMarkupBackward(editor.view),
    Tab: ({ editor }) => (inList(editor.view) ? indentMore(editor.view) : false),
    'Shift-Tab': ({ editor }) => (inList(editor.view) ? indentLess(editor.view) : false),
  }),
})
