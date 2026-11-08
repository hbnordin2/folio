import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import type { Editor } from '../editor/editor.ts'
import { readerText } from '../editor/reader-text.ts'
import {
  type Fields,
  type FieldValue,
  nodeFieldChanges,
  readNodeFields,
  type SyntaxNodeSpec,
} from '../extension/fields.ts'
import { nameMatches } from '../helpers/syntax.ts'

/**
 * A feature's node, read from one state of the document. It is a snapshot: once the document
 * changes, `update` and `setMarkdown` return false, and a fresh query gives the current nodes.
 */
export interface NodeHandle {
  readonly name: string
  readonly from: number
  readonly to: number
  /** The text a reader sees, without syntax. */
  readonly text: string
  /** The node's Markdown. */
  readonly markdown: string
  readonly fields: Readonly<Record<string, FieldValue>>
  /** The nearest feature node around this one, or `null`. */
  readonly parent: NodeHandle | null
  /** The feature nodes inside this one that have no other feature node between. */
  readonly children: readonly NodeHandle[]
  /** Give the node these field values, rewriting only their text. */
  readonly update: (fields: Fields) => boolean
  /** Replace the node's Markdown. */
  readonly setMarkdown: (markdown: string) => boolean
}

/** The feature `node` is, if any. */
const featureOf = (specs: ReadonlyMap<string, SyntaxNodeSpec>, node: SyntaxNode): [string, SyntaxNodeSpec] | null => {
  for (const entry of specs) if (nameMatches(entry[1].node, node.name)) return entry
  return null
}

const handle = (
  editor: Editor,
  state: EditorState,
  node: SyntaxNode,
  feature: [string, SyntaxNodeSpec],
): NodeHandle => {
  const [name, spec] = feature
  const specs = editor.extensionManager.syntaxNodes
  const current = (): boolean => !editor.isDestroyed && editor.state.doc === state.doc && editor.isEditable
  const write = (changes: ReturnType<typeof nodeFieldChanges>): boolean => {
    if (!changes || !current()) return false
    editor.view.dispatch({ changes: editor.state.changes(changes), userEvent: 'input.format' })
    return true
  }
  return {
    name,
    from: node.from,
    to: node.to,
    get text() {
      return readerText(state, node.from, node.to)
    },
    get markdown() {
      return state.sliceDoc(node.from, node.to)
    },
    get fields() {
      return readNodeFields(state, node, spec)
    },
    get parent() {
      for (let up = node.parent; up; up = up.parent) {
        const found = featureOf(specs, up)
        if (found) return handle(editor, state, up, found)
      }
      return null
    },
    get children() {
      const out: NodeHandle[] = []
      const visit = (n: SyntaxNode): void => {
        const found = featureOf(specs, n)
        if (found) out.push(handle(editor, state, n, found))
        else for (let c = n.firstChild; c; c = c.nextSibling) visit(c)
      }
      for (let c = node.firstChild; c; c = c.nextSibling) visit(c)
      return out
    },
    update: fields => write(nodeFieldChanges(state, node, spec, fields)),
    setMarkdown: markdown => write([{ from: node.from, to: node.to, insert: markdown }]),
  }
}

/** Every `name` node in the document whose fields equal each of `fields`, in document order. */
export const queryNodes = (
  editor: Editor,
  name: string,
  fields: Readonly<Record<string, unknown>> = {},
): NodeHandle[] => {
  const spec = editor.extensionManager.syntaxNodes.get(name)
  if (!spec) return []
  const state = editor.state
  const out: NodeHandle[] = []
  syntaxTree(state).iterate({
    enter: ref => {
      if (!nameMatches(spec.node, ref.name)) return true
      const values = readNodeFields(state, ref.node, spec)
      const matches = Object.entries(fields).every(
        ([key, value]) => Object.hasOwn(values, key) && values[key] === value,
      )
      if (matches) out.push(handle(editor, state, ref.node, [name, spec]))
      return true
    },
  })
  return out
}
