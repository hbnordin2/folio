import { type Extension as CodeMirrorExtension, Compartment, type EditorState } from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  type EditorView,
  highlightWhitespace,
  ViewPlugin,
  type ViewUpdate,
} from '@codemirror/view'
import type { Command } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { SpanWidget } from '../preview/span-widget.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    invisibleCharacters: {
      showInvisibleCharacters: () => ReturnType
      hideInvisibleCharacters: () => ReturnType
      toggleInvisibleCharacters: () => ReturnType
    }
  }
}

/** Takes no width and shows `¶` from the stylesheet, so showing it moves no text. */
const paragraphEnd = Decoration.widget({
  widget: new SpanWidget({ class: 'folio-invisible-break', 'aria-hidden': 'true' }),
  side: 1,
})

const paragraphEnds = (view: EditorView): DecorationSet => {
  const marks = []
  for (const { from, to } of view.visibleRanges) {
    for (let pos = from; pos <= to; ) {
      const line = view.state.doc.lineAt(pos)
      if (line.text.trim() !== '') marks.push(paragraphEnd.range(line.to))
      pos = line.to + 1
    }
  }
  return Decoration.set(marks, true)
}

const paragraphEndMarks = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = paragraphEnds(view)
    }

    update(update: ViewUpdate): void {
      if (update.docChanged || update.viewportChanged) this.decorations = paragraphEnds(update.view)
    }
  },
  { decorations: plugin => plugin.decorations },
)

const marks = new Compartment()
const shown: CodeMirrorExtension = [highlightWhitespace(), paragraphEndMarks]

const isShown = (state: EditorState): boolean => marks.get(state) === shown

const setShown =
  (show: (state: EditorState) => boolean) =>
  (): Command =>
  ({ state, dispatch }) => {
    dispatch?.({ effects: marks.reconfigure(show(state) ? shown : []) })
    return true
  }

/** Spaces, tabs and paragraph ends made visible on request. Nothing about it is in the Markdown. */
export const InvisibleCharacters: Extension = Extension.create({
  name: 'invisibleCharacters',
  addMeta: () => ({ invisibleCharacters: { label: 'Show invisible characters', icon: 'pilcrow', group: 'View' } }),
  addIsActive: () => ({ invisibleCharacters: ({ editor }) => isShown(editor.state) }),
  addCodeMirrorExtensions: () => [marks.of([])],
  addCommands: () => ({
    showInvisibleCharacters: setShown(() => true),
    hideInvisibleCharacters: setShown(() => false),
    toggleInvisibleCharacters: setShown(state => !isShown(state)),
  }),
})
