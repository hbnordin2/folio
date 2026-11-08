import { syntaxTree } from '@codemirror/language'
import type { EditorState, Extension, Range } from '@codemirror/state'
import { StateField } from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { SyntaxNodeSpec } from '../extension/fields.ts'
import { focusState } from './focus-state.ts'
import {
  attributesLookup,
  drawGlobalAttributes,
  type FeatureAttributes,
  type GlobalAttributes,
} from './global-attributes.ts'
import { type Claim, drawNodeView, type EngineKind, type InstalledView, viewLookup } from './node-view.ts'
import { PreviewContext, type PreviewHandler, type PreviewHandlers } from './preview-context.ts'
import { alwaysReveal, type Reveal, revealedBlock, revealInOpenBlock } from './reveal.ts'

/** Handlers split by engine, with the first claim on each node name kept, and the node views. */
export interface ResolvedPreview {
  readonly inline: ReadonlyMap<string, PreviewHandler>
  readonly block: ReadonlyMap<string, PreviewHandler>
  readonly views: (name: string) => InstalledView | null
  readonly hasViews: boolean
  readonly attributes: (name: string) => FeatureAttributes | null
  /** Report an error thrown by `key`, a handler or renderer, once. */
  readonly report: (key: object, error: unknown, source: string) => void
}

type HandlerMap = Map<string, PreviewHandler>

/** Add each of `handlers` that no earlier extension has claimed to `inline` or `block`. */
const claim = (handlers: PreviewHandlers, inline: HandlerMap, block: HandlerMap): void => {
  for (const [name, spec] of Object.entries(handlers)) {
    if (inline.has(name) || block.has(name)) continue
    if (typeof spec === 'function') inline.set(name, spec)
    else (spec.block === true ? block : inline).set(name, spec.handle)
  }
}

/** Merge handler maps in priority order: the first extension to name a node owns it. */
export const resolvePreview = (
  all: readonly PreviewHandlers[],
  extras: {
    readonly views?: readonly InstalledView[]
    readonly globalAttributes?: readonly GlobalAttributes[]
    readonly syntaxNodes?: ReadonlyMap<string, SyntaxNodeSpec>
    readonly report?: ResolvedPreview['report']
  } = {},
): ResolvedPreview => {
  const { views = [], globalAttributes = [], syntaxNodes = new Map<string, SyntaxNodeSpec>() } = extras
  const report = extras.report ?? reportToPage
  const inline: HandlerMap = new Map()
  const block: HandlerMap = new Map()
  for (const handlers of all) claim(handlers, inline, block)
  return {
    inline,
    block,
    views: viewLookup(views),
    hasViews: views.length > 0,
    attributes: attributesLookup(globalAttributes, syntaxNodes),
    report,
  }
}

const pageReported = new WeakSet<object>()

/** Without an editor to report to: the page's error reporting, once per handler. */
const reportToPage: ResolvedPreview['report'] = (key, error) => {
  if (pageReported.has(key)) return
  pageReported.add(key)
  reportError(error)
}

/**
 * Walk the tree between `range.from` and `range.to`: draw or claim each node view, then run the
 * handler for each node this engine has one for.
 */
const collect = (
  state: EditorState,
  resolved: ResolvedPreview,
  range: { readonly kind: EngineKind; readonly from: number; readonly to: number; readonly reveal: Reveal },
  out: Range<Decoration>[],
): void => {
  const { kind, reveal } = range
  const handlers = kind === 'block' ? resolved.block : resolved.inline
  const claims: Claim[] = []
  syntaxTree(state).iterate({
    from: range.from,
    to: range.to,
    enter: ref => {
      const global = kind === 'inline' ? resolved.attributes(ref.name) : null
      if (global) drawGlobalAttributes(state, ref.node, global, out)
      const view = resolved.views(ref.name)
      if (view) {
        drawNodeView(state, ref.node, view, { kind, blockHandled: resolved.block.has(ref.name), reveal, claims, out })
      }
      const handler = handlers.get(ref.name)
      if (!handler) return true
      const drawn: Range<Decoration>[] = []
      const ctx = new PreviewContext(state, ref.node, drawn, { claims, reveal })
      try {
        handler(ctx)
      } catch (error) {
        // The node shows as text: keep nothing the handler drew and leave its children alone.
        resolved.report(handler, error, `the preview handler for ${ref.name}`)
        return false
      }
      out.push(...drawn)
      return !ctx.skipped
    },
  })
}

/** Blocks whose blank lines are content, not spacing between blocks. */
const KEEPS_BLANK_LINES = /^(?:FencedCode|CodeBlock|BlockMath|HTMLBlock|Table|CommentBlock)$/

const gapLine = Decoration.line({ class: 'folio-gap' })

const insideBlankKeepingBlock = (state: EditorState, pos: number): boolean => {
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(pos, 1); n; n = n.parent) {
    if (KEEPS_BLANK_LINES.test(n.name)) return true
  }
  return false
}

/** Whether line `n` is blank and follows a line with text: the break between two blocks. */
export const isSeparator = (state: EditorState, n: number): boolean =>
  n > 1 && state.doc.line(n).text.trim() === '' && state.doc.line(n - 1).text.trim() !== ''

/**
 * A blank line between blocks draws as a short gap (`folio-gap`), so spacing comes from the
 * stylesheet rather than from how many blank lines the author typed. The blank line holding the
 * cursor keeps its full height, so there is room to type on it. In document mode only the first
 * blank line after a block is a gap; the others are empty paragraphs, drawn at full height.
 */
