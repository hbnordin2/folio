import { syntaxTree } from '@codemirror/language'
import type { EditorState, Range } from '@codemirror/state'
import { Decoration, EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import type { DecorationSet, ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { CALLOUT } from './blocks'
import { InlineMathWidget } from './math'

/**
 * Obsidian-style live preview. The document is always the Markdown string;
 * this plugin only *decorates* it: syntax is hidden, except where the
 * cursor touches it, in which case the raw characters reappear.
 */

const hidden = Decoration.replace({})
const mark = (cls: string) => Decoration.mark({ class: cls })
const line = (cls: string) => Decoration.line({ class: cls })

// ---------- widgets ----------

class BulletWidget extends WidgetType {
  eq() { return true }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'cm-bullet'
    el.textContent = '•'
    return el
  }
}

class CheckboxWidget extends WidgetType {
  constructor(readonly checked: boolean) { super() }
  eq(other: CheckboxWidget) { return other.checked === this.checked }
  toDOM(view: EditorView) {
    const wrap = document.createElement('span')
    wrap.className = 'cm-task-checkbox'
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = this.checked
    box.addEventListener('mousedown', e => {
      e.preventDefault()
      const pos = view.posAtDOM(wrap) // start of `[ ]`
      view.dispatch({
        changes: { from: pos + 1, to: pos + 2, insert: this.checked ? ' ' : 'x' },
        userEvent: 'input.toggle',
      })
    })
    wrap.appendChild(box)
    return wrap
  }
  ignoreEvent() { return false }
}

class HrWidget extends WidgetType {
  eq() { return true }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'cm-hr'
    return el
  }
}

class LangLabelWidget extends WidgetType {
  constructor(readonly lang: string) { super() }
  eq(other: LangLabelWidget) { return other.lang === this.lang }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'cm-code-lang'
    el.textContent = this.lang
    return el
  }
}

const YOUTUBE = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/

class MediaWidget extends WidgetType {
  constructor(readonly src: string, readonly alt: string) { super() }
  eq(other: MediaWidget) { return other.src === this.src && other.alt === this.alt }
  toDOM() {
    const yt = YOUTUBE.exec(this.src)
    if (yt) {
      // `![](youtube-url)` is our Markdown form for an embed: no width/height/start.
      const frame = document.createElement('iframe')
      frame.className = 'cm-embed'
      frame.src = `https://www.youtube-nocookie.com/embed/${yt[1]}`
      frame.allowFullscreen = true
      return frame
    }
    const img = document.createElement('img')
    img.className = 'cm-image'
    img.src = this.src
    img.alt = this.alt
    return img
  }
}

const CALLOUT_TYPES: Record<string, string> = {
  note: 'ⓘ',
  info: 'ⓘ',
  tip: '💡',
  success: '✓',
  question: '?',
  warning: '⚠',
  danger: '⛔',
  quote: '❝',
}

class CalloutHeadWidget extends WidgetType {
  constructor(readonly type: string, readonly fold: string, readonly showLabel: boolean) { super() }
  eq(o: CalloutHeadWidget) { return o.type === this.type && o.fold === this.fold && o.showLabel === this.showLabel }
  toDOM(view: EditorView) {
    const el = document.createElement('span')
    el.className = 'cm-callout-head'
    const icon = document.createElement('span')
    icon.className = 'cm-callout-icon'
    icon.textContent = CALLOUT_TYPES[this.type] ?? 'ⓘ'
    el.append(icon)
    if (this.showLabel) {
      const label = document.createElement('span')
      label.className = 'cm-callout-title'
      label.textContent = this.type[0].toUpperCase() + this.type.slice(1)
      el.append(label)
    }
    if (this.fold) {
      const chevron = document.createElement('button')
      chevron.className = `cm-callout-chevron ${this.fold === '-' ? 'is-folded' : ''}`
      chevron.textContent = '›'
      chevron.title = this.fold === '-' ? 'Expand (writes `+`)' : 'Collapse (writes `-`)'
      chevron.addEventListener('mousedown', e => {
        e.preventDefault()
        // The fold state is Markdown: flip `[!type]-` ↔ `[!type]+`.
        const start = view.posAtDOM(el)
        const lineText = view.state.doc.lineAt(start).text
        const i = lineText.indexOf(']', lineText.indexOf('[!'))
        const at = view.state.doc.lineAt(start).from + i + 1
        view.dispatch({ changes: { from: at, to: at + 1, insert: this.fold === '-' ? '+' : '-' } })
      })
      el.append(chevron)
    }
    return el
  }
  ignoreEvent() { return true }
}

