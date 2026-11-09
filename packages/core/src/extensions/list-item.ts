import type { EditorState } from '@codemirror/state'
import { type EditorView, WidgetType } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { HTMLAttributes } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { ancestorAt } from '../helpers/syntax.ts'
import { mergeAttributes, type PreviewContext } from '../preview/preview-context.ts'
import { SpanWidget } from '../preview/span-widget.ts'

export interface ListItemOptions {
  /** Merged onto every line of a list item. */
  readonly HTMLAttributes: HTMLAttributes
}

/** How far past a task's marker start its `[` can be: `- [`, or `10. [` in an ordered task. */
const MARKER_REACH = 8

const labelFor = (checked: boolean): string => (checked ? 'Completed task' : 'Task')

class CheckboxWidget extends WidgetType {
  readonly checked: boolean
  constructor(checked: boolean) {
    super()
    this.checked = checked
  }
  override eq(other: CheckboxWidget): boolean {
    return other.checked === this.checked
  }
  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('span')
    wrap.className = 'folio-list-marker folio-task-checkbox'
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = this.checked
    box.setAttribute('aria-label', labelFor(this.checked))
    box.addEventListener('mousedown', event => {
      event.preventDefault()
      // The widget replaces `- [ ] `, so the state character is three after its start.
      const start = view.posAtDOM(wrap)
      const at = start + view.state.sliceDoc(start, start + MARKER_REACH).indexOf('[') + 1
      view.dispatch({ changes: { from: at, to: at + 1, insert: box.checked ? ' ' : 'x' }, userEvent: 'input.toggle' })
    })
    // The document decides the state; the browser's own toggle would undo `updateDOM`.
    box.addEventListener('click', event => {
      event.preventDefault()
    })
    wrap.append(box)
    return wrap
  }
  // Kept across a toggle, so the tick's transition has a state to run from.
  override updateDOM(dom: HTMLElement): boolean {
    const box = dom.querySelector('input')
    if (!box) return false
    box.checked = this.checked
    box.setAttribute('aria-label', labelFor(this.checked))
    return true
  }
  // Clicks on the checkbox reach the editor, which keeps focus and selection where they were.
  override ignoreEvent(): boolean {
    return false
  }
}

const checked = new CheckboxWidget(true)
const unchecked = new CheckboxWidget(false)
/** Bullets cycle disc, circle, square by depth, as HTML lists do. */
const BULLET_KINDS = 3
const bullets = new Map<number, SpanWidget>()
const bulletFor = (depth: number): SpanWidget => {
  const kind = String(((depth - 1) % BULLET_KINDS) + 1)
  const cached = bullets.get(depth)
  if (cached) return cached
  const widget = new SpanWidget({ class: `folio-list-marker folio-bullet folio-bullet-${kind}`, 'aria-hidden': 'true' })
  bullets.set(depth, widget)
  return widget
}

const indentOf = (text: string): number => /^[ \t]*/.exec(text)?.[0].length ?? 0

/** How many list items contain `node`, counting itself. */
const depthOf = (node: SyntaxNode): number => {
  let depth = 0
  for (let n: SyntaxNode | null = node; n; n = n.parent) if (n.name === 'ListItem') depth++
  return depth
}

/** Whether the innermost list item at `pos` is `item`. */
const ownsLine = (state: EditorState, pos: number, item: SyntaxNode): boolean => {
  const inner = ancestorAt(state, pos, 'ListItem', 1)
  return inner?.from === item.from && inner.to === item.to
}

/** The marker: the bullet, number or checkbox in the slot beside the first line's text. */
const drawMarker = (ctx: PreviewContext, depth: number): void => {
  const mark = ctx.children('ListMark')[0]
  if (!mark) return
  const line = ctx.state.doc.lineAt(ctx.from)
  const touched = ctx.lineTouched(line.from)
  const withSpace = (to: number): number => (ctx.sliceDoc(to, to + 1) === ' ' ? to + 1 : to)
  const taskMarker = ctx.node.getChild('Task')?.getChild('TaskMarker')
  if (ctx.node.parent?.name === 'OrderedList') {
    ctx.mark(mark.from, withSpace(mark.to), { class: 'folio-list-marker folio-list-number' })
    return
  }
  const end = withSpace(taskMarker ? taskMarker.to : mark.to)
  if (taskMarker) {
    const done = /x/i.test(ctx.sliceDoc(taskMarker.from, taskMarker.to))
    if (done && line.to > end) ctx.mark(end, line.to, { class: 'folio-task-done' })
    if (touched) ctx.mark(mark.from, end, { class: 'folio-list-marker folio-syntax' })
    else ctx.replace(mark.from, end, done ? checked : unchecked)
    return
  }
  if (touched) ctx.mark(mark.from, end, { class: 'folio-list-marker folio-syntax' })
  else ctx.replace(mark.from, end, bulletFor(depth))
}

/**
 * The layout of every list item, whatever its kind. Each of its lines starts its text at the
 * item's depth, set by `--folio-depth`; the source indentation is hidden, even on the cursor's
 * line, so revealing syntax never moves the text. The marker sits in a slot left of the text.
 */
export const ListItem: Extension<ListItemOptions> = Extension.create<ListItemOptions>({
  name: 'listItem',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const base = this.options.HTMLAttributes
    return {
      ListItem: ctx => {
        const depth = depthOf(ctx.node)
        const attributes = mergeAttributes({ class: 'folio-list-line', style: `--folio-depth: ${String(depth)}` }, base)
        const doc = ctx.state.doc
        for (let n = doc.lineAt(ctx.from).number; n <= doc.lineAt(ctx.to).number; n++) {
          const line = doc.line(n)
          const textStart = line.from + indentOf(line.text)
          if (!ownsLine(ctx.state, textStart, ctx.node)) continue
          ctx.lines(line.from, line.from, attributes)
          ctx.hide(line.from, textStart)
        }
        drawMarker(ctx, depth)
      },
    }
  },
})
