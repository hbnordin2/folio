import { syntaxTree } from '@codemirror/language'
import type { EditorState, Extension, Range } from '@codemirror/state'
import { StateField } from '@codemirror/state'
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { focusState } from './focus-state.ts'
import { PreviewContext, type PreviewHandler, type PreviewHandlers } from './preview-context.ts'

/** Handlers split by engine, with the first claim on each node name kept. */
export interface ResolvedPreview {
  readonly inline: ReadonlyMap<string, PreviewHandler>
  readonly block: ReadonlyMap<string, PreviewHandler>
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
export const resolvePreview = (all: readonly PreviewHandlers[]): ResolvedPreview => {
  const inline: HandlerMap = new Map()
  const block: HandlerMap = new Map()
  for (const handlers of all) claim(handlers, inline, block)
  return { inline, block }
}

/** Walk the tree between `range.from` and `range.to`, running the handler for each node that has one. */
const collect = (
  state: EditorState,
  handlers: ReadonlyMap<string, PreviewHandler>,
  range: { readonly from: number; readonly to: number },
  out: Range<Decoration>[],
): void => {
  syntaxTree(state).iterate({
    from: range.from,
    to: range.to,
    enter: ref => {
      const handler = handlers.get(ref.name)
      if (!handler) return true
      const ctx = new PreviewContext(state, ref.node, out)
      handler(ctx)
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

/**
 * A blank line between blocks draws as a short gap (`folio-gap`), so spacing comes from the
 * stylesheet rather than from how many blank lines the author typed. The blank line holding the
 * cursor keeps its full height, so there is room to type on it.
 */
const addGaps = (
  state: EditorState,
  range: { readonly from: number; readonly to: number },
  out: Range<Decoration>[],
): void => {
  if (state.doc.lines === 1) return
  const focused = state.field(focusState, false) === true
  const cursorLines = new Set(focused ? state.selection.ranges.map(r => state.doc.lineAt(r.head).number) : [])
  for (let pos = range.from; pos <= range.to; ) {
    const line = state.doc.lineAt(pos)
    if (line.text.trim() === '' && !cursorLines.has(line.number) && !insideBlankKeepingBlock(state, line.from)) {
      out.push(gapLine.range(line.from))
    }
    pos = line.to + 1
  }
}

const treeOrFocusChanged = (update: { state: EditorState; startState: EditorState }): boolean =>
  syntaxTree(update.state) !== syntaxTree(update.startState) ||
  update.state.field(focusState, false) !== update.startState.field(focusState, false)

/**
 * The two engines. Inline handlers run over the visible ranges only, in a ViewPlugin. Block
 * handlers run over the whole document in a StateField, which CodeMirror requires for
 * decorations that replace line breaks.
 */
export const previewEngine = (resolved: ResolvedPreview): Extension[] => {
  const buildInline = (view: EditorView): DecorationSet => {
    const out: Range<Decoration>[] = []
    for (const range of view.visibleRanges) {
      collect(view.state, resolved.inline, range, out)
      addGaps(view.state, range, out)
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
        if (u.docChanged || u.selectionSet || u.viewportChanged || treeOrFocusChanged(u)) {
          this.decorations = buildInline(u.view)
        }
      }
    },
    { decorations: v => v.decorations },
  )

  const buildBlocks = (state: EditorState): DecorationSet => {
    const out: Range<Decoration>[] = []
    collect(state, resolved.block, { from: 0, to: state.doc.length }, out)
    return Decoration.set(out, true)
  }

  const blockField = StateField.define<DecorationSet>({
    create: buildBlocks,
    update(deco, tr) {
      if (tr.docChanged || tr.selection || treeOrFocusChanged(tr)) return buildBlocks(tr.state)
      return deco
    },
    provide: f => [EditorView.decorations.from(f), EditorView.atomicRanges.of(v => v.state.field(f))],
  })

  return resolved.block.size > 0 ? [inlinePlugin, blockField] : [inlinePlugin]
}
