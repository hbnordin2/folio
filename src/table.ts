import { redo, undo } from '@codemirror/commands'
import { WidgetType } from '@codemirror/view'
import type { EditorView } from '@codemirror/view'
import { renderInline } from './inline'

/**
 * GFM table ↔ editable grid. The pipe text stays the document: every
 * keystroke in a cell re-serialises the table and replaces its source range.
 * The focused cell shows raw Markdown; other cells render it.
 */

export type Align = 'left' | 'center' | 'right' | null
export interface TableModel {
  header: string[]
  align: Align[]
  rows: string[][]
}

// ---------- parse / serialise ----------

export function splitRow(line: string): string[] {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
  const cells: string[] = []
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      cur += '|'
      i++
    } else if (s[i] === '|') {
      cells.push(cur.trim())
      cur = ''
    } else cur += s[i]
  }
  cells.push(cur.trim())
  return cells
}

export function parseTable(text: string): TableModel {
  const lines = text.split('\n').filter(l => l.trim() !== '')
  const header = splitRow(lines[0] ?? '')
  const align = splitRow(lines[1] ?? '').map((d): Align => {
    const l = d.startsWith(':')
    const r = d.endsWith(':')
    return l && r ? 'center' : r ? 'right' : l ? 'left' : null
  })
  const width = header.length
  const fit = (row: string[]) => Array.from({ length: width }, (_, i) => row[i] ?? '')
  return {
    header,
    align: Array.from({ length: width }, (_, i) => align[i] ?? null),
    rows: lines.slice(2).map(l => fit(splitRow(l))),
  }
}

const escapeCell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ')

export function serializeTable(m: TableModel): string {
  const cols = m.header.length
  const all = [m.header, ...m.rows].map(r => r.map(escapeCell))
  const widths = Array.from({ length: cols }, (_, c) => Math.max(3, ...all.map(r => r[c].length)))
  const pad = (s: string, c: number) => {
    const w = widths[c]
    if (m.align[c] === 'right') return s.padStart(w)
    if (m.align[c] === 'center') {
      const left = Math.floor((w - s.length) / 2)
      return ' '.repeat(left) + s + ' '.repeat(w - s.length - left)
    }
    return s.padEnd(w)
  }
  const row = (r: string[]) => `| ${r.map(pad).join(' | ')} |`
  const delim = widths.map((w, c) => {
    const a = m.align[c]
    const dashes = '-'.repeat(w - (a === 'center' ? 2 : a ? 1 : 0))
    return a === 'center' ? `:${dashes}:` : a === 'left' ? `:${dashes}` : a === 'right' ? `${dashes}:` : dashes
  })
  return [row(all[0]), `| ${delim.join(' | ')} |`, ...all.slice(1).map(row)].join('\n')
}

// ---------- widget ----------

type Pos = { r: number; c: number } // r = -1 is the header row
let pendingFocus: Pos | null = null

const ALIGN_CYCLE: Align[] = [null, 'center', 'right']
const ALIGN_ICON: Record<string, string> = { null: '⇤', center: '↔', right: '⇥', left: '⇤' }

function getWidget(dom: HTMLElement): TableWidget {
  return (dom as any).__widget
}

export class TableWidget extends WidgetType {
  readonly model: TableModel
  constructor(readonly source: string) {
    super()
    this.model = parseTable(source)
  }
  eq(other: TableWidget) {
    return other.source === this.source
  }
  get estimatedHeight() {
    return (this.model.rows.length + 1) * 37 + 30
  }

