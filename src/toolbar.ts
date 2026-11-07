import { redo, redoDepth, undo, undoDepth } from '@codemirror/commands'
import type { EditorState } from '@codemirror/state'
import { ViewPlugin } from '@codemirror/view'
import type { EditorView, ViewUpdate } from '@codemirror/view'
import {
  TABLE_TEMPLATE,
  insertBlock,
  insertCodeBlock,
  insertLink,
  isActive,
  linePrefix,
  setLinePrefix,
  toggleBold,
  toggleCode,
  toggleHighlight,
  toggleItalic,
  toggleStrike,
} from './commands'

/**
 * TipTap "Simple Editor"-style fixed toolbar. Every button is a text edit
 * on the Markdown; active state is read back from the syntax tree / line prefix.
 */

type Item =
  | { kind: 'sep' }
  | { kind: 'button'; label: string; title: string; run: (v: EditorView) => unknown; active?: (s: EditorState) => boolean; disabled?: (s: EditorState) => boolean; cls?: string }
  | { kind: 'menu'; title: string; current: (s: EditorState) => string; options: { label: string; hint: string; run: (v: EditorView) => unknown; active: (s: EditorState) => boolean }[] }

const currentPrefix = (s: EditorState) => linePrefix(s.doc.lineAt(s.selection.main.head).text)
const prefixIs = (re: RegExp) => (s: EditorState) => re.test(currentPrefix(s))

