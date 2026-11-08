import { type EditorState, StateEffect, type StateEffectType, StateField } from '@codemirror/state'

/** A stretch of the document. */
interface Span {
  readonly from: number
  readonly to: number
}

/**
 * Whether syntax between `from` and `to` may show under the cursor. Live mode always allows it;
 * document mode allows it only inside the block `revealBlock` opened.
 */
export type Reveal = (state: EditorState, from: number, to: number) => boolean

export const alwaysReveal: Reveal = () => true

/** Open (a range) or close (`null`) the block whose Markdown document mode shows. */
export const setRevealedBlock: StateEffectType<Span | null> = StateEffect.define<Span | null>({
  map: (value, change) => value && { from: change.mapPos(value.from, -1), to: change.mapPos(value.to, 1) },
})

/** The block whose Markdown document mode shows, until the cursor leaves it. */
export const revealedBlock: StateField<Span | null> = StateField.define<Span | null>({
  create: () => null,
  update(value, tr) {
    for (const effect of tr.effects) if (effect.is(setRevealedBlock)) return effect.value
    if (!value) return null
    const next = tr.docChanged ? { from: tr.changes.mapPos(value.from, -1), to: tr.changes.mapPos(value.to, 1) } : value
    const head = tr.state.selection.main.head
    return head < next.from || head > next.to ? null : next
  },
})

/** Document mode's gate: only the revealed block shows its syntax. */
export const revealInOpenBlock: Reveal = (state, from, to) => {
  const open = state.field(revealedBlock, false)
  return open !== null && open !== undefined && from <= open.to && to >= open.from
}
