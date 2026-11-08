import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { Decoration, type DecorationSet, type EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { Extension } from '../extension/extension.ts'
import { focusState } from '../preview/focus-state.ts'

export interface FocusOptions {
  /** The class on the lines of the focused block. */
  readonly className: string
  /** `shallowest`: the top-level block, such as a whole list. `deepest`: the innermost, such as one list item's paragraph. */
  readonly mode: 'shallowest' | 'deepest'
}

/** Lezer's block nodes that `deepest` stops at. */
const BLOCK =
  /^(?:Paragraph|(?:ATX|Setext)Heading\d|Blockquote|Callout|ListItem|FencedCode|CodeBlock|Table|HorizontalRule|HTMLBlock|BlockMath)$/

/** The block holding `pos` in `mode`. */
const blockAt = (state: EditorState, pos: number, mode: FocusOptions['mode']): SyntaxNode | null => {
  let top: SyntaxNode | null = null
  let n = syntaxTree(state).resolveInner(pos, -1)
  while (n.parent) {
    if (mode === 'deepest' && BLOCK.test(n.name)) return n
    top = n
    n = n.parent
  }
  return top
}

/** TipTap's Focus: a class on the lines of the block that holds the cursor, while the editor has focus. */
export const Focus: Extension<FocusOptions> = Extension.create<FocusOptions>({
  name: 'focus',
  addOptions: () => ({ className: 'is-active-block', mode: 'shallowest' }),
  addCodeMirrorExtensions() {
    const { className, mode } = this.options
    const line = Decoration.line({ class: className })
    const build = (state: EditorState): DecorationSet => {
      if (state.field(focusState, false) !== true) return Decoration.none
      const block = blockAt(state, state.selection.main.head, mode)
      if (!block) return Decoration.none
      const first = state.doc.lineAt(block.from).number
      const last = state.doc.lineAt(block.to).number
      const ranges = []
      for (let n = first; n <= last; n++) ranges.push(line.range(state.doc.line(n).from))
      return Decoration.set(ranges)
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
