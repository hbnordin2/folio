import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate, WidgetType } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'
import { type FeatureNode, featureAt } from '../extension/fields.ts'
import { focusState } from '../preview/focus-state.ts'

/** What a placeholder function receives. */
export interface PlaceholderProps {
  readonly editor: Editor
  /** The feature on the line, such as a heading with its `level`, or `null` on a plain empty line. */
  readonly node: FeatureNode | null
  /** The whole document is empty. */
  readonly empty: boolean
}

export interface PlaceholderOptions {
  /**
   * Text, or a function of the line, shown on an empty document and on the empty line holding the
   * cursor, including a line that holds only a block marker such as `# ` or `- `.
   */
  readonly placeholder: string | ((props: PlaceholderProps) => string)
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

/** A line with only a block marker and the space after it: `# `, `- `, `1. `, `> `, `- [ ] `. */
const MARKER_ONLY = /^\s*(?:#{1,6}|[-*+>]|\d{1,9}[.)])(?: \[[ x]\])? $/i

const emptyLine = Decoration.line({ class: 'is-empty' })

/** The placeholder `text` at `pos`, on a line marked empty. */
const placeholderAt = (pos: number, text: string): DecorationSet =>
  Decoration.set(
    [emptyLine.range(pos), Decoration.widget({ widget: new PlaceholderWidget(text), side: 1 }).range(pos)],
    true,
  )

/** TipTap-style placeholder: on an empty document, and on the empty line holding the cursor. */
export const Placeholder: Extension<PlaceholderOptions> = Extension.create<PlaceholderOptions>({
  name: 'placeholder',
  addOptions: () => ({ placeholder: 'Write something…', showOnlyWhenEditable: true }),
  addCodeMirrorExtensions() {
    const { placeholder, showOnlyWhenEditable } = this.options
    const { editor } = this
    const textFor = (node: FeatureNode | null, empty: boolean): string =>
      typeof placeholder === 'function' ? placeholder({ editor, node, empty }) : placeholder
    const build = (state: EditorState): DecorationSet => {
      if (showOnlyWhenEditable && !state.facet(EditorView.editable)) return Decoration.none
      if (state.doc.length === 0) return placeholderAt(0, textFor(null, true))
      const sel = state.selection.main
      if (state.field(focusState, false) !== true || !sel.empty) return Decoration.none
      const line = state.doc.lineAt(sel.head)
      if (line.text !== '' && (!MARKER_ONLY.test(line.text) || sel.head !== line.to)) return Decoration.none
      if (/Code|Math|Table/.test(syntaxTree(state).resolveInner(sel.head, -1).name)) return Decoration.none
      const node = featureAt(state, editor.extensionManager.syntaxNodes, sel.head)
      const text = textFor(node, false)
      if (text === '') return Decoration.none
      return Decoration.set(
        [
          emptyLine.range(line.from),
          Decoration.widget({ widget: new PlaceholderWidget(text), side: 1 }).range(line.to),
        ],
        true,
      )
    }
    return [
      ViewPlugin.fromClass(
        class {
          decorations: DecorationSet
          constructor(view: EditorView) {
            this.decorations = build(view.state)
          }
          update(u: ViewUpdate): void {
            this.decorations = build(u.state)
          }
        },
        { decorations: v => v.decorations },
      ),
    ]
  },
})