const addGaps = (
  state: EditorState,
  range: { readonly from: number; readonly to: number },
  out: Range<Decoration>[],
  documentMode: boolean,
): void => {
  if (state.doc.lines === 1) return
  const focused = state.field(focusState, false) === true
  const cursorLines = new Set(focused ? state.selection.ranges.map(r => state.doc.lineAt(r.head).number) : [])
  for (let pos = range.from; pos <= range.to; ) {
    const line = state.doc.lineAt(pos)
    const gap = documentMode
      ? isSeparator(state, line.number)
      : line.text.trim() === '' && !cursorLines.has(line.number)
    if (gap && !insideBlankKeepingBlock(state, line.from)) out.push(gapLine.range(line.from))
    pos = line.to + 1
  }
}

const revealChanged = (update: { state: EditorState; startState: EditorState }): boolean =>
  update.state.field(revealedBlock, false) !== update.startState.field(revealedBlock, false)

/** Only the decorations that hide text, as atomic ranges take them. */
const hiddenOnly = (set: DecorationSet): DecorationSet => {
  const out: Range<Decoration>[] = []
  set.between(0, Number.MAX_SAFE_INTEGER, (from, to, value) => {
    if (value.point && to > from) out.push(value.range(from, to))
  })
  return Decoration.set(out)
}

/** A range the preview hides in document mode; `widget` when something is drawn in its place. */
export interface Hidden {
  readonly from: number
  readonly to: number
  readonly widget: boolean
}

/** What the preview hides between `from` and `to` in document mode, in order. */
export const hiddenRanges = (state: EditorState, resolved: ResolvedPreview, from: number, to: number): Hidden[] => {
  const out: Range<Decoration>[] = []
  for (const kind of ['inline', 'block'] as const)
    collect(state, resolved, { kind, from, to, reveal: revealInOpenBlock }, out)
  const hidden: Hidden[] = []
  for (const r of out) {
    if (!r.value.point || r.to <= r.from) continue
    hidden.push({ from: r.from, to: r.to, widget: Reflect.get(r.value.spec, 'widget') !== undefined })
  }
  return hidden.toSorted((a, b) => (a.from === b.from ? a.to - b.to : a.from - b.from))
}

const treeOrFocusChanged = (update: { state: EditorState; startState: EditorState }): boolean =>
  syntaxTree(update.state) !== syntaxTree(update.startState) ||
  update.state.field(focusState, false) !== update.startState.field(focusState, false)

/** Both engines' decorations over the whole document, for drawing it without a view. */
export const wholeDocument = (state: EditorState, resolved: ResolvedPreview): DecorationSet[] => {
  const all = { from: 0, to: state.doc.length, reveal: alwaysReveal }
  const inline: Range<Decoration>[] = []
  collect(state, resolved, { kind: 'inline', ...all }, inline)
  addGaps(state, all, inline, false)
  const block: Range<Decoration>[] = []
  collect(state, resolved, { kind: 'block', ...all }, block)
  return [Decoration.set(block, true), Decoration.set(inline, true)]
}

/**
 * The two engines. Inline handlers run over the visible ranges only, in a ViewPlugin. Block
 * handlers run over the whole document in a StateField, which CodeMirror requires for
 * decorations that replace line breaks.
 */
export const previewEngine = (resolved: ResolvedPreview, mode: { readonly document: boolean }): Extension[] => {
  const reveal = mode.document ? revealInOpenBlock : alwaysReveal
  const buildInline = (view: EditorView): DecorationSet => {
    const out: Range<Decoration>[] = []
    for (const range of view.visibleRanges) {
      collect(view.state, resolved, { kind: 'inline', from: range.from, to: range.to, reveal }, out)
      addGaps(view.state, range, out, mode.document)
    }
    return Decoration.set(out, true)
  }

  const inlinePlugin = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet
      constructor(view: EditorView) {
        this.decorations = buildInline(view)
      }
      update(u: ViewUpdate): void {
        if (u.docChanged || u.selectionSet || u.viewportChanged || treeOrFocusChanged(u) || revealChanged(u)) {
          this.decorations = buildInline(u.view)
        }
      }
    },
    { decorations: v => v.decorations },
  )
  // In document mode every hidden range is one unit for the cursor, inline ones included.
  const atomicInline = mode.document
    ? [EditorView.atomicRanges.of(view => hiddenOnly(view.plugin(inlinePlugin)?.decorations ?? Decoration.none))]
    : []

  const buildBlocks = (state: EditorState): DecorationSet => {
    const out: Range<Decoration>[] = []
    collect(state, resolved, { kind: 'block', from: 0, to: state.doc.length, reveal }, out)
    return Decoration.set(out, true)
  }

  const blockField = StateField.define<DecorationSet>({
    create: buildBlocks,
    update(deco, tr) {
      if (tr.docChanged || tr.selection || treeOrFocusChanged(tr) || revealChanged(tr)) return buildBlocks(tr.state)
      return deco
    },
    provide: f => [EditorView.decorations.from(f), EditorView.atomicRanges.of(v => v.state.field(f))],
  })

  const engines =
    resolved.block.size > 0 || resolved.hasViews || mode.document ? [inlinePlugin, blockField] : [inlinePlugin]
  return [...engines, ...atomicInline]
}
