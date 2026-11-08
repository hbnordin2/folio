import { type EditorView, WidgetType } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'
import { Node } from '../definition/node.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'
import { type Field, groupField } from '../extension/fields.ts'
import { mergeAttributes, type PreviewContext } from '../preview/preview-context.ts'
import { ICONS, type IconPaths, svgIcon } from '../preview/svg-icon.ts'

/** `> [!type]± Title`: the type, the fold sign, and the title. */
const CALLOUT_HEAD = /^\s*>\s?\[!([\w-]+)\]([-+]?)[ \t]*/

/** `[!type]±` at the start of a callout's content, with the spaces after it. */
const CALLOUT_MARK_AND_GAP = /^(?<mark>\[![\w-]+\][-+]?)[ \t]*/

const GREATER_THAN = 62

/**
 * Obsidian callouts as their own block, `Callout`, so a quote and a callout never compete. It is a
 * blockquote whose first line starts with `[!type]`; every line keeps its `>` as a `QuoteMark`.
 */
export const calloutSyntax: MarkdownConfig = {
  defineNodes: [
    { name: 'CalloutMark' },
    {
      name: 'Callout',
      block: true,
      style: tags.quote,
      composite: (cx, line) => {
        if (line.next !== GREATER_THAN) return false
        line.addMarker(cx.elt('QuoteMark', cx.lineStart + line.pos, cx.lineStart + line.pos + 1))
        line.moveBase(line.pos + (/[ \t]/.test(line.text.charAt(line.pos + 1)) ? 2 : 1))
        return true
      },
    },
  ],
  parseBlock: [
    {
      name: 'Callout',
      before: 'Blockquote',
      parse(cx, line) {
        if (line.next !== GREATER_THAN || !CALLOUT_HEAD.test(line.text.slice(line.pos))) return false
        cx.startComposite('Callout', line.pos)
        cx.addElement(cx.elt('QuoteMark', cx.lineStart + line.pos, cx.lineStart + line.pos + 1))
        const content = line.pos + (/[ \t]/.test(line.text.charAt(line.pos + 1)) ? 2 : 1)
        // `[!type]±` is the callout's own syntax. As a `CalloutMark` it is not left in the title's
        // paragraph, where the inline parser would read it as a link. `moveBase` does not move
        // `line.pos`, so positions are counted from `content`. `CALLOUT_HEAD` matched, so it does too.
        const head = CALLOUT_MARK_AND_GAP.exec(line.text.slice(content))
        const markEnd = content + (head?.groups?.['mark']?.length ?? 0)
        cx.addElement(cx.elt('CalloutMark', cx.lineStart + content, cx.lineStart + markEnd))
        line.moveBase(content + (head?.[0].length ?? 0))
        return null
      },
    },
  ],
}

/** The innermost quote-like block (`Blockquote` or `Callout`) that contains `pos`. */
const nearestQuote = (root: SyntaxNode, pos: number): string | null => {
  for (let n: SyntaxNode | null = root.resolveInner(pos, 1); n; n = n.parent) {
    if (n.name === 'Blockquote' || n.name === 'Callout') return n.name
  }
  return null
}

export interface CalloutOptions {
  /** The icon for each callout type, as stroke-icon path data (`IconPaths`). Unknown types use `note`'s. */
  readonly icons: Readonly<Record<string, IconPaths>>
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    callout: {
      /** Turn the selected lines into a callout. `folded` makes it a toggle that starts closed. */
      setCallout: (attributes?: { type?: string; title?: string; folded?: boolean }) => ReturnType
    }
  }
}

const CALLOUT_ICONS: Readonly<Record<string, IconPaths>> = {
  note: ICONS.info,
  info: ICONS.info,
  tip: ICONS.lightbulb,
  success: ICONS.circleCheck,
  question: ICONS.circleHelp,
  warning: ICONS.triangleAlert,
  danger: ICONS.octagonX,
  quote: ICONS.quote,
}

