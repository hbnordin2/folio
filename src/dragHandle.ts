import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { ViewPlugin } from '@codemirror/view'
import type { EditorView, ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'

/**
 * TipTap-style drag handle. A "block" is a top-level Markdown block, or a
 * list item (including its nested children). Dropping moves the block's
 * lines of text; list items are re-indented to the depth they land at.
 */

type Block = { from: number; to: number; item: boolean; node: SyntaxNode }

/** Line-aligned range of a node. */
function lineRange(state: EditorState, node: { from: number; to: number }) {
  return { from: state.doc.lineAt(node.from).from, to: state.doc.lineAt(node.to).to }
}

function blockAt(state: EditorState, pos: number): Block | null {
  const tree = syntaxTree(state)
  let item: SyntaxNode | null = null
  for (let n: SyntaxNode | null = tree.resolveInner(pos, 1); n; n = n.parent) {
    // Innermost list item whose *first line* is the hovered line.
    if (n.name === 'ListItem' && !item && state.doc.lineAt(n.from).number === state.doc.lineAt(pos).number) item = n
    if (n.parent?.name === 'Document') {
      if (item) return { ...lineRange(state, item), item: true, node: item }
      return { ...lineRange(state, n), item: false, node: n }
    }
  }
  return null
}

/** Candidate drop positions (line starts) for a dragged block. */
function dropTargets(state: EditorState, dragged: Block): number[] {
  const out = new Set<number>()
  const top = syntaxTree(state).topNode
  if (dragged.item) {
    syntaxTree(state).iterate({
      enter: n => {
        if (n.name === 'ListItem') out.add(state.doc.lineAt(n.from).from)
        if (n.name === 'BulletList' || n.name === 'OrderedList') {
          const end = state.doc.lineAt(n.to)
          out.add(end.number < state.doc.lines ? state.doc.line(end.number + 1).from : state.doc.length)
        }
      },
    })
  } else {
    for (let c = top.firstChild; c; c = c.nextSibling) out.add(state.doc.lineAt(c.from).from)
    out.add(state.doc.length)
  }
  return [...out].filter(p => p <= dragged.from || p > dragged.to).sort((a, b) => a - b)
}

const indentOf = (s: string) => /^\s*/.exec(s)![0].length

function moveBlock(view: EditorView, b: Block, target: number) {
  const { state } = view
  const doc = state.doc
  let text = state.sliceDoc(b.from, b.to)

  if (b.item) {
    // Re-indent to the target list item's depth.
    const targetLine = doc.lineAt(Math.min(target, doc.length))
    const targetIndent = target < doc.length && /^\s*([-*+]|\d+[.)])\s/.test(targetLine.text) ? indentOf(targetLine.text) : indentOf(doc.lineAt(b.from).text)
    const delta = targetIndent - indentOf(doc.lineAt(b.from).text)
    if (delta) text = text.split('\n').map(l => (delta > 0 ? ' '.repeat(delta) + l : l.slice(Math.min(-delta, indentOf(l))))).join('\n')
    const delFrom = b.from
    const delTo = Math.min(doc.length, b.to + 1)
    const insert = target >= doc.length ? '\n' + text : text + '\n'
    view.dispatch({
      changes: [
        { from: delFrom, to: delTo },
        { from: target, insert },
      ],
      userEvent: 'move.drop',
    })
    return
  }

  // Top-level block: carry the blank line that separates it from the next block.
  let delFrom = b.from
  let delTo = b.to
  const after = doc.lineAt(b.to)
  if (after.number < doc.lines) {
    delTo = doc.line(after.number + 1).from
    while (delTo < doc.length && doc.lineAt(delTo).text.trim() === '' ) {
      const l = doc.lineAt(delTo)
      if (l.number >= doc.lines) break
      delTo = doc.line(l.number + 1).from
    }
  } else {
    // Last block: eat the blank lines before it instead.
    while (delFrom > 0 && doc.lineAt(delFrom - 1).text.trim() === '') delFrom = doc.lineAt(delFrom - 1).from
  }
  const insert = target >= doc.length ? '\n\n' + text : text + '\n\n'
  view.dispatch({
    changes: [
      { from: delFrom, to: delTo },
      { from: target, insert },
    ],
    userEvent: 'move.drop',
  })
}

