import { syntaxTree } from '@codemirror/language'
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view'
import { Extension } from '../extension/extension.ts'
import { focusState } from '../preview/focus-state.ts'

export interface PlaceholderOptions {
  /** Text, or a function of the editor, shown on the empty line that holds the cursor. */
  readonly placeholder: string | ((props: { empty: boolean }) => string)
  /** Show it only while the editor has focus. */
  readonly showOnlyWhenEditable: boolean
}

class PlaceholderWidget extends WidgetType {
  readonly text: string
  constructor(text: string) {
    super()
    this.text = text
  }
  override eq(other: PlaceholderWidget): boolean {
    return other.text === this.text
  }
  toDOM(): HTMLElement {
    const el = document.createElement('span')
    el.className = 'folio-placeholder'
    el.setAttribute('aria-hidden', 'true')
    el.textContent = this.text
    return el
  }
}

/** TipTap-style placeholder: on an empty document, and on the empty line holding the cursor. */
export const Placeholder: Extension<PlaceholderOptions> = Extension.create<PlaceholderOptions>({
  name: 'placeholder',
  addOptions: () => ({ placeholder: 'Write something…', showOnlyWhenEditable: true }),
  addCodeMirrorExtensions() {
    const { placeholder, showOnlyWhenEditable } = this.options
    const textFor = (empty: boolean): string =>
      typeof placeholder === 'function' ? placeholder({ empty }) : placeholder
    const build = (view: EditorView): DecorationSet => {
      const { state } = view
      if (showOnlyWhenEditable && !state.facet(EditorView.editable)) return Decoration.none
      const empty = state.doc.length === 0
      if (empty)
        return Decoration.set([Decoration.widget({ widget: new PlaceholderWidget(textFor(true)), side: 1 }).range(0)])
      const sel = state.selection.main
      if (!state.field(focusState) || !sel.empty) return Decoration.none
      const line = state.doc.lineAt(sel.head)
      if (line.text !== '') return Decoration.none
      if (/Code|Math|Table/.test(syntaxTree(state).resolveInner(sel.head, -1).name)) return Decoration.none
      return Decoration.set([
        Decoration.widget({ widget: new PlaceholderWidget(textFor(false)), side: 1 }).range(line.from),
      ])
    }
    return [
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet
          constructor(view: EditorView) {
            this.decorations = build(view)
          }
          update(u: ViewUpdate): void {
            this.decorations = build(u.view)
          }
        },
        { decorations: v => v.decorations },
      ),
    ]
  },
})
