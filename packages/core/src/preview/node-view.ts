import { syntaxTree } from '@codemirror/language'
import type { ChangeSpec, EditorState, Range } from '@codemirror/state'
import { Decoration, type EditorView, WidgetType } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { Editor } from '../editor/editor.ts'
import { reportOnce } from '../editor/report-error.ts'
import {
  type Fields,
  type FieldValue,
  nodeFieldChanges,
  readNodeFields,
  type SyntaxNodeSpec,
} from '../extension/fields.ts'
import { nameMatches } from '../helpers/syntax.ts'
import { focusState } from './focus-state.ts'
import type { Reveal } from './reveal.ts'

/** What a node view receives. Each function finds the node when it runs; none holds a position. */
export interface NodeViewProps<F extends Fields = Readonly<Record<string, FieldValue>>> {
  readonly editor: Editor
  /** The feature, such as `image`. */
  readonly name: string
  readonly fields: F
  /** A selection covers the node whole, as when everything is selected. */
  readonly selected: boolean
  /** Give the node these field values, rewriting only their text, in one undoable step. */
  readonly update: (fields: Partial<F>) => boolean
  /** Focus the editor with the cursor at the end of what the view covers, which shows the source. */
  readonly select: () => void
  /** Delete the node's text. */
  readonly remove: () => boolean
  /** The node's range now, or `null` when it is gone. */
  readonly range: () => { readonly from: number; readonly to: number } | null
}

/** A mounted view. `update` receives new props when the node changes; without it, the view is rebuilt. */
export interface NodeView {
  readonly dom: HTMLElement
  readonly update?: (props: NodeViewProps) => void
  readonly destroy?: () => void
}

/** Draws a feature's node. Framework adapters, such as `ReactNodeViewRenderer`, make these. */
export interface NodeViewRenderer {
  readonly create: (props: NodeViewProps) => NodeView
  /**
   * What the view replaces: the whole node (default), or only its first line, as for a callout's
   * header, so the body stays ordinary editable text.
   */
  readonly covers?: 'node' | 'firstLine'
}

/** A node view installed for a feature. */
export interface InstalledView {
  readonly feature: string
  readonly spec: SyntaxNodeSpec
  readonly renderer: NodeViewRenderer
  readonly editor: Editor
}

/** A range a view draws over, where preview handlers may not replace or hide text. */
export interface Claim {
  readonly from: number
  readonly to: number
}

/** The range a view covers for `node`. */
const covered = (state: EditorState, node: SyntaxNode, covers: NodeViewRenderer['covers']): Claim => {
  if (covers !== 'firstLine') return { from: node.from, to: node.to }
  const line = state.doc.lineAt(node.from)
  return { from: line.from, to: line.to }
}

/** Whether `range` is shown as source, and whether a selection covers it whole. */
const selectionOver = (state: EditorState, range: Claim, reveal: Reveal): { revealed: boolean; selected: boolean } => {
  const focused = state.field(focusState, false) === true && reveal(state, range.from, range.to)
  let revealed = false
  let selected = false
  for (const r of state.selection.ranges) {
    const covers = !r.empty && r.from <= range.from && r.to >= range.to
    if (covers) selected = true
    else if (focused && r.from <= range.to && r.to >= range.from) revealed = true
  }
  return { revealed, selected: selected && !revealed }
}

/** The outermost node of `view`'s feature that starts where the view's element is. */
const nodeAt = (state: EditorState, view: InstalledView, pos: number): SyntaxNode | null => {
  const line = state.doc.lineAt(pos)
  const [lo, hi] = view.renderer.covers === 'firstLine' ? [line.from, line.to] : [pos, pos]
  let found: SyntaxNode | null = null
  syntaxTree(state).iterate({
    from: lo,
    to: hi,
    enter: n => {
      if (found) return false
      if (n.from < lo || n.from > hi || !nameMatches(view.spec.node, n.name)) return true
      found = n.node
      return false
    },
  })
  return found
}

const sameFields = (a: Fields, b: Fields): boolean => {
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k => Object.is(a[k], b[k]))
}

/** The props for the view whose element `element()` returns. */
const propsFor = (
  view: InstalledView,
  fields: Fields,
  selected: boolean,
  element: () => HTMLElement | null,
): NodeViewProps => {
  const { editor } = view
  const locate = (): SyntaxNode | null => {
    const el = element()
    const cm: EditorView = editor.view
    if (!el || editor.isDestroyed || !cm.contentDOM.contains(el)) return null
    return nodeAt(cm.state, view, cm.posAtDOM(el))
  }
  const write = (changes: (node: SyntaxNode) => readonly ChangeSpec[] | null, userEvent: string): boolean => {
    const node = locate()
    const spec = node && editor.isEditable ? changes(node) : null
    if (!spec) return false
    editor.view.dispatch({ changes: editor.state.changes(spec), userEvent })
    return true
  }
  return {
    editor,
    name: view.feature,
    fields,
    selected,
    update: values => write(node => nodeFieldChanges(editor.state, node, view.spec, values), 'input.format'),
    remove: () => write(node => [{ from: node.from, to: node.to }], 'delete'),
    range: () => {
      const node = locate()
      return node && { from: node.from, to: node.to }
    },
    select: () => {
      const node = locate()
      if (!node) return
      const anchor = covered(editor.state, node, view.renderer.covers).to
      editor.view.focus()
      editor.view.dispatch({ selection: { anchor }, scrollIntoView: true })
    },
  }
}

