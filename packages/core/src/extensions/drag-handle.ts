import { syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import { Extension } from '../extension/extension.ts'

/**
 * A block is a top-level Markdown block, or a list item with its nested children. Dropping one
 * moves its lines of text; a list item is re-indented to the depth it lands at.
 */
export interface DraggableBlock {
  readonly from: number
  readonly to: number
  readonly listItem: boolean
  readonly node: SyntaxNode
}

export interface DragHandleOptions {
  /** The handle element. The default is a `⠿` with class `folio-drag-handle`. */
  readonly render: () => HTMLElement
  /** Called after a block moves. */
  readonly onMove: ((props: { from: number; to: number; target: number }) => void) | null
}

const indentOf = (text: string): number => /^\s*/.exec(text)?.[0].length ?? 0

// Hit-test this far inside the text column, so the margin beside a block counts as the block.
const HIT_TEST_INSET = 40
// The handle sits this far below the top of a replaced block's box, beside its first row.
const REPLACED_BLOCK_HANDLE_TOP = 16

const lineRange = (state: EditorState, node: { from: number; to: number }): { from: number; to: number } => ({
  from: state.doc.lineAt(node.from).from,
  to: state.doc.lineAt(node.to).to,
})

/** The draggable block whose first line holds `pos`. */
export const blockAt = (state: EditorState, pos: number): DraggableBlock | null => {
  const lineAt = state.doc.lineAt(pos)
  const line = lineAt.number
  // Resolve at the first character of text: indentation belongs to the enclosing item.
  const start = lineAt.from + indentOf(lineAt.text)
  let item: SyntaxNode | null = null
  for (let n: SyntaxNode | null = syntaxTree(state).resolveInner(start, 1); n; n = n.parent) {
    if (!item && n.name === 'ListItem' && state.doc.lineAt(n.from).number === line) item = n
    if (n.parent?.name === 'Document') {
      if (item) return { ...lineRange(state, item), listItem: true, node: item }
      return { ...lineRange(state, n), listItem: false, node: n }
    }
  }
  return null
}

/** Line starts where `block` may land. */
export const dropTargets = (state: EditorState, block: DraggableBlock): number[] => {
  const out = new Set<number>()
  const tree = syntaxTree(state)
  if (block.listItem) {
    tree.iterate({
      enter: n => {
        if (n.name === 'ListItem') out.add(state.doc.lineAt(n.from).from)
        else if (n.name === 'BulletList' || n.name === 'OrderedList') {
          const end = state.doc.lineAt(n.to)
          out.add(end.number < state.doc.lines ? state.doc.line(end.number + 1).from : state.doc.length)
        }
      },
    })
  } else {
    for (let c = tree.topNode.firstChild; c; c = c.nextSibling) out.add(state.doc.lineAt(c.from).from)
    out.add(state.doc.length)
  }
  return [...out].filter(p => p <= block.from || p > block.to).toSorted((a, b) => a - b)
}

interface MoveSpec {
  changes: { from: number; to?: number; insert?: string }[]
}

const moveListItemSpec = (state: EditorState, block: DraggableBlock, target: number): MoveSpec => {
  const doc = state.doc
  let text = state.sliceDoc(block.from, block.to)
  const sourceIndent = indentOf(doc.lineAt(block.from).text)
  const targetLine = doc.lineAt(Math.min(target, doc.length))
  const targetIndent =
    target < doc.length && /^\s*(?:[-*+]|\d+[.)])\s/.test(targetLine.text) ? indentOf(targetLine.text) : sourceIndent
  const delta = targetIndent - sourceIndent
  if (delta !== 0) {
    text = text
      .split('\n')
      .map(l => (delta > 0 ? ' '.repeat(delta) + l : l.slice(Math.min(-delta, indentOf(l)))))
      .join('\n')
  }
  return {
    changes: [
      { from: block.from, to: Math.min(doc.length, block.to + 1) },
      { from: target, insert: target >= doc.length ? `\n${text}` : `${text}\n` },
    ],
  }
}

/** The edit that moves `block` to the line starting at `target`. */
export const moveBlockSpec = (state: EditorState, block: DraggableBlock, target: number): MoveSpec => {
  if (block.listItem) return moveListItemSpec(state, block, target)
  const doc = state.doc
  const text = state.sliceDoc(block.from, block.to)
  // A top-level block carries the blank lines that follow it; the last block, those before it.
  let from = block.from
  let to = block.to
  const end = doc.lineAt(block.to)
  if (end.number < doc.lines) {
    let next = end.number + 1
    while (next < doc.lines && doc.line(next).text.trim() === '') next++
    to = doc.line(next).from
  } else {
    // The last block: remove it with the blank lines before it, back to the end of the text above.
    let previous = doc.lineAt(block.from).number - 1
    while (previous >= 1 && doc.line(previous).text.trim() === '') previous--
    from = previous >= 1 ? doc.line(previous).to : 0
  }
  return {
    changes: [
      { from, to },
      { from: target, insert: target >= doc.length ? `\n\n${text}` : `${text}\n\n` },
    ],
  }
}

const defaultHandle = (): HTMLElement => {
  const el = document.createElement('div')
  el.textContent = '⠿'
  return el
}