export const dragHandle = ViewPlugin.fromClass(
  class {
    handle: HTMLElement
    indicator: HTMLElement
    block: Block | null = null
    dragging = false
    target: number | null = null

    constructor(readonly view: EditorView) {
      this.handle = document.createElement('div')
      this.handle.className = 'cm-drag-handle'
      this.handle.textContent = '⠿'
      this.handle.title = 'Drag to move'
      this.handle.addEventListener('mousedown', this.startDrag)
      this.indicator = document.createElement('div')
      this.indicator.className = 'cm-drop-indicator'
      view.dom.append(this.handle, this.indicator)
      view.dom.addEventListener('mousemove', this.onMove)
      view.dom.addEventListener('mouseleave', this.onLeave)
    }

    onMove = (e: MouseEvent) => {
      if (this.dragging) return
      if ((e.target as HTMLElement).closest('.cm-drag-handle')) return
      const content = this.view.contentDOM.getBoundingClientRect()
      // Hit-test slightly inside the text column so the gutter area counts too.
      const x = Math.max(e.clientX, content.left + 40)
      const pos = this.view.posAtCoords({ x, y: e.clientY }, false)
      const b = blockAt(this.view.state, pos)
      if (!b) return this.hide()
      this.block = b
      this.place(b)
    }

    onLeave = (e: MouseEvent) => {
      if (!this.dragging && !(e.relatedTarget as HTMLElement)?.closest?.('.cm-drag-handle')) this.hide()
    }

    place(b: Block) {
      const view = this.view
      const line = view.state.doc.lineAt(b.from)
      const indent = indentOf(line.text)
      if (b.node.name === 'Table' || b.node.name === 'BlockMath') {
        const blk = view.lineBlockAt(line.from)
        const host = view.dom.getBoundingClientRect()
        this.handle.style.top = `${blk.top + view.documentTop - host.top + 8}px`
        this.handle.style.left = `${view.contentDOM.getBoundingClientRect().left - host.left - 4}px`
        this.handle.classList.add('is-visible')
        return
      }
      const host = view.dom.getBoundingClientRect()
      const start = view.coordsAtPos(line.from + indent, 1)
      if (start) {
        // Centre on the first visual line of the block.
        const mid = (start.top + start.bottom) / 2
        this.handle.style.top = `${mid - host.top - 12}px`
        this.handle.style.left = `${start.left - host.left - 28}px`
      } else {
        // Replaced blocks (table, math) have no text coords: use the block box.
        const blk = view.lineBlockAt(line.from)
        this.handle.style.top = `${blk.top + view.documentTop - host.top + 8}px`
        this.handle.style.left = `${view.contentDOM.getBoundingClientRect().left - host.left + 24 - 28}px`
      }
      this.handle.classList.add('is-visible')
    }

    hide() {
      this.handle.classList.remove('is-visible')
      this.block = null
    }

    startDrag = (e: MouseEvent) => {
      if (!this.block) return
      e.preventDefault()
      this.dragging = true
      const dragged = this.block
      const targets = dropTargets(this.view.state, dragged)
      document.body.classList.add('is-dragging-block')
      this.highlight(dragged, true)

      const move = (ev: MouseEvent) => {
        const view = this.view
        const host = view.dom.getBoundingClientRect()
        let best: { pos: number; y: number; d: number } | null = null
        for (const t of targets) {
          const blk = view.lineBlockAt(Math.min(t, view.state.doc.length))
          const y = t >= view.state.doc.length ? blk.bottom + view.documentTop : blk.top + view.documentTop
          const d = Math.abs(ev.clientY - y)
          if (!best || d < best.d) best = { pos: t, y, d }
        }
        if (!best) return
        this.target = best.pos
        const line = view.state.doc.lineAt(Math.min(best.pos, view.state.doc.length))
        const startCoords = view.coordsAtPos(line.from + indentOf(line.text), 1)
        const left = dragged.item && startCoords ? startCoords.left : view.contentDOM.getBoundingClientRect().left + 24
        this.indicator.style.top = `${best.y - host.top - 1}px`
        this.indicator.style.left = `${left - host.left}px`
        this.indicator.style.right = `${24}px`
        this.indicator.classList.add('is-visible')
      }
      const up = () => {
        document.removeEventListener('mousemove', move)
        document.removeEventListener('mouseup', up)
        document.body.classList.remove('is-dragging-block')
        this.indicator.classList.remove('is-visible')
        this.highlight(dragged, false)
        this.dragging = false
        if (this.target != null) moveBlock(this.view, dragged, this.target)
        this.target = null
        this.hide()
      }
      document.addEventListener('mousemove', move)
      document.addEventListener('mouseup', up)
    }

    highlight(b: Block, on: boolean) {
      const view = this.view
      for (let pos = b.from; pos <= b.to; ) {
        const line = view.state.doc.lineAt(pos)
        const dom = view.domAtPos(line.from).node
        const el = (dom.nodeType === 1 ? (dom as HTMLElement) : dom.parentElement)?.closest('.cm-line, .cm-table-widget, .cm-math-block')
        el?.classList.toggle('is-drag-source', on)
        pos = line.to + 1
      }
    }

    update(u: ViewUpdate) {
      if (u.docChanged && !this.dragging) this.hide()
    }

    destroy() {
      this.handle.remove()
      this.indicator.remove()
      this.view.dom.removeEventListener('mousemove', this.onMove)
      this.view.dom.removeEventListener('mouseleave', this.onLeave)
    }
  },
)
