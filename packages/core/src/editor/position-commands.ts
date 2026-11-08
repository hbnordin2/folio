import { syntaxTree } from '@codemirror/language'
import { EditorSelection, type EditorState } from '@codemirror/state'
import { documentDelete } from '../document/paste-hook.ts'
import { nodeAtSelection } from '../extension/fields.ts'
import { revealedBlock, setRevealedBlock } from '../preview/reveal.ts'
import type { RawCommands, TextRange } from './types.ts'

/** A position or range, kept inside the document. */
const clampRange = (state: EditorState, position: number | TextRange): TextRange => {
  const clamp = (n: number): number => Math.max(0, Math.min(n, state.doc.length))
  if (typeof position === 'number') return { from: clamp(position), to: clamp(position) }
  const [from, to] = [clamp(position.from), clamp(position.to)]
  return from <= to ? { from, to } : { from: to, to: from }
}

/** The core commands that edit and select by position, feature or block. */
export const positionCommands: Partial<RawCommands> = {
  insertMarkdownAt:
    (position, markdown) =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, position)
      dispatch?.({ changes: { from, to, insert: markdown }, userEvent: 'input' })
      return true
    },
  deleteRange:
    range =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, range)
      if (to <= from) return false
      dispatch?.({ changes: { from, to }, userEvent: 'delete' })
      return true
    },
  setTextSelection:
    position =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, position)
      dispatch?.({ selection: EditorSelection.single(from, to), scrollIntoView: true })
      return true
    },
  extendRange:
    name =>
    ({ editor, state, dispatch }) => {
      const spec = editor.extensionManager.syntaxNodes.get(name)
      const node = spec && nodeAtSelection(state, spec)
      if (!node) return false
      dispatch?.({ selection: EditorSelection.single(node.from, node.to) })
      return true
    },
  toggleNode:
    (name, attributes) =>
    ({ commands }) => {
      const toggle: unknown = Reflect.get(commands, `toggle${name.charAt(0).toUpperCase()}${name.slice(1)}`)
      if (typeof toggle !== 'function') return false
      return Reflect.apply(toggle, commands, attributes === undefined ? [] : [attributes]) === true
    },
  first: list => props => list.some(run => run(props)),
  deleteSelection:
    () =>
    ({ editor, state, dispatch }) => {
      const { from, to } = state.selection.main
      if (from === to) return false
      const visible = state.facet(documentDelete)
      if (visible) return dispatch === undefined || visible(editor.view)
      dispatch?.({ changes: { from, to }, userEvent: 'delete.selection' })
      return true
    },
  revealBlock:
    () =>
    ({ editor, state, dispatch }) => {
      if (editor.mode !== 'document') return false
      const head = state.selection.main.head
      let node = syntaxTree(state).resolveInner(head, 1)
      while (node.parent && node.parent.name !== 'Document') node = node.parent
      const open = state.field(revealedBlock, false)
      const block = node.parent ? { from: node.from, to: node.to } : { from: head, to: head }
      dispatch?.({ effects: setRevealedBlock.of(open ? null : block) })
      return true
    },
  command: run => props => run(props),
}
