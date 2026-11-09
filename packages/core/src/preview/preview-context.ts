import type { EditorState, Range } from '@codemirror/state'
import { Decoration, type WidgetType } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { HTMLAttributes } from '../editor/types.ts'
import { focusState } from './focus-state.ts'
import type { Claim } from './node-view.ts'
import { alwaysReveal, type Reveal } from './reveal.ts'

/** A preview handler decides how one Lezer node looks in live mode. It never edits the text. */
export type PreviewHandler = (ctx: PreviewContext) => void

/**
 * `block: true` marks a handler whose decorations replace whole lines or add block widgets,
 * such as a table. Folio runs those over the whole document, because CodeMirror requires it for
 * decorations that change line heights.
 */
export interface PreviewSpec {
  readonly handle: PreviewHandler
  readonly block?: boolean
}

/** Handlers by Lezer node name, such as `StrongEmphasis` or `ATXHeading2`. */
export type PreviewHandlers = Readonly<Record<string, PreviewHandler | PreviewSpec>>

/** Merge `class` lists; other attributes from `extra` win. */
export const mergeAttributes = (...all: readonly (HTMLAttributes | undefined)[]): HTMLAttributes => {
  const out: Record<string, string> = {}
  for (const attrs of all) {
    if (!attrs) continue
    for (const [key, value] of Object.entries(attrs)) {
      const prev = out[key]
      out[key] = key === 'class' && prev !== undefined && prev !== '' ? `${prev} ${value}` : value
    }
  }
  return out
}

const hidden = Decoration.replace({})

const NO_CLAIMS: readonly Claim[] = []

/** The vocabulary a preview handler draws with. One context exists per visited node. */
export class PreviewContext {
  readonly #out: Range<Decoration>[]
  readonly #claims: readonly Claim[]
  readonly #reveal: Reveal
  #skip = false
  readonly state: EditorState
  readonly node: SyntaxNode
  /** Whether this drawing is `renderToHTML`'s, for a page of its own, and not the editor's. */
  readonly exporting: boolean

  /**
   * `claims` are ranges node views draw over. `reveal` says where syntax may show under the
   * cursor: everywhere in Live mode, only in a revealed block in document mode.
   */
  constructor(
    state: EditorState,
    node: SyntaxNode,
    out: Range<Decoration>[],
    scope: { readonly claims?: readonly Claim[]; readonly reveal?: Reveal; readonly exporting?: boolean } = {},
  ) {
    this.state = state
    this.node = node
    this.#out = out
    this.#claims = scope.claims ?? NO_CLAIMS
    this.#reveal = scope.reveal ?? alwaysReveal
    this.exporting = scope.exporting ?? false
  }

  /** Whether a node view draws over all of `from`–`to`, so nothing there may be replaced. */
  #claimed(from: number, to: number): boolean {
    return this.#claims.some(c => from >= c.from && to <= c.to)
  }

  get from(): number {
    return this.node.from
  }

  get to(): number {
    return this.node.to
  }

  /** The node's Markdown source. */
  get text(): string {
    return this.state.sliceDoc(this.node.from, this.node.to)
  }

  /** Whether the editor has focus and a selection range touches this node. */
  get touched(): boolean {
    return this.touches(this.node.from, this.node.to)
  }

  /**
   * Whether the editor has focus and a selection range touches `from`–`to`, where syntax may show.
   * In document mode this is false outside a revealed block.
   */
  touches(from: number, to: number): boolean {
    if (this.state.field(focusState, false) !== true || !this.#reveal(this.state, from, to)) return false
    return this.state.selection.ranges.some(r => r.from <= to && r.to >= from)
  }

  /** Whether the editor has focus and a selection range touches the line at `pos`. */
  lineTouched(pos: number): boolean {
    const line = this.state.doc.lineAt(pos)
    return this.touches(line.from, line.to)
  }

  /** The node's direct children named `name`. */
  children(name: string): SyntaxNode[] {
    const out: SyntaxNode[] = []
    for (let c = this.node.firstChild; c; c = c.nextSibling) if (c.name === name) out.push(c)
    return out
  }

  sliceDoc(from: number, to: number): string {
    return this.state.sliceDoc(from, to)
  }

  /** Style a range. */
  mark(from: number, to: number, attributes: HTMLAttributes): void {
    if (to <= from) return
    const { class: cls, ...rest } = attributes
    this.#out.push(
      Decoration.mark({ ...(cls !== undefined && cls !== '' && { class: cls }), attributes: rest }).range(from, to),
    )
  }

  /** Style each line from `from` to `to`. */
  lines(from: number, to: number, attributes: HTMLAttributes): void {
    const { class: cls, ...rest } = attributes
    const deco = Decoration.line({ ...(cls !== undefined && cls !== '' && { class: cls }), attributes: rest })
    for (let pos = from; pos <= to; ) {
      const line = this.state.doc.lineAt(pos)
      this.#out.push(deco.range(line.from))
      pos = line.to + 1
    }
  }

  /** Hide a range. Pass `withSpace` to also hide one space after it, as after `#` or `>`. */
  hide(from: number, to: number, withSpace = false): void {
    const end = withSpace && this.state.sliceDoc(to, to + 1) === ' ' ? to + 1 : to
    if (end <= from || this.#claimed(from, end)) return
    // CodeMirror refuses an inline replacement across a line break, so each line's part is its own.
    for (let pos = from; pos < end; ) {
      const stop = Math.min(this.state.doc.lineAt(pos).to, end)
      if (stop > pos) this.#out.push(hidden.range(pos, stop))
      pos = stop + 1
    }
  }

  /**
   * Show `widget` instead of `from`–`to`. A block replacement must cover whole lines. Inside a range
   * a node view draws over, `replace`, `hide`, `collapse` and `widget` do nothing.
   */
  replace(from: number, to: number, widget: WidgetType, options: { block?: boolean } = {}): void {
    if (this.#claimed(from, to)) return
    const block = options.block ?? false
    // Inline syntax across a line break: the widget on its first line, and the rest hidden.
    const end = block ? to : Math.min(this.state.doc.lineAt(from).to, to)
    this.#out.push(Decoration.replace({ widget, block }).range(from, end))
    this.hide(end + 1, to)
  }

  /** Hide whole lines with nothing in their place, as for a folded callout. Block handlers only. */
  collapse(from: number, to: number): void {
    if (to > from && !this.#claimed(from, to)) this.#out.push(Decoration.replace({ block: true }).range(from, to))
  }

  /** Insert `widget` at `pos`. `side` > 0 puts it after the cursor position there. */
  widget(pos: number, widget: WidgetType, options: { side?: number; block?: boolean } = {}): void {
    if (this.#claims.some(c => pos > c.from && pos < c.to)) return
    this.#out.push(Decoration.widget({ widget, side: options.side ?? 0, block: options.block ?? false }).range(pos))
  }

  /**
   * The common inline case: style the whole node and hide its delimiter children (`markName`)
   * unless the selection touches the node, in which case they show as `folio-syntax`.
   */
  inlineMark(attributes: HTMLAttributes, markName: string): void {
    this.mark(this.from, this.to, attributes)
    const touched = this.touched
    for (const m of this.children(markName)) {
      if (touched) this.mark(m.from, m.to, { class: 'folio-syntax' })
      else this.hide(m.from, m.to)
    }
  }

  /** Do not visit this node's children. */
  skipChildren(): void {
    this.#skip = true
  }

  get skipped(): boolean {
    return this.#skip
  }
}
