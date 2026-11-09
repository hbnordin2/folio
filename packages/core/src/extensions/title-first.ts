import { Prec } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { Extension } from '../extension/extension.ts'

/** Every Markdown marker and `/` start with something else, so they keep their meaning. */
const LETTER = /^\p{L}/u

/** A letter typed on an empty document in document mode writes `# ` before itself. */
export const TitleFirst: Extension = Extension.create({
  name: 'titleFirst',
  addCodeMirrorExtensions() {
    const { editor } = this
    return [
      Prec.highest(
        EditorView.inputHandler.of((view, _from, _to, text) => {
          if (view.composing || view.state.doc.length > 0 || !LETTER.test(text)) return false
          if (editor.mode !== 'document' || editor.markdownShortcuts === 'none') return false
          const insert = `# ${text}`
          view.dispatch({ changes: { from: 0, insert }, selection: { anchor: insert.length }, userEvent: 'input.type' })
          return true
        }),
      ),
    ]
  },
})