  toDOM(view: EditorView) {
    const dom = document.createElement('div')
    dom.className = 'cm-table-widget'
    ;(dom as any).__widget = this
    const table = document.createElement('table')
    const thead = table.createTHead()
    const tbody = table.createTBody()
    const m = this.model

    const headRow = thead.insertRow()
    m.header.forEach((_, c) => headRow.append(this.cell('th', -1, c, view, dom)))
    m.rows.forEach((row, r) => {
      const tr = tbody.insertRow()
      row.forEach((_, c) => tr.append(this.cell('td', r, c, view, dom)))
      const del = document.createElement('td')
      del.className = 'cm-table-rowctl'
      del.innerHTML = '<button title="Delete row">×</button>'
      del.firstElementChild!.addEventListener('mousedown', e => {
        e.preventDefault()
        this.mutate(view, dom, md => md.rows.splice(r, 1))
      })
      tr.append(del)
    })

    // Column controls: alignment + delete
    const ctl = document.createElement('tr')
    ctl.className = 'cm-table-colctl'
    m.header.forEach((_, c) => {
      const td = document.createElement('td')
      const align = document.createElement('button')
      align.textContent = ALIGN_ICON[String(m.align[c])]
      align.title = 'Cycle alignment'
      align.addEventListener('mousedown', e => {
        e.preventDefault()
        this.mutate(view, dom, md => {
          const i = ALIGN_CYCLE.indexOf(md.align[c] === 'left' ? null : md.align[c])
          md.align[c] = ALIGN_CYCLE[(i + 1) % ALIGN_CYCLE.length]
        })
      })
      const del = document.createElement('button')
      del.textContent = '×'
      del.title = 'Delete column'
      del.addEventListener('mousedown', e => {
        e.preventDefault()
        if (m.header.length <= 1) return
        this.mutate(view, dom, md => {
          md.header.splice(c, 1)
          md.align.splice(c, 1)
          md.rows.forEach(r => r.splice(c, 1))
        })
      })
      td.append(align, del)
      ctl.append(td)
    })
    thead.prepend(ctl)

    const addRow = document.createElement('button')
    addRow.className = 'cm-table-add cm-table-add-row'
    addRow.textContent = '+'
    addRow.title = 'Add row'
    addRow.addEventListener('mousedown', e => {
      e.preventDefault()
      pendingFocus = { r: m.rows.length, c: 0 }
      this.mutate(view, dom, md => md.rows.push(md.header.map(() => '')))
    })
    const addCol = document.createElement('button')
    addCol.className = 'cm-table-add cm-table-add-col'
    addCol.textContent = '+'
    addCol.title = 'Add column'
    addCol.addEventListener('mousedown', e => {
      e.preventDefault()
      pendingFocus = { r: -1, c: m.header.length }
      this.mutate(view, dom, md => {
        md.header.push('')
        md.align.push(null)
        md.rows.forEach(r => r.push(''))
      })
    })

    const inner = document.createElement('div')
    inner.className = 'cm-table-scroll'
    inner.append(table, addCol)
    dom.append(inner, addRow)

    if (pendingFocus) {
      const target = pendingFocus
      pendingFocus = null
      // After CodeMirror has attached the new DOM (rAF would stall in background tabs).
      setTimeout(() => focusCell(dom, target))
    }
    return dom
  }

  cell(tag: 'th' | 'td', r: number, c: number, view: EditorView, dom: HTMLElement) {
    const el = document.createElement(tag)
    el.className = 'cm-table-cell'
    el.contentEditable = 'plaintext-only'
    el.spellcheck = true
    el.dataset.r = String(r)
    el.dataset.c = String(c)
    const raw = () => cellText(getWidget(dom).model, r, c)
    applyAlign(el, this.model.align[c])
    el.innerHTML = renderInline(raw()) || '<br>'

    el.addEventListener('focus', () => {
      el.textContent = raw()
      placeCaretAtEnd(el)
    })
    el.addEventListener('blur', () => {
      el.innerHTML = renderInline(raw()) || '<br>'
    })
    el.addEventListener('input', () => {
      const text = (el.textContent ?? '').replace(/\n/g, ' ')
      this.mutate(view, dom, md => setCellText(md, r, c, text), true)
    })
    el.addEventListener('keydown', e => this.keydown(e, view, dom, r, c))
    return el
  }

