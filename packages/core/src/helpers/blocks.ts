import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

/**
 * A block is a top-level Markdown block, or a list item with its nested children. Dropping one
 * moves its lines of text; a list item is re-indented to the depth it lands at.
 */
export interface DraggableBlock {
  readonly from: number
  readonly to: number
  readonly listItem: boolean
  readonly node: SyntaxNode
}

export const indentOf = (text: string): number => /^\s*/.exec(text)?.[0].length ?? 0

export const lineRange = (state: EditorState, node: { from: number; to: number }): { from: number; to: number } => ({
  from: state.doc.lineAt(node.from).from,
  to: state.doc.lineAt(node.to).to,
})

/** The draggable block whose first line holds `pos`. */
export const blockAt = (state: EditorState, pos: number): DraggableBlock | null => {
  const lineAt = state.doc.lineAt(pos)
  const line = lineAt.number
  // Resolve at the first character of text: indentation belongs to the enclosing item.
  const start = lineAt.from + indentOf(lineAt.text)
  let item: SyntaxNode | null = null
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(start, 1); n; n = n.parent) {
    if (!item && n.name === 'ListItem' && state.doc.lineAt(n.from).number === line) item = n
    if (n.parent?.name === 'Document') {
      if (item) return { ...lineRange(state, item), listItem: true, node: item }
      return { ...lineRange(state, n), listItem: false, node: n }
    }
  }
  return null
}

/** Line starts where `block` may land. */
export const dropTargets = (state: EditorState, block: DraggableBlock): number[] => {
  const out = new Set<number>()
  const tree = syntaxTree(state)
  if (block.listItem) {
    tree.iterate({
      enter: n => {
        if (n.name === 'ListItem') out.add(state.doc.lineAt(n.from).from)
        else if (n.name === 'BulletList' || n.name === 'OrderedList') {
          const end = state.doc.lineAt(n.to)
          out.add(end.number < state.doc.lines ? state.doc.line(end.number + 1).from : state.doc.length)
        }
      },
    })
  } else {
    for (let c = tree.topNode.firstChild; c; c = c.nextSibling) out.add(state.doc.lineAt(c.from).from)
    out.add(state.doc.length)
  }
  return [...out].filter(p => p <= block.from || p > block.to).toSorted((a, b) => a - b)
}

interface MoveSpec {
  changes: { from: number; to?: number; insert?: string }[]
}

/** The text that goes when `block` leaves: its lines, and the blank lines or line break that separated it. */
export const removalOf = (state: EditorState, block: DraggableBlock): { from: number; to: number } => {
  const doc = state.doc
  if (block.listItem) {
    return block.to >= doc.length && block.from > 0
      ? { from: block.from - 1, to: block.to }
      : { from: block.from, to: Math.min(doc.length, block.to + 1) }
  }
  // A top-level block carries the blank lines that follow it; the last block, those before it.
  const end = doc.lineAt(block.to)
  if (end.number < doc.lines) {
    let next = end.number + 1
    while (next < doc.lines && doc.line(next).text.trim() === '') next++
    return { from: block.from, to: doc.line(next).from }
  }
  // The last block: remove it with the blank lines before it, back to the end of the text above.
  let previous = doc.lineAt(block.from).number - 1
  while (previous >= 1 && doc.line(previous).text.trim() === '') previous--
  return { from: previous >= 1 ? doc.line(previous).to : 0, to: block.to }
}

const moveListItemSpec = (state: EditorState, block: DraggableBlock, target: number): MoveSpec => {
  const doc = state.doc
  let text = state.sliceDoc(block.from, block.to)
  const sourceIndent = indentOf(doc.lineAt(block.from).text)
  const targetLine = doc.lineAt(Math.min(target, doc.length))
  const targetIndent =
    target < doc.length && /^\s*(?:[-*+]|\d+[.)])\s/.test(targetLine.text) ? indentOf(targetLine.text) : sourceIndent
  const delta = targetIndent - sourceIndent
  if (delta !== 0) {
    text = text
      .split('\n')
      .map(l => (delta > 0 ? ' '.repeat(delta) + l : l.slice(Math.min(-delta, indentOf(l)))))
      .join('\n')
  }
  return {
    changes: [removalOf(state, block), { from: target, insert: target >= doc.length ? `\n${text}` : `${text}\n` }],
  }
}

/** The edit that moves `block` to the line starting at `target`. */
export const moveBlockSpec = (state: EditorState, block: DraggableBlock, target: number): MoveSpec => {
  if (block.listItem) return moveListItemSpec(state, block, target)
  const text = state.sliceDoc(block.from, block.to)
  return {
    changes: [
      removalOf(state, block),
      { from: target, insert: target >= state.doc.length ? `\n\n${text}` : `${text}\n\n` },
    ],
  }
}
