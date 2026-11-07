import { autocompletion } from '@codemirror/autocomplete'
import type { Completion, CompletionContext } from '@codemirror/autocomplete'
import { syntaxTree } from '@codemirror/language'
import { StateField } from '@codemirror/state'
import type { EditorState } from '@codemirror/state'
import { EditorView, showTooltip } from '@codemirror/view'
import type { Tooltip } from '@codemirror/view'
import {
  TABLE_TEMPLATE,
  insertBlock,
  insertCodeBlock,
  insertLink,
  isActive,
  setLinePrefix,
  toggleBold,
  toggleCode,
  toggleHighlight,
  toggleItalic,
  toggleStrike,
} from './commands'

// ---------- Slash menu ----------

type SlashItem = { label: string; hint: string; icon: string; section: string; run: (view: EditorView) => void }

const prefix = (p: string) => (view: EditorView) => setLinePrefix(view, p)
const block = (text: string, offset: number) => (view: EditorView) => insertBlock(view, text, offset)

const SECTIONS = ['Text', 'Lists', 'Blocks', 'Insert']

const SLASH_ITEMS: SlashItem[] = [
  { section: 'Text', label: 'Text', hint: '', icon: '¶', run: prefix('') },
  { section: 'Text', label: 'Heading 1', hint: '#', icon: 'H1', run: prefix('# ') },
  { section: 'Text', label: 'Heading 2', hint: '##', icon: 'H2', run: prefix('## ') },
  { section: 'Text', label: 'Heading 3', hint: '###', icon: 'H3', run: prefix('### ') },
  { section: 'Lists', label: 'Bullet list', hint: '-', icon: '•', run: prefix('- ') },
  { section: 'Lists', label: 'Numbered list', hint: '1.', icon: '1.', run: prefix('1. ') },
  { section: 'Lists', label: 'Task list', hint: '- [ ]', icon: '☐', run: prefix('- [ ] ') },
  { section: 'Blocks', label: 'Quote', hint: '>', icon: '❝', run: prefix('> ') },
  { section: 'Blocks', label: 'Callout', hint: '> [!note]', icon: 'ⓘ', run: block('> [!note] Note\n> ', 17) },
  { section: 'Blocks', label: 'Toggle', hint: '> [!note]-', icon: '▸', run: block('> [!note]- Toggle\n> ', 20) },
  { section: 'Blocks', label: 'Code block', hint: '```', icon: '</>', run: insertCodeBlock },
  { section: 'Insert', label: 'Table', hint: '| |', icon: '▦', run: block(TABLE_TEMPLATE, 2) },
  { section: 'Insert', label: 'Math block', hint: '$$', icon: '∑', run: block('$$\n\n$$', 3) },
  { section: 'Insert', label: 'Divider', hint: '---', icon: '—', run: block('---\n', 4) },
  { section: 'Insert', label: 'Image', hint: '![]()', icon: '🖼', run: block('![](https://)', 4) },
]

function slashSource(ctx: CompletionContext) {
  const l = ctx.state.doc.lineAt(ctx.pos)
  const before = ctx.state.sliceDoc(l.from, ctx.pos)
  const m = /(?:^|\s)\/([\w ]*)$/.exec(before)
  if (!m || m[1].length > 20) return null
  const from = ctx.pos - m[1].length
  return {
    from,
    validFor: /^[\w ]*$/,
    options: SLASH_ITEMS.map(
      (item, i): Completion => ({
        label: item.label,
        detail: item.hint,
        // Keep authoring order instead of alphabetical.
        section: { name: item.section, rank: SECTIONS.indexOf(item.section) },
        boost: 99 - i,
        type: item.icon,
        apply: (view, _c, f, t) => {
          // Remove "/query" first, then apply the block change.
          view.dispatch({ changes: { from: f - 1, to: t } })
          item.run(view)
        },
      }),
    ),
  }
}

export const slashMenu = autocompletion({
  override: [slashSource],
  icons: false,
  addToOptions: [
    {
      position: 20,
      render: c => {
        const el = document.createElement('span')
        el.className = 'cm-slash-icon'
        el.textContent = c.type ?? ''
        return el
      },
    },
  ],
})

// ---------- Bubble toolbar ----------

type Button = { label: string; title: string; node?: string; run: (v: EditorView) => boolean }

const BUTTONS: Button[] = [
  { label: 'B', title: 'Bold (⌘B)', node: 'StrongEmphasis', run: toggleBold },
  { label: 'I', title: 'Italic (⌘I)', node: 'Emphasis', run: toggleItalic },
  { label: 'S', title: 'Strikethrough (⌘⇧X)', node: 'Strikethrough', run: toggleStrike },
  { label: '</>', title: 'Code (⌘E)', node: 'InlineCode', run: toggleCode },
  { label: 'H', title: 'Highlight (⌘⇧H)', node: 'Highlight', run: toggleHighlight },
  { label: '🔗', title: 'Link (⌘K)', node: 'Link', run: insertLink },
]