  keydown(e: KeyboardEvent, view: EditorView, dom: HTMLElement, r: number, c: number) {
    const m = getWidget(dom).model
    const cols = m.header.length
    const mod = e.metaKey || e.ctrlKey
    if (mod && e.key.toLowerCase() === 'z') {
      e.preventDefault()
      ;(e.shiftKey ? redo : undo)(view)
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      const flat = (r + 1) * cols + c + (e.shiftKey ? -1 : 1)
      if (flat < 0) return
      const nr = Math.floor(flat / cols) - 1
      const nc = flat % cols
      if (nr >= m.rows.length) {
        pendingFocus = { r: nr, c: 0 }
        this.mutate(view, dom, md => md.rows.push(md.header.map(() => '')))
      } else focusCell(dom, { r: nr, c: nc })
      return
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (r + 1 >= m.rows.length) {
        pendingFocus = { r: r + 1, c }
        this.mutate(view, dom, md => md.rows.push(md.header.map(() => '')))
      } else focusCell(dom, { r: r + 1, c })
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (r + 1 < m.rows.length) focusCell(dom, { r: r + 1, c })
      else exit(view, dom, 1)
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (r > -1) focusCell(dom, { r: r - 1, c })
      else exit(view, dom, -1)
      return
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      exit(view, dom, 1)
    }
  }

  /** Apply a model change by rewriting the table's Markdown range. */
  mutate(view: EditorView, dom: HTMLElement, fn: (m: TableModel) => void, typing = false) {
    const current = getWidget(dom)
    const from = view.posAtDOM(dom)
    const to = from + current.source.length
    if (view.state.sliceDoc(from, to) !== current.source) return // out of sync: bail rather than corrupt
    const next: TableModel = structuredClone(current.model)
    fn(next)
    if (!next.rows.length) next.rows.push(next.header.map(() => ''))
    view.dispatch({
      changes: { from, to, insert: serializeTable(next) },
      userEvent: typing ? 'input.type' : 'input.table',
    })
  }

  updateDOM(dom: HTMLElement, _view: EditorView, _from: this): boolean {
    const prev = getWidget(dom)
    const m = this.model
    const sameShape =
      prev.model.header.length === m.header.length &&
      prev.model.rows.length === m.rows.length &&
      prev.model.align.join() === m.align.join()
    if (!sameShape || pendingFocus) return false
    ;(dom as any).__widget = this
    dom.querySelectorAll<HTMLElement>('.cm-table-cell').forEach(el => {
      const raw = cellText(m, +el.dataset.r!, +el.dataset.c!)
      if (el === document.activeElement) {
        if (el.textContent !== raw) el.textContent = raw // undo/redo while editing
      } else {
        el.innerHTML = renderInline(raw) || '<br>'
      }
    })
    return true
  }

  ignoreEvent() {
    return true
  }
}

function cellText(m: TableModel, r: number, c: number) {
  return (r < 0 ? m.header[c] : m.rows[r]?.[c]) ?? ''
}
function setCellText(m: TableModel, r: number, c: number, text: string) {
  if (r < 0) m.header[c] = text
  else m.rows[r][c] = text
}
function applyAlign(el: HTMLElement, a: Align) {
  el.style.textAlign = a ?? 'left'
}
function focusCell(dom: HTMLElement, { r, c }: Pos) {
  dom.querySelector<HTMLElement>(`.cm-table-cell[data-r="${r}"][data-c="${c}"]`)?.focus()
}
function placeCaretAtEnd(el: HTMLElement) {
  const sel = window.getSelection()
  if (!sel) return
  const range = document.createRange()
  range.selectNodeContents(el)
  range.collapse(false)
  sel.removeAllRanges()
  sel.addRange(range)
}
function exit(view: EditorView, dom: HTMLElement, dir: 1 | -1) {
  const from = view.posAtDOM(dom)
  const to = from + getWidget(dom).source.length
  const doc = view.state.doc
  const target = dir > 0 ? Math.min(doc.length, to + 1) : Math.max(0, from - 1)
  view.focus()
  view.dispatch({ selection: { anchor: target }, scrollIntoView: true })
}
