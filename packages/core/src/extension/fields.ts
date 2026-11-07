import type { ChangeSpec, EditorState, TransactionSpec } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'
import { ancestorAt } from '../helpers/syntax.ts'

/** A field's value: TipTap's attribute, read from the Markdown. */
export type FieldValue = string | number | boolean | null

export type Fields = Readonly<Record<string, FieldValue>>

/** The node a field reads, with the state it belongs to. */
export interface FieldNode {
  readonly node: SyntaxNode
  readonly state: EditorState
}

/**
 * One field of a syntax node. `write` returns the edits that give the field `value`, touching only
 * the text that holds it, or `null` when the value cannot be written there.
 */
export interface Field {
  readonly read: (target: FieldNode) => FieldValue
  readonly write?: (target: FieldNode, value: FieldValue) => readonly ChangeSpec[] | null
}

/** Which Lezer node a feature is, and its fields. */
export interface SyntaxNodeSpec {
  /** The node's name, or a pattern of names such as `/^ATXHeading[1-6]$/`. */
  readonly node: string | RegExp
  readonly fields?: Readonly<Record<string, Field>>
}

/**
 * The innermost node of `spec` holding the main selection: around the cursor, or containing the
 * whole range. This is the node `isActive`, `getAttributes` and `updateAttributes` work on.
 */
export const nodeAtSelection = (state: EditorState, spec: SyntaxNodeSpec): SyntaxNode | null => {
  const { from, to, empty } = state.selection.main
  const node = ancestorAt(state, from, spec.node, 1) ?? ancestorAt(state, from, spec.node, -1)
  if (!node) return null
  return empty || (node.from <= from && node.to >= to) ? node : null
}

/** Every field of `node`. */
const readFields = (state: EditorState, node: SyntaxNode, spec: SyntaxNodeSpec): Record<string, FieldValue> => {
  const target = { node, state }
  return Object.fromEntries(Object.entries(spec.fields ?? {}).map(([name, field]) => [name, field.read(target)]))
}

/** Every field of the node of `spec` at the selection, or `{}` when there is none. */
export const attributesAtSelection = (state: EditorState, spec: SyntaxNodeSpec): Record<string, FieldValue> => {
  const node = nodeAtSelection(state, spec)
  return node ? readFields(state, node, spec) : {}
}

/** Whether the selection is in a node of `spec` whose fields equal each of `expected`. */
export const fieldsMatch = (
  state: EditorState,
  spec: SyntaxNodeSpec,
  expected: Readonly<Record<string, unknown>>,
): boolean => {
  const node = nodeAtSelection(state, spec)
  if (!node) return false
  const actual = readFields(state, node, spec)
  return Object.entries(expected).every(([name, value]) => Object.hasOwn(actual, name) && actual[name] === value)
}

/**
 * One transaction that gives the node at the selection these field values, or `null` when there is
 * no such node or a field cannot be written.
 */
export const updateFieldsSpec = (state: EditorState, spec: SyntaxNodeSpec, values: Fields): TransactionSpec | null => {
  const node = nodeAtSelection(state, spec)
  if (!node) return null
  const target = { node, state }
  const changes: ChangeSpec[] = []
  for (const [name, value] of Object.entries(values)) {
    const edits = spec.fields?.[name]?.write?.(target, value)
    if (!edits) return null
    changes.push(...edits)
  }
  return { changes: state.changes(changes), userEvent: 'input.format' }
}

/** The direct child of `node` named `name`. */
const child = (node: SyntaxNode, name: string): SyntaxNode | null => {
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.name === name) return c
  return null
}

/**
 * A field held by the text of a child node, such as a link's `URL`. With `quoted`, the first and
 * last characters (`"…"`) are not part of the value. Absent, it reads `null` and cannot be written.
 */
export const childText = (name: string, options: { readonly quoted?: boolean } = {}): Field => {
  const cut = options.quoted === true ? 1 : 0
  const range = (node: SyntaxNode): { from: number; to: number } | null => {
    const c = child(node, name)
    return c && { from: c.from + cut, to: c.to - cut }
  }
  return {
    read: ({ node, state }) => {
      const r = range(node)
      return r && state.sliceDoc(r.from, r.to)
    },
    write: ({ node }, value) => {
      const r = range(node)
      return r && value !== null ? [{ ...r, insert: String(value) }] : null
    },
  }
}

/**
 * A field held by the text between two children named `name`, such as a link's text between `[`
 * and `]` (`LinkMark`).
 */
export const textBetween = (name: string): Field => {
  const range = (node: SyntaxNode): { from: number; to: number } | null => {
    const marks = node.getChildren(name)
    const [open, close] = marks
    return open && close ? { from: open.to, to: close.from } : null
  }
  return {
    read: ({ node, state }) => {
      const r = range(node)
      return r && state.sliceDoc(r.from, r.to)
    },
    write: ({ node }, value) => {
      const r = range(node)
      return r && value !== null ? [{ ...r, insert: String(value) }] : null
    },
  }
}

/** Where a pattern matches: the text and its document position. */
export interface PatternSource {
  readonly from: number
  readonly text: string
}

/**
 * A field held by the named group `group` of `pattern`, matched against the text `locate` finds
 * (the whole node by default). Writing replaces exactly the group's text; an absent group reads
 * `null` and cannot be written.
 */
export const groupField = (
  pattern: RegExp,
  group: string,
  locate: (target: FieldNode) => PatternSource | null = ({ node, state }) => ({
    from: node.from,
    text: state.sliceDoc(node.from, node.to),
  }),
): Field => {
  const anchored = new RegExp(`^(?:${pattern.source})`, `${pattern.flags.replaceAll(/[dgy]/g, '')}d`)
  const range = (target: FieldNode): { from: number; to: number } | null => {
    const source = locate(target)
    const span = source && anchored.exec(source.text)?.indices?.groups?.[group]
    return source && span ? { from: source.from + span[0], to: source.from + span[1] } : null
  }
  return {
    read: target => {
      const r = range(target)
      return r && target.state.sliceDoc(r.from, r.to)
    },
    write: (target, value) => {
      const r = range(target)
      return r && value !== null ? [{ ...r, insert: String(value) }] : null
    },
  }
}

/** The names of a pattern's named groups, in order. */
export const groupNames = (pattern: RegExp): string[] =>
  Array.from(pattern.source.matchAll(/\(\?<([a-z_$][\w$]*)>/gi), m => m[1] ?? '')
