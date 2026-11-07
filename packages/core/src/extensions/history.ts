import { history, redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import { Extension } from '../extension/extension.ts'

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
    'Mod-z': ({ editor }) => editor.commands.undo(),
    'Mod-Shift-z': ({ editor }) => editor.commands.redo(),
    'Mod-y': ({ editor }) => editor.commands.redo(),
  }),
  addCodeMirrorExtensions() {
    return [history({ minDepth: this.options.depth, newGroupDelay: this.options.newGroupDelay })]
  },
})
