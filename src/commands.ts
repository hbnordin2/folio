import { EditorSelection } from '@codemirror/state'
import type { EditorState } from '@codemirror/state'
import type { EditorView, KeyBinding } from '@codemirror/view'
import { syntaxTree } from '@codemirror/language'

/**
 * Every command edits the Markdown text. There's no hidden model:
 * "Bold" means wrapping the selection in `**`.
 */

export function toggleInline(open: string, close = open) {
  return (view: EditorView) => {
    const { state } = view
    const tr = state.changeByRange(range => {
      const before = state.sliceDoc(range.from - open.length, range.from)
      const after = state.sliceDoc(range.to, range.to + close.length)
      if (before === open && after === close) {
        return {
          changes: [
            { from: range.from - open.length, to: range.from },
            { from: range.to, to: range.to + close.length },
          ],
          range: EditorSelection.range(range.from - open.length, range.to - open.length),
        }
      }
      const text = state.sliceDoc(range.from, range.to)
      if (text.length > open.length + close.length && text.startsWith(open) && text.endsWith(close)) {
        return {
          changes: { from: range.from, to: range.to, insert: text.slice(open.length, text.length - close.length) },
          range: EditorSelection.range(range.from, range.to - open.length - close.length),
        }
      }
      return {
        changes: [
          { from: range.from, insert: open },
          { from: range.to, insert: close },
        ],
        range: EditorSelection.range(range.from + open.length, range.to + open.length),
      }
    })
    view.dispatch(state.update(tr, { scrollIntoView: true, userEvent: 'input.format' }))
    view.focus()
    return true
  }
}

export const toggleBold = toggleInline('**')
export const toggleItalic = toggleInline('*')
export const toggleStrike = toggleInline('~~')
export const toggleHighlight = toggleInline('==')
export const toggleCode = toggleInline('`')

export function insertLink(view: EditorView) {
  const { state } = view
  const r = state.selection.main
  const text = state.sliceDoc(r.from, r.to) || 'link'
  const insert = `[${text}](https://)`
  const urlPos = r.from + text.length + 3
  view.dispatch({
    changes: { from: r.from, to: r.to, insert },
    selection: EditorSelection.range(urlPos, urlPos + 8),
    userEvent: 'input.format',
  })
  view.focus()
  return true
}

/** Is the selection inside a node of this type? Used for toolbar active state. */
export function isActive(state: EditorState, nodeName: string) {
  const r = state.selection.main
  for (let n: any = syntaxTree(state).resolveInner(r.from, 1); n; n = n.parent) {
    if (n.name === nodeName) return true
  }
  return false
}

const BLOCK_PREFIX = /^(\s*)(#{1,6} |> ?|[-*+] \[[ xX]\] |[-*+] |\d+[.)] )?/

/** The block marker on a line, e.g. `## `, `- [ ] `, `> `, or ''. */
export function linePrefix(text: string) {
  return BLOCK_PREFIX.exec(text)![2] ?? ''
}

/**
 * Set the block marker (heading/quote/list) on every selected line.
 * With `toggle`, lines that already carry this marker go back to plain text.
 */
export function setLinePrefix(view: EditorView, prefix: string, toggle = false) {
  const { state } = view
  const sel = state.selection.main
  const first = state.doc.lineAt(sel.from).number
  const last = state.doc.lineAt(sel.to).number
  const kind = (p: string) => p.replace(/\d+/, '1').replace(/\[[xX]\]/, '[ ]').trimEnd()
  const allHave =
    toggle &&
    Array.from({ length: last - first + 1 }, (_, i) => state.doc.line(first + i)).every(
      l => kind(linePrefix(l.text)) === kind(prefix),
    )
  const changes = []
  let n = 1
  for (let i = first; i <= last; i++) {
    const l = state.doc.line(i)
    if (toggle && l.text.trim() === '' && first !== last) continue
    const m = BLOCK_PREFIX.exec(l.text)!
    const from = l.from + m[1].length
    const to = from + (m[2]?.length ?? 0)
    let insert = allHave ? '' : prefix
    if (/^\d+\. $/.test(insert)) insert = `${n++}. `
    changes.push({ from, to, insert })
  }
  const tr = state.update({ changes, userEvent: 'input.format' })
  view.dispatch(tr, { selection: { anchor: tr.changes.mapPos(sel.head, 1) } })
  view.focus()
  return true
}

/** Wrap the selected lines in a fenced code block (or insert an empty one). */
export function insertCodeBlock(view: EditorView) {
  const { state } = view
  const sel = state.selection.main
  const a = state.doc.lineAt(sel.from)
  const b = state.doc.lineAt(sel.to)
  const body = sel.empty && a.text.trim() === '' ? '' : state.sliceDoc(a.from, b.to)
  const insert = '```\n' + body + '\n```'
  view.dispatch({
    changes: { from: a.from, to: b.to, insert },
    selection: { anchor: a.from + 4 + body.length },
    userEvent: 'input.format',
  })
  view.focus()
  return true
}

/** Insert a standalone block (divider, table, math…) on its own line(s). */
export function insertBlock(view: EditorView, text: string, cursorOffset: number) {
  const { state } = view
  const l = state.doc.lineAt(state.selection.main.head)
  const blank = l.text.trim() === ''
  const from = blank ? l.from : l.to
  const lead = blank ? '' : '\n\n'
  const needsTrail = state.sliceDoc(l.to, l.to + 1) !== '\n' || blank === false
  const insert = lead + text + (needsTrail && !text.endsWith('\n') ? '\n' : '')
  view.dispatch({
    changes: { from, to: l.to, insert },
    selection: { anchor: from + lead.length + cursorOffset },
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  view.focus()
  return true
}

export const TABLE_TEMPLATE = '| Column | Column |\n| --- | --- |\n|  |  |\n'

export const formattingKeymap: KeyBinding[] = [
  { key: 'Mod-b', run: toggleBold },
  { key: 'Mod-i', run: toggleItalic },
  { key: 'Mod-e', run: toggleCode },
  { key: 'Mod-Shift-x', run: toggleStrike },
  { key: 'Mod-Shift-h', run: toggleHighlight },
  { key: 'Mod-k', run: insertLink },
]