class PlaceholderWidget extends WidgetType {
  constructor(readonly text: string) { super() }
  eq(o: PlaceholderWidget) { return o.text === this.text }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'cm-placeholder-line'
    el.textContent = this.text
    el.setAttribute('aria-hidden', 'true')
    return el
  }
}

// ---------- helpers ----------

function touches(state: EditorState, from: number, to: number, focused: boolean) {
  if (!focused) return false
  for (const r of state.selection.ranges) if (r.from <= to && r.to >= from) return true
  return false
}

function children(node: SyntaxNode, name: string) {
  const out: SyntaxNode[] = []
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.name === name) out.push(c)
  return out
}

/** Extend a block marker (`#`, `>`) over the single space that follows it. */
function withSpace(state: EditorState, to: number) {
  return state.sliceDoc(to, to + 1) === ' ' ? to + 1 : to
}

const INLINE: Record<string, { cls: string; markName: string }> = {
  StrongEmphasis: { cls: 'cm-strong', markName: 'EmphasisMark' },
  Emphasis: { cls: 'cm-em', markName: 'EmphasisMark' },
  Strikethrough: { cls: 'cm-strike', markName: 'StrikethroughMark' },
  Highlight: { cls: 'cm-highlight', markName: 'HighlightMark' },
  InlineCode: { cls: 'cm-inline-code', markName: 'CodeMark' },
}

// ---------- decoration builder ----------

