import { type Extension as CodeMirrorExtension, StateEffect, StateField, type Transaction } from '@codemirror/state'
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

/** Where the moved text went: the change that inserts, without the blank lines it carries. */
const landingOf = (tr: Transaction): BlockRange | null => {
  const landings: BlockRange[] = []
  tr.changes.iterChangedRanges((_fromA, _toA, from, to) => {
    const text = tr.newDoc.sliceString(from, to)
    if (text !== '') {
      landings.push({
        from: from + text.length - text.trimStart().length,
        to: to - text.length + text.trimEnd().length,
      })
    }
  }, true)
  return landings[0] ?? null
}

/** The block a move just put down, until the person does something else. */
const moved = StateField.define<BlockRange | null>({
  create: () => null,
  update(value, tr) {
    if (tr.isUserEvent('move.line') || tr.isUserEvent('move.drop')) return landingOf(tr)
    return tr.docChanged || tr.selection ? null : value
  },
})

const px = (length: string): number => Number(length.slice(0, -'px'.length))

/** One rectangle over the block's lines. Line decorations cannot reach a table, which has no lines. */
class Tint {
  readonly #view: EditorView
  readonly #field: StateField<BlockRange | null>
  readonly #element: HTMLElement

  constructor(view: EditorView, field: StateField<BlockRange | null>, className: string) {
    this.#view = view
    this.#field = field
    this.#element = document.createElement('div')
    this.#element.className = className
    this.#element.hidden = true
    view.dom.append(this.#element)
  }

  #place(restart: boolean): void {
    const view = this.#view
    view.requestMeasure({
      key: this,
      read: () => {
        const range = view.state.field(this.#field)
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
        // A second move in a row lands on the same element, and its fade starts again.
        if (restart) for (const animation of this.#element.getAnimations()) animation.currentTime = 0
      },
    })
  }

  update(update: ViewUpdate): void {
    const range = update.state.field(this.#field)
    const changed = range !== update.startState.field(this.#field)
    if (changed || (range && update.geometryChanged)) this.#place(changed)
  }

  destroy(): void {
    this.#element.remove()
  }
}

const tintOf = (field: StateField<BlockRange | null>, className: string): CodeMirrorExtension => [
  field,
  ViewPlugin.define(view => new Tint(view, field, className)),
]

export const blockHighlight: CodeMirrorExtension = [
  tintOf(highlighted, 'folio-block-highlight'),
  tintOf(moved, 'folio-block-moved'),
]
