import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'
import { blockAt, type DraggableBlock, dropTargets, indentOf, moveBlockSpec } from '../helpers/blocks.ts'

export interface DragHandleOptions {
  /** The handle element. The default is a `⠿` with class `folio-drag-handle`. */
  readonly render: () => HTMLElement
  /** Called after a block moves. */
  readonly onMove: ((props: { from: number; to: number; target: number }) => void) | null
}

// Hit-test this far inside the text column, so the margin beside a block counts as the block.
const HIT_TEST_INSET = 40
// The handle sits this far below the top of a replaced block's box, beside its first row.
const REPLACED_BLOCK_HANDLE_TOP = 16

// A press that travels less than this is a click, however long it is held.
const CLICK_TRAVEL = 4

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
  readonly #editor: Editor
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
    let travelled = false
    view.dom.classList.add('folio-dragging')

    const move = (ev: MouseEvent): void => {
      travelled ||= Math.hypot(ev.clientX - event.clientX, ev.clientY - event.clientY) >= CLICK_TRAVEL
      if (!travelled) return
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
      if (!travelled) this.reportClick(dragged)
      this.hide()
      if (target === null) return
      view.dispatch({ ...moveBlockSpec(view.state, dragged, target), userEvent: 'move.drop' })
      this.#onBlockMove?.({ from: dragged.from, to: dragged.to, target })
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
  }

  constructor(view: EditorView, editor: Editor, { render, onMove: onBlockMove }: DragHandleOptions) {
    this.view = view
    this.#editor = editor
    this.#onBlockMove = onBlockMove
    this.handle = render()
    this.handle.classList.add('folio-drag-handle')
    this.handle.setAttribute('role', 'button')
    this.handle.setAttribute('aria-label', 'Block options, or drag to move')
    this.handle.addEventListener('mousedown', this.startDrag)
    this.indicator = document.createElement('div')
    this.indicator.className = 'folio-drop-indicator'
    view.dom.append(this.handle, this.indicator)
    view.dom.addEventListener('mousemove', this.onMove)
    view.dom.addEventListener('mouseleave', this.onLeave)
  }

  /** A press that did not travel opens the block's menu, when something draws one. */
  reportClick(block: DraggableBlock): void {
    if (!this.#editor.listens('blockMenu')) return
    const { left, bottom } = this.handle.getBoundingClientRect()
    this.#editor.emit('blockMenu', { editor: this.#editor, pos: block.from, x: left, y: bottom })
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
    const { editor, options } = this
    return [ViewPlugin.define(view => new DragHandleView(view, editor, options))]
  },
})