/** What the head widget draws in place of `> [!type]±`. */
interface CalloutHeadSpec {
  readonly type: string
  /** `-` (folded), `+` (open) or empty (not foldable). */
  readonly fold: string
  readonly showLabel: boolean
  readonly icon: IconPaths
}

const span = (className: string): HTMLSpanElement => {
  const el = document.createElement('span')
  el.className = className
  return el
}

class CalloutHead extends WidgetType {
  readonly spec: CalloutHeadSpec
  constructor(spec: CalloutHeadSpec) {
    super()
    this.spec = spec
  }
  override eq(other: CalloutHead): boolean {
    const a = this.spec
    const b = other.spec
    return a.type === b.type && a.fold === b.fold && a.showLabel === b.showLabel && a.icon === b.icon
  }
  toDOM(view: EditorView): HTMLElement {
    const { type, fold, showLabel } = this.spec
    const el = span('folio-callout-head')
    el.append(svgIcon(this.spec.icon, 'folio-callout-icon'))
    if (showLabel) {
      const label = span('folio-callout-title')
      label.textContent = type.charAt(0).toUpperCase() + type.slice(1)
      el.append(label)
    }
    if (fold !== '') {
      const folded = fold === '-'
      const button = document.createElement('button')
      button.type = 'button'
      button.className = `folio-callout-toggle${folded ? ' is-folded' : ''}`
      button.setAttribute('aria-expanded', String(!folded))
      button.setAttribute('aria-label', folded ? 'Expand' : 'Collapse')
      button.append(svgIcon(ICONS.chevronRight, 'folio-callout-chevron'))
      button.addEventListener('mousedown', event => {
        event.preventDefault()
        // The fold state is Markdown: flip `[!type]-` and `[!type]+`.
        const line = view.state.doc.lineAt(view.posAtDOM(el))
        const sign = line.from + line.text.indexOf(']', line.text.indexOf('[!')) + 1
        view.dispatch({ changes: { from: sign, to: sign + 1, insert: folded ? '+' : '-' }, userEvent: 'input.toggle' })
      })
      el.append(button)
    }
    return el
  }
  // The fold button handles its own clicks, so the editor leaves every event in the head alone.
  override ignoreEvent(): boolean {
    return true
  }
}

/** The parts of a callout's first line, or `null` when it is not a callout head. */
const parseHead = (text: string, icons: CalloutOptions['icons']) => {
  const head = CALLOUT_HEAD.exec(text)
  if (!head) return null
  const type = (head[1] ?? 'note').toLowerCase()
  const icon = icons[type]
  return {
    type,
    fold: head[2] ?? '',
    length: head[0].length,
    title: text.slice(head[0].length),
    // An unknown type draws as a note.
    kind: icon === undefined ? 'note' : type,
    icon: icon ?? icons['note'] ?? ICONS.info,
  }
}

/**
 * Hide a callout's `>` marks from its second line on, or dim them on a line the cursor touches.
 * Lezer attaches a continuation line's `>` to the block inside, so all descendants are searched.
 */
const drawQuoteMarks = (ctx: PreviewContext, firstLineEnd: number): void => {
  ctx.node.toTree().iterate({
    enter: n => {
      if (n.name !== 'QuoteMark') return
      const from = ctx.from + n.from
      if (from < firstLineEnd || nearestQuote(ctx.node, from) !== 'Callout') return
      if (ctx.lineTouched(from)) ctx.mark(from, from + 1, { class: 'folio-syntax' })
      else ctx.hide(from, from + 1, true)
    },
  })
}