function bubbleTooltip(state: EditorState): readonly Tooltip[] {
  const r = state.selection.main
  if (r.empty) return []
  return [
    {
      pos: r.from,
      end: r.to,
      above: true,
      arrow: false,
      create: view => {
        const dom = document.createElement('div')
        dom.className = 'cm-bubble'
        const render = () => {
          dom.replaceChildren(
            ...BUTTONS.map(b => {
              const btn = document.createElement('button')
              btn.textContent = b.label
              btn.title = b.title
              btn.className = `cm-bubble-btn cm-bubble-${b.node}`
              if (b.node && isActive(view.state, b.node)) btn.classList.add('is-active')
              btn.addEventListener('mousedown', e => {
                e.preventDefault()
                b.run(view)
              })
              return btn
            }),
          )
        }
        render()
        return { dom, update: render }
      },
    },
  ]
}

/** Keep the same tooltip object while it persists, so CodeMirror doesn't rebuild it. */
function stickyTooltipField(compute: (s: EditorState) => readonly Tooltip[]) {
  return StateField.define<readonly Tooltip[]>({
    create: compute,
    update(tooltips, tr) {
      if (!tr.docChanged && !tr.selection) return tooltips
      const next = compute(tr.state)
      if (tooltips.length && next.length) return [{ ...tooltips[0], pos: next[0].pos, end: next[0].end }]
      return next
    },
    provide: f => showTooltip.computeN([f], s => s.field(f)),
  })
}

export const bubbleMenu = [stickyTooltipField(bubbleTooltip)]

// ---------- Link popover ----------

type LinkInfo = { from: number; to: number; urlFrom: number; urlTo: number; textFrom: number; textTo: number }

/** The `[text](url)` link containing the cursor, if any. */
export function linkAt(state: EditorState, pos: number): LinkInfo | null {
  for (let n: any = syntaxTree(state).resolveInner(pos, -1); n; n = n.parent) {
    if (n.name !== 'Link') continue
    const marks: any[] = []
    let url: any = null
    for (let c = n.firstChild; c; c = c.nextSibling) {
      if (c.name === 'LinkMark') marks.push(c)
      if (c.name === 'URL') url = c
    }
    if (!url || marks.length < 2) return null
    return { from: n.from, to: n.to, urlFrom: url.from, urlTo: url.to, textFrom: marks[0].to, textTo: marks[1].from }
  }
  return null
}

function linkTooltip(state: EditorState): readonly Tooltip[] {
  const r = state.selection.main
  if (!r.empty) return []
  const link = linkAt(state, r.head)
  if (!link) return []
  return [
    {
      pos: link.from,
      end: link.to,
      above: false,
      arrow: false,
      create: view => {
        const dom = document.createElement('div')
        dom.className = 'cm-link-popover'
        const input = document.createElement('input')
        input.type = 'url'
        input.placeholder = 'Paste a link…'
        input.spellcheck = false
        const open = document.createElement('button')
        open.textContent = '↗'
        open.title = 'Open link'
        const unlink = document.createElement('button')
        unlink.textContent = 'Unlink'
        unlink.title = 'Remove link, keep text'
        dom.append(input, open, unlink)

        const current = () => linkAt(view.state, view.state.selection.main.head)
        const sync = () => {
          const l = current()
          if (l && document.activeElement !== input) input.value = view.state.sliceDoc(l.urlFrom, l.urlTo)
        }
        sync()

        input.addEventListener('keydown', e => {
          const l = current()
          if (e.key === 'Enter' && l) {
            e.preventDefault()
            view.dispatch({ changes: { from: l.urlFrom, to: l.urlTo, insert: input.value.trim() } })
            view.focus()
          } else if (e.key === 'Escape') {
            e.preventDefault()
            view.focus()
          }
        })
        open.addEventListener('mousedown', e => {
          e.preventDefault()
          const l = current()
          if (l) window.open(view.state.sliceDoc(l.urlFrom, l.urlTo), '_blank', 'noopener')
        })
        unlink.addEventListener('mousedown', e => {
          e.preventDefault()
          const l = current()
          if (!l) return
          const text = view.state.sliceDoc(l.textFrom, l.textTo)
          view.dispatch({ changes: { from: l.from, to: l.to, insert: text }, selection: { anchor: l.from + text.length } })
          view.focus()
        })
        return { dom, update: sync }
      },
    },
  ]
}

export const linkPopover = [stickyTooltipField(linkTooltip)]
