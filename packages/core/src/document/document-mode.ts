import { standardKeymap } from '@codemirror/commands'
import { type Extension as CodeMirrorExtension, Prec, RangeSetBuilder } from '@codemirror/state'
import { Decoration, EditorView, keymap } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import type { DocumentModeOptions } from '../editor/types.ts'
import { isSeparator, type ResolvedPreview } from '../preview/preview-plugin.ts'
import { revealedBlock } from '../preview/reveal.ts'
import { copySelection, pasteHandler } from './clipboard.ts'
import { backspace, deleteForward, deleteSelection, enter, hardBreak } from './keys.ts'
import { documentDelete, documentPaste } from './paste-hook.ts'
import { pendingMarks, typedSyntax } from './pending.ts'
import { typeText } from './typing.ts'

const unit = Decoration.mark({})

/**
 * The blank line between two blocks is one paragraph break: the cursor never rests on it, so
 * typing cannot land between two paragraphs and merge them.
 */
const separators = EditorView.atomicRanges.of(view => {
  const builder = new RangeSetBuilder<Decoration>()
  const { doc } = view.state
  const first = doc.lineAt(view.viewport.from).number
  const last = doc.lineAt(view.viewport.to).number
  for (let n = first; n <= last; n++) {
    if (n < doc.lines && isSeparator(view.state, n)) builder.add(doc.line(n - 1).to, doc.line(n).to + 1, unit)
  }
  return builder.finish()
})

/**
 * Document mode's rules, beside its preview: typing, keys and the clipboard. See
 * `openspec/changes/document-mode/design.md`.
 */
export const documentMode = (
  editor: Editor,
  resolved: ResolvedPreview,
  options: DocumentModeOptions,
): CodeMirrorExtension[] => [
  revealedBlock,
  pendingMarks,
  typedSyntax,
  separators,
  documentPaste.of(pasteHandler(resolved, options)),
  documentDelete.of(view => deleteSelection(view, resolved)),
  EditorView.inputHandler.of((view, from, to, text) => {
    if (view.composing) return false
    return typeText(view, { from, to }, text, { resolved, options })
  }),
  Prec.highest(
    keymap.of([
      { key: 'Backspace', run: view => backspace(view, resolved) },
      { key: 'Delete', run: view => deleteForward(view, resolved) },
      { key: 'Enter', run: view => enter(view, resolved) },
      { key: 'Shift-Enter', run: view => hardBreak(view, resolved) },
      { key: 'Mod-Alt-/', run: () => editor.commands.revealBlock() },
    ]),
  ),
  // Arrow keys move by CodeMirror's characters, which skip atomic ranges; the browser's caret cannot.
  keymap.of(
    standardKeymap.filter(
      binding =>
        binding.key?.startsWith('Arrow') === true ||
        binding.mac?.startsWith('Arrow') === true ||
        binding.key === 'Home' ||
        binding.key === 'End',
    ),
  ),
  Prec.highest(
    EditorView.domEventHandlers({
      copy: (event, view) => copySelection(view, resolved, event),
      cut: (event, view) => copySelection(view, resolved, event) && deleteSelection(view, resolved),
    }),
  ),
]