const drawCallout = (ctx: PreviewContext, icons: CalloutOptions['icons'], attributes: HTMLAttributes): void => {
  const doc = ctx.state.doc
  const first = doc.lineAt(ctx.from)
  const last = doc.lineAt(ctx.to)
  const head = parseHead(first.text, icons)
  if (!head) return
  const headEnd = first.from + head.length
  const folded = head.fold === '-' && last.number > first.number && !ctx.touches(first.to + 1, last.to)
  for (let n = first.number; n <= last.number; n++) {
    const line = doc.line(n)
    const classes = ['folio-callout', `folio-callout-${head.kind}`]
    if (n === first.number) classes.push('folio-callout-first')
    if (n === last.number || (folded && n === first.number)) classes.push('folio-callout-last')
    ctx.lines(line.from, line.from, mergeAttributes({ class: classes.join(' ') }, attributes))
  }
  if (ctx.lineTouched(first.from)) ctx.mark(first.from, headEnd, { class: 'folio-syntax' })
  else
    ctx.replace(
      first.from,
      headEnd,
      new CalloutHead({ type: head.type, fold: head.fold, showLabel: head.title === '', icon: head.icon }),
    )
  if (head.title !== '') ctx.mark(headEnd, first.to, { class: 'folio-callout-title' })
  drawQuoteMarks(ctx, first.to)
  if (folded) ctx.collapse(first.to + 1, last.to)
}

/** The callout's first line, with its parts as named groups. */
const CALLOUT_FIELDS = /\s*>\s?\[!(?<type>[\w-]+)\](?<fold>[-+]?)(?<gap>[ \t]*)(?<title>.*)/

const foldSign = groupField(CALLOUT_FIELDS, 'fold')
const gap = groupField(CALLOUT_FIELDS, 'gap')
const titleGroup = groupField(CALLOUT_FIELDS, 'title')

/** The title. Giving an untitled callout one also writes the space between `]` and the title. */
const titleField: Field = {
  read: titleGroup.read,
  write: (target, value) => {
    const spaced = typeof value === 'string' && value !== '' && gap.read(target) === '' ? ` ${value}` : value
    return titleGroup.write?.(target, spaced) ?? null
  },
}

/** Whether the callout is a toggle at all (`-` or `+`). Read-only: `folded` changes the sign. */
const foldableField: Field = {
  read: target => {
    const sign = foldSign.read(target)
    return sign !== null && sign !== ''
  },
}

/**
 * Whether the callout is a toggle that starts closed (`-`). Unfolding a toggle keeps it a toggle,
 * open (`+`); a callout that was never a toggle stays one that is not.
 */
const foldedField: Field = {
  read: target => foldSign.read(target) === '-',
  write: (target, value) => {
    const sign = foldSign.read(target)
    if (typeof value !== 'boolean' || sign === null) return null
    const next = value ? '-' : sign === '' ? '' : '+'
    return foldSign.write?.(target, next) ?? null
  },
}

/** `> [!tip] Title` callouts; `> [!note]- Title` is a toggle that starts folded. */
export const Callout: Extension<CalloutOptions> = Node.create<CalloutOptions>({
  name: 'callout',
  syntax: { node: 'Callout' },
  fields: {
    type: groupField(CALLOUT_FIELDS, 'type'),
    folded: foldedField,
    foldable: foldableField,
    title: titleField,
  },
  addMeta: () => ({ callout: { label: 'Callout', icon: 'info', group: 'Blocks' } }),
  addOptions: () => ({ icons: CALLOUT_ICONS, HTMLAttributes: {} }),
  addMarkdownSyntax: () => [calloutSyntax],
  addPreview() {
    const { icons, HTMLAttributes: attributes } = this.options
    return {
      Callout: {
        block: true,
        handle: ctx => {
          drawCallout(ctx, icons, attributes)
        },
      },
    }
  },
  addCommands: () => ({
    setCallout:
      ({ type = 'note', title = '', folded } = {}) =>
      ({ state, dispatch }) => {
        const sel = state.selection.main
        const a = state.doc.lineAt(sel.from)
        const b = state.doc.lineAt(sel.to)
        const sign = folded === undefined ? '' : folded ? '-' : '+'
        const headline = `> [!${type}]${sign}${title === '' ? '' : ` ${title}`}`
        const body = state
          .sliceDoc(a.from, b.to)
          .split('\n')
          .map(l => (l === '' ? '>' : `> ${l}`))
          .join('\n')
        const insert = `${headline}\n${body}`
        dispatch?.({
          changes: { from: a.from, to: b.to, insert },
          selection: { anchor: a.from + insert.length },
          userEvent: 'input.format',
        })
        return true
      },
  }),
})