const HEADINGS = [
  { label: 'Text', hint: '', p: '', re: /^$/ },
  { label: 'Heading 1', hint: '#', p: '# ', re: /^# $/ },
  { label: 'Heading 2', hint: '##', p: '## ', re: /^## $/ },
  { label: 'Heading 3', hint: '###', p: '### ', re: /^### $/ },
  { label: 'Heading 4', hint: '####', p: '#### ', re: /^#### $/ },
]
const LISTS = [
  { label: 'Bullet list', hint: '-', p: '- ', re: /^[-*+] $/ },
  { label: 'Numbered list', hint: '1.', p: '1. ', re: /^\d+[.)] $/ },
  { label: 'Task list', hint: '- [ ]', p: '- [ ] ', re: /^[-*+] \[[ xX]\] $/ },
]

const ITEMS: Item[] = [
  { kind: 'button', label: '↶', title: 'Undo (⌘Z)', run: undo, disabled: s => undoDepth(s) === 0 },
  { kind: 'button', label: '↷', title: 'Redo (⌘⇧Z)', run: redo, disabled: s => redoDepth(s) === 0 },
  { kind: 'sep' },
  {
    kind: 'menu',
    title: 'Text style',
    current: s => (HEADINGS.find(h => h.re.test(currentPrefix(s)))?.label.replace('Heading ', 'H') ?? 'Text'),
    options: HEADINGS.map(h => ({ label: h.label, hint: h.hint, run: (v: EditorView) => setLinePrefix(v, h.p), active: prefixIs(h.re) })),
  },
  {
    kind: 'menu',
    title: 'List',
    current: s => (LISTS.find(l => l.re.test(currentPrefix(s))) ? ['•', '1.', '☐'][LISTS.findIndex(l => l.re.test(currentPrefix(s)))] : '•'),
    options: LISTS.map(l => ({ label: l.label, hint: l.hint, run: (v: EditorView) => setLinePrefix(v, l.p, true), active: prefixIs(l.re) })),
  },
  { kind: 'button', label: '❝', title: 'Quote', run: v => setLinePrefix(v, '> ', true), active: prefixIs(/^> ?$/) },
  { kind: 'button', label: '{ }', title: 'Code block', run: insertCodeBlock, active: s => isActive(s, 'FencedCode') },
  { kind: 'sep' },
  { kind: 'button', label: 'B', title: 'Bold (⌘B)', run: toggleBold, active: s => isActive(s, 'StrongEmphasis'), cls: 'is-bold' },
  { kind: 'button', label: 'I', title: 'Italic (⌘I)', run: toggleItalic, active: s => isActive(s, 'Emphasis'), cls: 'is-italic' },
  { kind: 'button', label: 'S', title: 'Strikethrough (⌘⇧X)', run: toggleStrike, active: s => isActive(s, 'Strikethrough'), cls: 'is-strike' },
  { kind: 'button', label: '</>', title: 'Inline code (⌘E)', run: toggleCode, active: s => isActive(s, 'InlineCode'), cls: 'is-mono' },
  { kind: 'button', label: 'H', title: 'Highlight (⌘⇧H)', run: toggleHighlight, active: s => isActive(s, 'Highlight'), cls: 'is-highlight' },
  { kind: 'button', label: '🔗', title: 'Link (⌘K)', run: insertLink, active: s => isActive(s, 'Link') },
  { kind: 'sep' },
  { kind: 'button', label: '▦', title: 'Table', run: v => insertBlock(v, TABLE_TEMPLATE, 2) },
  { kind: 'button', label: '∑', title: 'Math block', run: v => insertBlock(v, '$$\n\n$$', 3) },
  { kind: 'button', label: '🖼', title: 'Image', run: v => insertBlock(v, '![](https://)', 4) },
  { kind: 'button', label: '—', title: 'Divider', run: v => insertBlock(v, '---\n', 4) },
]

function countWords(s: EditorState) {
  const text = s.doc.toString()
  const words = text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0
  return { words, chars: text.length }
}

export function toolbar(container: HTMLElement) {
  return ViewPlugin.fromClass(
    class {
      refreshers: ((s: EditorState) => void)[] = []
      openMenu: HTMLElement | null = null
      constructor(readonly view: EditorView) {
        container.replaceChildren()
        for (const item of ITEMS) container.append(this.build(item))
        const spacer = document.createElement('div')
        spacer.className = 'tb-spacer'
        const count = document.createElement('div')
        count.className = 'tb-count'
        container.append(spacer, count)
        this.refreshers.push(s => {
          const { words, chars } = countWords(s)
          count.textContent = `${words} words · ${chars} chars`
        })
        document.addEventListener('mousedown', this.closeOnOutside)
        this.refresh(view.state)
      }
      closeOnOutside = (e: MouseEvent) => {
        if (this.openMenu && !this.openMenu.contains(e.target as Node)) this.closeMenu()
      }
      closeMenu() {
        this.openMenu?.classList.remove('is-open')
        this.openMenu = null
      }
      build(item: Item): HTMLElement {
        if (item.kind === 'sep') {
          const s = document.createElement('div')
          s.className = 'tb-sep'
          return s
        }
        if (item.kind === 'button') {
          const b = document.createElement('button')
          b.className = `tb-btn ${item.cls ?? ''}`
          b.textContent = item.label
          b.title = item.title
          b.addEventListener('mousedown', e => {
            e.preventDefault()
            item.run(this.view)
            this.view.focus()
          })
          this.refreshers.push(s => {
            b.classList.toggle('is-active', !!item.active?.(s))
            b.disabled = !!item.disabled?.(s)
          })
          return b
        }
        const wrap = document.createElement('div')
        wrap.className = 'tb-menu'
        const trigger = document.createElement('button')
        trigger.className = 'tb-btn tb-trigger'
        trigger.title = item.title
        const list = document.createElement('div')
        list.className = 'tb-dropdown'
        const rows = item.options.map(o => {
          const row = document.createElement('button')
          row.className = 'tb-option'
          row.innerHTML = `<span></span><kbd></kbd>`
          row.children[0].textContent = o.label
          row.children[1].textContent = o.hint
          row.addEventListener('mousedown', e => {
            e.preventDefault()
            o.run(this.view)
            this.closeMenu()
            this.view.focus()
          })
          list.append(row)
          return { row, o }
        })
        trigger.addEventListener('mousedown', e => {
          e.preventDefault()
          const open = !wrap.classList.contains('is-open')
          this.closeMenu()
          if (open) {
            wrap.classList.add('is-open')
            this.openMenu = wrap
          }
        })
        this.refreshers.push(s => {
          trigger.innerHTML = ''
          trigger.append(item.current(s))
          const caret = document.createElement('span')
          caret.className = 'tb-caret'
          caret.textContent = '▾'
          trigger.append(caret)
          for (const { row, o } of rows) row.classList.toggle('is-active', o.active(s))
        })
        wrap.append(trigger, list)
        return wrap
      }
      refresh(s: EditorState) {
        for (const r of this.refreshers) r(s)
      }
      update(u: ViewUpdate) {
        if (u.docChanged || u.selectionSet || u.transactions.length) this.refresh(u.state)
      }
      destroy() {
        document.removeEventListener('mousedown', this.closeOnOutside)
      }
    },
  )
}