/** Computed padding is always a resolved `px` length. */
const pixels = (length: string): number => {
  const value = Number(length.slice(0, -'px'.length))
  return Number.isNaN(value) ? 0 : value
}

class DragHandleView {
  readonly #onBlockMove: DragHandleOptions['onMove']
  readonly view: EditorView
  readonly handle: HTMLElement
  readonly indicator: HTMLElement
  block: DraggableBlock | null = null
  dragging = false

  onMove = (event: MouseEvent): void => {
    if (this.dragging || !this.view.state.facet(EditorView.editable)) return
    if (event.target instanceof Element && event.target.closest('.folio-drag-handle')) return
    const content = this.view.contentDOM.getBoundingClientRect()
    const x = Math.max(event.clientX, content.left + HIT_TEST_INSET)
    const block = blockAt(this.view.state, this.view.posAtCoords({ x, y: event.clientY }, false))
    if (!block) {
      this.hide()
      return
    }
    this.block = block
    this.place(block)
  }

  onLeave = (event: MouseEvent): void => {
    const to = event.relatedTarget
    if (!this.dragging && (!(to instanceof Element) || to.closest('.folio-drag-handle') === null)) this.hide()
  }

  startDrag = (event: MouseEvent): void => {
    const dragged = this.block
    if (!dragged) return
    event.preventDefault()
    this.dragging = true
    const view = this.view
    const targets = dropTargets(view.state, dragged)
    let target: number | null = null
    view.dom.classList.add('folio-dragging')

    const move = (ev: MouseEvent): void => {
      const host = view.dom.getBoundingClientRect()
      let best: { pos: number; y: number; distance: number } | null = null
      for (const pos of targets) {
        const box = view.lineBlockAt(Math.min(pos, view.state.doc.length))
        const y = (pos >= view.state.doc.length ? box.bottom : box.top) + view.documentTop
        const distance = Math.abs(ev.clientY - y)
        if (!best || distance < best.distance) best = { pos, y, distance }
      }
      if (!best) return
      target = best.pos
      const line = view.state.doc.lineAt(Math.min(best.pos, view.state.doc.length))
      const start = dragged.listItem ? view.coordsAtPos(line.from + indentOf(line.text), 1) : null
      const left = start?.left ?? view.contentDOM.getBoundingClientRect().left
      this.indicator.style.top = `${String(best.y - host.top)}px`
      this.indicator.style.left = `${String(left - host.left)}px`
      this.indicator.classList.add('is-visible')
    }
    const up = (): void => {
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
      view.dom.classList.remove('folio-dragging')
      this.indicator.classList.remove('is-visible')
      this.dragging = false
      this.hide()
      if (target === null) return
      view.dispatch({ ...moveBlockSpec(view.state, dragged, target), userEvent: 'move.drop' })
      this.#onBlockMove?.({ from: dragged.from, to: dragged.to, target })
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
  }

  constructor(view: EditorView, render: () => HTMLElement, onBlockMove: DragHandleOptions['onMove']) {
    this.view = view
    this.#onBlockMove = onBlockMove
    this.handle = render()
    this.handle.classList.add('folio-drag-handle')
    this.handle.setAttribute('role', 'button')
    this.handle.setAttribute('aria-label', 'Drag to move block')
    this.handle.addEventListener('mousedown', this.startDrag)
    this.indicator = document.createElement('div')
    this.indicator.className = 'folio-drop-indicator'
    view.dom.append(this.handle, this.indicator)
    view.dom.addEventListener('mousemove', this.onMove)
    view.dom.addEventListener('mouseleave', this.onLeave)
  }

  place(block: DraggableBlock): void {
    const view = this.view
    const host = view.dom.getBoundingClientRect()
    const line = view.state.doc.lineAt(block.from)
    const start = view.coordsAtPos(line.from + indentOf(line.text), 1)
    if (start) {
      this.handle.style.top = `${String((start.top + start.bottom) / 2 - host.top)}px`
      this.handle.style.left = `${String(start.left - host.left)}px`
    } else {
      // A replaced block (table, math) has no text coordinates: use its box.
      const box = view.lineBlockAt(line.from)
      const contentLeft = view.contentDOM.getBoundingClientRect().left
      const padding = pixels(getComputedStyle(view.contentDOM).paddingLeft)
      this.handle.style.top = `${String(box.top + view.documentTop - host.top + REPLACED_BLOCK_HANDLE_TOP)}px`
      this.handle.style.left = `${String(contentLeft + padding - host.left)}px`
    }
    this.handle.classList.add('is-visible')
  }

  hide(): void {
    this.handle.classList.remove('is-visible')
    this.block = null
  }

  update(u: ViewUpdate): void {
    if (u.docChanged && !this.dragging) this.hide()
  }

  destroy(): void {
    this.handle.remove()
    this.indicator.remove()
    this.view.dom.removeEventListener('mousemove', this.onMove)
    this.view.dom.removeEventListener('mouseleave', this.onLeave)
  }
}

/** TipTap-style drag handle beside the hovered block. */
export const DragHandle: Extension<DragHandleOptions> = Extension.create<DragHandleOptions>({
  name: 'dragHandle',
  addOptions: () => ({ render: defaultHandle, onMove: null }),
  addCodeMirrorExtensions() {
    const { render, onMove } = this.options
    return [ViewPlugin.define(view => new DragHandleView(view, render, onMove))]
  },
})
