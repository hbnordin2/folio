import type { Extension as CodeMirrorExtension } from '@codemirror/state'
import { StateEffect, StateField } from '@codemirror/state'
import { type EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'

interface BlockRange {
  readonly from: number
  readonly to: number
}

/** Tint a block's lines, or clear the tint with `null`. */
export const setBlockHighlight: ReturnType<typeof StateEffect.define<BlockRange | null>> =
  StateEffect.define<BlockRange | null>()

/** Any edit clears the tint: what it marked may have moved or gone. */
const highlighted = StateField.define<BlockRange | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) if (effect.is(setBlockHighlight)) return effect.value
    return tr.docChanged ? null : value
  },
})

const px = (length: string): number => Number(length.slice(0, -'px'.length))

/** One rectangle over the block's lines. Line decorations cannot reach a table, which has no lines. */
class Tint {
  readonly #view: EditorView
  readonly #element: HTMLElement

  constructor(view: EditorView) {
    this.#view = view
    this.#element = document.createElement('div')
    this.#element.className = 'folio-block-highlight'
    this.#element.hidden = true
    view.dom.append(this.#element)
  }

  #place(): void {
    const view = this.#view
    view.requestMeasure({
      key: this,
      read: () => {
        const range = view.state.field(highlighted)
        if (!range) return null
        const host = view.dom.getBoundingClientRect()
        const content = view.contentDOM.getBoundingClientRect()
        const style = getComputedStyle(view.contentDOM)
        const padding = px(style.paddingLeft)
        const offset = view.documentTop - host.top
        const top = view.lineBlockAt(range.from).top + offset
        return {
          top,
          left: content.left - host.left + padding,
          width: content.width - padding - px(style.paddingRight),
          height: view.lineBlockAt(range.to).bottom + offset - top,
        }
      },
      write: box => {
        this.#element.hidden = box === null
        if (!box) return
        this.#element.style.top = `${String(box.top)}px`
        this.#element.style.left = `${String(box.left)}px`
        this.#element.style.width = `${String(box.width)}px`
        this.#element.style.height = `${String(box.height)}px`
      },
    })
  }

  update(update: ViewUpdate): void {
    const range = update.state.field(highlighted)
    if (range !== update.startState.field(highlighted) || (range && update.geometryChanged)) this.#place()
  }

  destroy(): void {
    this.#element.remove()
  }
}

export const blockHighlight: CodeMirrorExtension = [highlighted, ViewPlugin.define(view => new Tint(view))]