/** The view mounted in each element, so a reused element gets new props instead of a new view. */
const mounted = new WeakMap<HTMLElement, { readonly view: NodeView; readonly installed: InstalledView }>()

const markSelected = (dom: HTMLElement, selected: boolean): void => {
  dom.toggleAttribute('data-selected', selected)
}

class NodeViewWidget extends WidgetType {
  readonly installed: InstalledView
  readonly fields: Fields
  readonly selected: boolean
  /** The Markdown the view covers, shown instead when the view throws. */
  readonly source: string

  constructor(installed: InstalledView, fields: Fields, selected: boolean, source: string) {
    super()
    this.installed = installed
    this.fields = fields
    this.selected = selected
    this.source = source
  }

  #report(error: unknown): void {
    reportOnce(this.installed.editor, this.installed.renderer, error, `the node view for ${this.installed.feature}`)
  }

  override eq(other: NodeViewWidget): boolean {
    return (
      other.installed === this.installed &&
      other.selected === this.selected &&
      other.source === this.source &&
      sameFields(other.fields, this.fields)
    )
  }

  toDOM(): HTMLElement {
    let element: HTMLElement | null = null
    let view: NodeView | null = null
    try {
      view = this.installed.renderer.create(propsFor(this.installed, this.fields, this.selected, () => element))
    } catch (error) {
      this.#report(error)
    }
    if (!view) {
      const fallback = document.createElement('span')
      fallback.className = 'folio-node-view-failed'
      fallback.textContent = this.source
      return fallback
    }
    element = view.dom
    view.dom.classList.add('folio-node-view')
    markSelected(view.dom, this.selected)
    mounted.set(view.dom, { view, installed: this.installed })
    return view.dom
  }

  override updateDOM(dom: HTMLElement): boolean {
    const entry = mounted.get(dom)
    if (entry?.installed !== this.installed || !entry.view.update) return false
    try {
      entry.view.update(propsFor(this.installed, this.fields, this.selected, () => dom))
    } catch (error) {
      this.#report(error)
      return false
    }
    markSelected(dom, this.selected)
    return true
  }

  override destroy(dom: HTMLElement): void {
    mounted.get(dom)?.view.destroy?.()
    mounted.delete(dom)
  }

  // The view handles its own input; the editor leaves every event inside it alone.
  override ignoreEvent(): boolean {
    return true
  }
}

/** Which engine draws a node's view; the other only claims its range. */
export type EngineKind = 'inline' | 'block'

/**
 * Claim the range `view` covers on `node` unless the selection reveals it, and draw the view there
 * when the pass's engine is the one that owns it: the block engine when the node's preview handler is a
 * block handler or the range spans lines, otherwise the inline engine.
 */
export const drawNodeView = (
  state: EditorState,
  node: SyntaxNode,
  view: InstalledView,
  pass: {
    readonly kind: EngineKind
    readonly blockHandled: boolean
    readonly reveal: Reveal
    readonly claims: Claim[]
    readonly out: Range<Decoration>[]
  },
): void => {
  const { kind, blockHandled, claims, out } = pass
  const range = covered(state, node, view.renderer.covers)
  const { revealed, selected } = selectionOver(state, range, pass.reveal)
  if (revealed) return
  claims.push(range)
  const multiline = state.doc.lineAt(range.from).number !== state.doc.lineAt(range.to).number
  const owner: EngineKind = blockHandled || multiline ? 'block' : 'inline'
  if (owner !== kind) return
  const source = state.sliceDoc(range.from, range.to)
  const widget = new NodeViewWidget(view, readNodeFields(state, node, view.spec), selected, source)
  out.push(Decoration.replace({ widget, block: multiline }).range(range.from, range.to))
}

/** Looks up the view for a Lezer node name, caching the answer. */
export const viewLookup = (views: readonly InstalledView[]): ((name: string) => InstalledView | null) => {
  const cache = new Map<string, InstalledView | null>()
  return name => {
    const hit = cache.get(name)
    if (hit !== undefined) return hit
    const found = views.find(v => nameMatches(v.spec.node, name)) ?? null
    cache.set(name, found)
    return found
  }
}
