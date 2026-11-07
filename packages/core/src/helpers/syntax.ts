import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

/** The innermost ancestor of `pos` (including the node at it) whose name matches. */
export const ancestorAt = (
  state: EditorState,
  pos: number,
  name: string | RegExp,
  side: -1 | 1 = 1,
): SyntaxNode | null => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, side); n; n = n.parent) {
    if (typeof name === 'string' ? n.name === name : name.test(n.name)) return n
  }
  return null
}

/**
 * Whether the main selection sits inside a node named `name`. Both ends of a range must be inside
 * the same node, which is how TipTap's `isActive` reads a mark.
 */
export const isInside = (state: EditorState, name: string | RegExp): boolean => {
  const { from, to, empty } = state.selection.main
  const a = ancestorAt(state, from, name, 1) ?? ancestorAt(state, from, name, -1)
  if (!a) return false
  if (empty) return true
  return a.from <= from && a.to >= to
}

/** The direct children of `node` named `name`. */
export const childrenNamed = (node: SyntaxNode, name: string): SyntaxNode[] => {
  const out: SyntaxNode[] = []
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.name === name) out.push(c)
  return out
}
