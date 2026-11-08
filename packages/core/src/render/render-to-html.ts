import { ensureSyntaxTree } from '@codemirror/language'
import { type EditorState, RangeSet } from '@codemirror/state'
import { Decoration, type DecorationSet, type EditorView, WidgetType } from '@codemirror/view'
import { classHighlighter, highlightTree } from '@lezer/highlight'
import { Editor } from '../editor/editor.ts'
import type { AnyExtension } from '../extension/extension.ts'
import { resolvePreview, wholeDocument } from '../preview/preview-plugin.ts'

/** One line of output, or a block widget that stands in for whole lines. */
interface Row {
  classes: string[]
  attributes: Record<string, string>
  html: string
  hidden: boolean
  block: string
}

const escapeHTML = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

const attributeString = (classes: readonly string[], attributes: Readonly<Record<string, string>>): string => {
  const cls = classes.filter(c => c !== '').join(' ')
  const parts = cls === '' ? [] : [`class="${escapeHTML(cls)}"`]
  for (const [key, value] of Object.entries(attributes)) parts.push(`${key}="${escapeHTML(value)}"`)
  return parts.length === 0 ? '' : ` ${parts.join(' ')}`
}

/** A decoration's class and other attributes, as its spec gives them. */
const specAttributes = (deco: Decoration): { cls: string; attributes: Record<string, string> } => {
  const cls: unknown = Reflect.get(deco.spec, 'class')
  const attributes: unknown = Reflect.get(deco.spec, 'attributes')
  const plain =
    typeof attributes === 'object' && attributes !== null
      ? Object.fromEntries(Object.entries(attributes).filter((e): e is [string, string] => typeof e[1] === 'string'))
      : {}
  return { cls: typeof cls === 'string' ? cls : '', attributes: plain }
}

const widgetOf = (deco: Decoration): WidgetType | null => {
  const widget: unknown = Reflect.get(deco.spec, 'widget')
  return widget instanceof WidgetType ? widget : null
}

/** Text wrapped in a span for each mark over it, outermost first. */
const marked = (text: string, marks: readonly Decoration[]): string => {
  let html = escapeHTML(text)
  for (const mark of marks.toReversed()) {
    const { cls, attributes } = specAttributes(mark)
    html = `<span${attributeString([cls], attributes)}>${html}</span>`
  }
  return html
}

/** How long to parse a long document before drawing what is parsed. */
const PARSE_BUDGET_MS = 60_000

/** The output being built: one row per document line. */
interface Output {
  readonly state: EditorState
  readonly view: EditorView
  readonly rows: Row[]
}

const rowAt = (out: Output, pos: number): Row | undefined => out.rows[out.state.doc.lineAt(pos).number - 1]

/** Text between `from` and `to` under `marks`, split at line ends. */
const writeSpan = (out: Output, from: number, to: number, marks: readonly Decoration[]): void => {
  const { doc } = out.state
  for (let pos = from; pos < to; ) {
    const line = doc.lineAt(pos)
    const end = Math.min(to, line.to)
    const row = rowAt(out, pos)
    if (row && end > pos) row.html += marked(out.state.sliceDoc(pos, end), marks)
    pos = end === line.to ? line.to + 1 : end
  }
}

/** A line decoration's class and attributes, added to its row. */
const writeLineDecoration = (out: Output, pos: number, deco: Decoration): void => {
  const row = rowAt(out, pos)
  if (!row) return
  const { cls, attributes } = specAttributes(deco)
  row.classes.push(cls)
  Object.assign(row.attributes, attributes)
}

/** A widget or a replaced range: inline within one line, or standing in for whole lines. */
const writeReplacement = (out: Output, from: number, to: number, deco: Decoration): void => {
  const widget = widgetOf(deco)
  const html = widget ? widget.toDOM(out.view).outerHTML : ''
  const first = out.state.doc.lineAt(from).number
  const last = out.state.doc.lineAt(to).number
  if (first === last && Reflect.get(deco.spec, 'block') !== true) {
    const row = rowAt(out, from)
    if (row) row.html += html
    return
  }
  const covered = out.rows.slice(first - 1, last)
  for (const row of covered) row.hidden = true
  const top = out.rows[first - 1]
  if (top) top.block = html
}

const rowHTML = (row: Row): string => {
  if (row.hidden) return row.block
  return `<div${attributeString(row.classes, row.attributes)}>${row.html === '' ? '<br>' : row.html}</div>`
}

/** Write each line of `state` with the decorations in `sets`. */
const serialize = (state: EditorState, view: EditorView, sets: readonly DecorationSet[]): string => {
  const rows: Row[] = Array.from({ length: state.doc.lines }, () => ({
    classes: ['cm-line'],
    attributes: {},
    html: '',
    hidden: false,
    block: '',
  }))
  const out: Output = { state, view, rows }
  RangeSet.spans(sets, 0, state.doc.length, {
    span: (from, to, active) => {
      writeSpan(out, from, to, active)
    },
    point: (from, to, deco) => {
      if (from === to && !widgetOf(deco)) writeLineDecoration(out, from, deco)
      else writeReplacement(out, from, to, deco)
    },
  })
  return rows.map(row => rowHTML(row)).join('')
}

/**
 * Draw `markdown` as the editor draws it without focus, with the same classes, so
 * `@folio-editor/core/style.css` gives it the same look: for previews, emails and printing. It
 * needs a DOM, because widgets draw themselves with one: a browser, or a DOM implementation such
 * as happy-dom on a server. Node views are not drawn; their preview handlers' drawing is.
 */
export const renderToHTML = (markdown: string, extensions: readonly AnyExtension[]): string => {
  const editor = new Editor({ content: markdown, extensions })
  try {
    const parsed = editor.state
    ensureSyntaxTree(parsed, parsed.doc.length, PARSE_BUDGET_MS)
    // A transaction picks up the parse that `ensureSyntaxTree` finished.
    const state = parsed.update({}).state
    const manager = editor.extensionManager
    const resolved = resolvePreview(manager.preview, {
      globalAttributes: manager.globalAttributes,
      syntaxNodes: manager.syntaxNodes,
    })
    const marks: { from: number; to: number; cls: string }[] = []
    const tree = ensureSyntaxTree(state, state.doc.length, PARSE_BUDGET_MS)
    if (tree) {
      highlightTree(tree, classHighlighter, (from, to, cls) => {
        marks.push({ from, to, cls })
      })
    }
    const highlight = Decoration.set(marks.map(m => Decoration.mark({ class: m.cls }).range(m.from, m.to)))
    const sets = [...wholeDocument(state, resolved), highlight]
    const lines = serialize(state, editor.view, sets)
    return `<div class="folio folio-live folio-static cm-editor"><div class="cm-content folio-content">${lines}</div></div>`
  } finally {
    editor.destroy()
  }
}
