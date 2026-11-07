import { syntaxTree } from '@codemirror/language'
import { StateField } from '@codemirror/state'
import type { EditorState, Range } from '@codemirror/state'
import { Decoration, EditorView } from '@codemirror/view'
import type { DecorationSet } from '@codemirror/view'
import { BlockMathWidget } from './math'
import { TableWidget } from './table'

/**
 * Decorations that replace whole lines (tables, display math, folded
 * callouts). CodeMirror only allows these from a StateField, not a ViewPlugin.
 */

export const CALLOUT = /^\s*>\s?\[!(\w+)\]([-+]?)[ \t]*(.*)$/

function build(state: EditorState): DecorationSet {
  const out: Range<Decoration>[] = []
  const sel = state.selection.ranges
  const touches = (from: number, to: number) => sel.some(r => r.from <= to && r.to >= from)

  syntaxTree(state).iterate({
    enter: node => {
      if (node.name === 'Table') {
        const source = state.sliceDoc(node.from, node.to)
        out.push(Decoration.replace({ widget: new TableWidget(source), block: true }).range(node.from, node.to))
        return false
      }

      if (node.name === 'BlockMath') {
        const text = state.sliceDoc(node.from, node.to)
        const tex = text.replace(/^\s*\$\$/, '').replace(/\$\$\s*$/, '').trim()
        if (touches(node.from, node.to)) {
          // Editing: keep the source visible, show a live preview underneath.
          const lastLine = state.doc.lineAt(node.to)
          out.push(Decoration.widget({ widget: new BlockMathWidget(tex, true), block: true, side: 1 }).range(lastLine.to))
        } else {
          out.push(Decoration.replace({ widget: new BlockMathWidget(tex), block: true }).range(node.from, node.to))
        }
        return false
      }

      if (node.name === 'Blockquote') {
        const first = state.doc.lineAt(node.from)
        const m = CALLOUT.exec(first.text)
        const last = state.doc.lineAt(node.to)
        // `> [!note]-` = folded. The fold state lives in the Markdown.
        if (m && m[2] === '-' && last.number > first.number && !touches(first.to + 1, last.to)) {
          out.push(Decoration.replace({ block: true }).range(first.to + 1, last.to))
        }
        return false
      }
    },
  })
  return Decoration.set(out, true)
}

export const blockWidgets = StateField.define<DecorationSet>({
  create: build,
  update(deco, tr) {
    if (tr.docChanged || tr.selection || syntaxTree(tr.state) !== syntaxTree(tr.startState)) return build(tr.state)
    return deco
  },
  provide: f => [EditorView.decorations.from(f), EditorView.atomicRanges.of(v => v.state.field(f))],
})
