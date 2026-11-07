import { history, redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import { Extension } from '../extension/extension.ts'

const UNDO_SHORTCUT = 'Mod-z'
const REDO_SHORTCUT = 'Mod-Shift-z'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    history: { undo: () => ReturnType; redo: () => ReturnType }
  }
}

export interface HistoryOptions {
  /** How many undo steps are kept. */
  readonly depth: number
  /** Edits closer together than this (ms) undo as one step. */
  readonly newGroupDelay: number
}

/** Undo and redo. Mod-Z, Mod-Shift-Z and Mod-Y. */
export const History: Extension<HistoryOptions> = Extension.create<HistoryOptions>({
  name: 'history',
  addMeta: () => ({
    undo: { label: 'Undo', icon: 'undo-2', shortcut: UNDO_SHORTCUT },
    redo: { label: 'Redo', icon: 'redo-2', shortcut: REDO_SHORTCUT },
  }),
  addOptions: () => ({ depth: 100, newGroupDelay: 500 }),
  addCommands: () => ({
    undo:
      () =>
      ({ state, dispatch, editor }) => {
        if (undoDepth(state) === 0) return false
        if (dispatch) undo(editor.view)
        return true
      },
    redo:
      () =>
      ({ state, dispatch, editor }) => {
        if (redoDepth(state) === 0) return false
        if (dispatch) redo(editor.view)
        return true
      },
  }),
  addKeyboardShortcuts: () => ({
    [UNDO_SHORTCUT]: ({ editor }) => editor.commands.undo(),
    [REDO_SHORTCUT]: ({ editor }) => editor.commands.redo(),
    'Mod-y': ({ editor }) => editor.commands.redo(),
  }),
  addCodeMirrorExtensions() {
    return [history({ minDepth: this.options.depth, newGroupDelay: this.options.newGroupDelay })]
  },
})