function build(view: EditorView): DecorationSet {
  const { state } = view
  const focused = view.hasFocus
  const out: Range<Decoration>[] = []
  const lineActive = (pos: number) => {
    const l = state.doc.lineAt(pos)
    return touches(state, l.from, l.to, focused)
  }
  const eachLine = (from: number, to: number, fn: (l: { from: number; to: number; number: number }) => void) => {
    for (let pos = from; pos <= to; ) {
      const l = state.doc.lineAt(pos)
      fn(l)
      pos = l.to + 1
    }
  }

  for (const { from, to } of view.visibleRanges) {
    syntaxTree(state).iterate({
      from,
      to,
      enter: ref => {
        const node = ref.node
        const name = node.name

        // Headings
        const h = /^ATXHeading(\d)$/.exec(name)
        if (h) {
          out.push(line(`cm-h cm-h${h[1]}`).range(state.doc.lineAt(node.from).from))
          if (!lineActive(node.from)) {
            for (const m of children(node, 'HeaderMark')) {
              if (m.to > m.from) out.push(hidden.range(m.from, withSpace(state, m.to)))
            }
          }
          return
        }

        // Blockquote / callout (`> [!type]± Title`)
        if (name === 'Blockquote') {
          const first = state.doc.lineAt(node.from)
          const last = state.doc.lineAt(node.to)
          const callout = CALLOUT.exec(first.text)
          if (!callout) {
            eachLine(node.from, node.to, l => out.push(line('cm-quote').range(l.from)))
            return
          }
          const type = callout[1].toLowerCase()
          const fold = callout[2]
          const folded = fold === '-'
          eachLine(node.from, node.to, l => {
            const cls = ['cm-callout', `cm-callout-${CALLOUT_TYPES[type] ? type : 'note'}`]
            if (l.from === first.from) cls.push('cm-callout-first')
            if (l.from === last.from || (folded && l.from === first.from)) cls.push('cm-callout-last')
            out.push(line(cls.join(' ')).range(l.from))
          })
          if (!lineActive(first.from)) {
            const headEnd = first.from + first.text.length - callout[3].length
            out.push(
              Decoration.replace({ widget: new CalloutHeadWidget(type, fold, !callout[3]) }).range(first.from, headEnd),
            )
          } else {
            out.push(mark('cm-formatting').range(first.from, first.from + first.text.length - callout[3].length))
          }
          if (callout[3]) out.push(mark('cm-callout-title').range(first.to - callout[3].length, first.to))
          return
        }
        if (name === 'QuoteMark') {
          // A callout's first line is handled by its header widget.
          if (CALLOUT.test(state.doc.lineAt(node.from).text)) return
          if (!lineActive(node.from)) out.push(hidden.range(node.from, withSpace(state, node.to)))
          return
        }

        // Fenced code
        if (name === 'FencedCode') {
          const first = state.doc.lineAt(node.from)
          const last = state.doc.lineAt(node.to)
          const active = touches(state, node.from, node.to, focused)
          const marks = children(node, 'CodeMark')
          eachLine(node.from, node.to, l => {
            const cls = ['cm-codeblock']
            if (l.from === first.from) cls.push('cm-codeblock-start')
            if (l.from === last.from) cls.push('cm-codeblock-end')
            out.push(line(cls.join(' ')).range(l.from))
          })
          if (!active) {
            const info = children(node, 'CodeInfo')[0]
            const lang = info ? state.sliceDoc(info.from, info.to) : ''
            out.push(Decoration.replace({ widget: new LangLabelWidget(lang) }).range(first.from, first.to))
            if (marks.length > 1 && last.from !== first.from) out.push(hidden.range(last.from, last.to))
          }
          return false
        }

        // Inline marks: bold, italic, strike, highlight, inline code
        const inline = INLINE[name]
        if (inline) {
          out.push(mark(inline.cls).range(node.from, node.to))
          const active = touches(state, node.from, node.to, focused)
          for (const m of children(node, inline.markName)) {
            out.push((active ? mark('cm-formatting') : hidden).range(m.from, m.to))
          }
          return name === 'InlineCode' ? false : undefined
        }

        // Links: [text](url)
        if (name === 'Link') {
          const marks = children(node, 'LinkMark')
          const active = touches(state, node.from, node.to, focused)
          if (marks.length >= 2) {
            const textFrom = marks[0].to
            const textTo = marks[1].from
            const url = children(node, 'URL')[0]
            const href = url ? state.sliceDoc(url.from, url.to) : ''
            out.push(
              Decoration.mark({ class: 'cm-link', attributes: { 'data-href': href, title: href } }).range(textFrom, textTo),
            )
            if (active) {
              out.push(mark('cm-formatting').range(marks[0].from, marks[0].to))
              out.push(mark('cm-formatting cm-link-url').range(marks[1].from, node.to))
            } else {
              out.push(hidden.range(marks[0].from, marks[0].to))
              out.push(hidden.range(marks[1].from, node.to))
            }
          }
          return false
        }

        // Images / embeds
        if (name === 'Image') {
          if (!touches(state, node.from, node.to, focused)) {
            const url = children(node, 'URL')[0]
            const marks = children(node, 'LinkMark')
            const src = url ? state.sliceDoc(url.from, url.to) : ''
            const alt = marks.length >= 2 ? state.sliceDoc(marks[0].to, marks[1].from) : ''
            out.push(Decoration.replace({ widget: new MediaWidget(src, alt) }).range(node.from, node.to))
          }
          return false
        }

        // List markers
        if (name === 'ListMark') {
          const item = node.parent
          const list = item?.parent
          const isTask = !!item && children(item, 'Task').length > 0
          const active = lineActive(node.from)
          if (list?.name === 'BulletList') {
            if (isTask) {
              if (!active) out.push(hidden.range(node.from, withSpace(state, node.to)))
            } else if (!active) {
              out.push(Decoration.replace({ widget: new BulletWidget() }).range(node.from, node.to))
            } else {
              out.push(mark('cm-formatting').range(node.from, node.to))
            }
          } else {
            out.push(mark('cm-list-number').range(node.from, node.to))
          }
          return
        }

        // Task checkbox
        if (name === 'TaskMarker') {
          const text = state.sliceDoc(node.from, node.to)
          const checked = /x/i.test(text)
          if (!touches(state, node.from, node.to, focused)) {
            out.push(Decoration.replace({ widget: new CheckboxWidget(checked) }).range(node.from, node.to))
          }
          if (checked && node.parent) {
            const end = state.doc.lineAt(node.from).to
            if (end > node.to) out.push(mark('cm-task-done').range(node.to, end))
          }
          return
        }

        // Horizontal rule
        if (name === 'HorizontalRule') {
          if (!lineActive(node.from)) {
            out.push(Decoration.replace({ widget: new HrWidget() }).range(node.from, node.to))
          }
          return
        }

        // Tables are replaced by the grid widget (blocks.ts)
        if (name === 'Table') return false

        // Display math: rendered by blocks.ts; while editing, style the source
        if (name === 'BlockMath') {
          eachLine(node.from, node.to, l => out.push(line('cm-math-source').range(l.from)))
          return false
        }

        // Inline math
        if (name === 'InlineMath') {
          if (touches(state, node.from, node.to, focused)) {
            out.push(mark('cm-math-source-inline').range(node.from, node.to))
          } else {
            const tex = state.sliceDoc(node.from + 1, node.to - 1)
            out.push(Decoration.replace({ widget: new InlineMathWidget(tex) }).range(node.from, node.to))
          }
          return false
        }

        // Backslash escapes
        if (name === 'Escape') {
          if (!touches(state, node.from, node.to, focused)) out.push(hidden.range(node.from, node.from + 1))
          return
        }

        // Raw HTML is outside the dialect: show it, but flag it.
        if (name === 'HTMLTag' || name === 'HTMLBlock') {
          out.push(
            Decoration.mark({ class: 'cm-not-dialect', attributes: { title: 'Raw HTML is not part of the Folio dialect' } })
              .range(node.from, node.to),
          )
          return false
        }
      },
    })
  }

  // TipTap-style placeholder on the empty line holding the cursor
  const head = state.selection.main
  if (focused && head.empty) {
    const l = state.doc.lineAt(head.head)
    const inCode = syntaxTree(state).resolveInner(head.head, -1).name.match(/Code|Math/)
    if (l.text === '' && !inCode) {
      const text = state.doc.length === 0 ? 'Start writing, or type / for commands…' : 'Type / for commands…'
      out.push(Decoration.widget({ widget: new PlaceholderWidget(text), side: 1 }).range(l.from))
    }
  }

  return Decoration.set(out, true)
}

export const livePreview = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet
    constructor(view: EditorView) {
      this.decorations = build(view)
    }
    update(u: ViewUpdate) {
      if (
        u.docChanged ||
        u.selectionSet ||
        u.viewportChanged ||
        u.focusChanged ||
        syntaxTree(u.startState) !== syntaxTree(u.state)
      ) {
        this.decorations = build(u.view)
      }
    }
  },
  {
    decorations: v => v.decorations,
    eventHandlers: {
      // Cmd/Ctrl-click follows a link, like Obsidian.
      mousedown(e) {
        const el = (e.target as HTMLElement).closest('.cm-link') as HTMLElement | null
        if (el && (e.metaKey || e.ctrlKey) && el.dataset.href) {
          e.preventDefault()
          window.open(el.dataset.href, '_blank', 'noopener')
          return true
        }
        return false
      },
    },
  },
)
