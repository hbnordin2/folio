import { StateEffect, type StateEffectType, StateField } from '@codemirror/state'
import type { CommandProps } from '../editor/types.ts'

/** A mark toggled with nothing selected, waiting for text: its delimiters and its Lezer node. */
export interface PendingMark {
  readonly open: string
  readonly close: string
  readonly node: string
}

/** Replace the pending marks. */
export const setPending: StateEffectType<readonly PendingMark[]> = StateEffect.define<readonly PendingMark[]>()

/**
 * The marks toggled with nothing selected, as ProseMirror's stored marks. They apply to the next
 * typed text, and a cursor move clears them.
 */
export const pendingMarks: StateField<readonly PendingMark[]> = StateField.define<readonly PendingMark[]>({
  create: () => [],
  update(value, tr) {
    for (const effect of tr.effects) if (effect.is(setPending)) return effect.value
    if (value.length > 0 && (tr.docChanged || tr.selection)) return []
    return value
  },
})

/** Toggle `mark` for the next typed text: add it, or take it away again. */
export const togglePending = ({ state, dispatch }: CommandProps, mark: PendingMark): boolean => {
  const current = state.field(pendingMarks, false) ?? []
  const has = current.some(p => p.node === mark.node)
  dispatch?.({ effects: setPending.of(has ? current.filter(p => p.node !== mark.node) : [...current, mark]) })
  return true
}

/** Set when the character just typed became hidden syntax, such as the closing `**` of `**b**`. */
export const setTypedSyntax: StateEffectType<boolean> = StateEffect.define<boolean>()

/**
 * Whether the last typed character became hidden syntax. The next typed text then goes after that
 * syntax, so typing `**b** c` leaves ` c` outside the bold.
 */
export const typedSyntax: StateField<boolean> = StateField.define<boolean>({
  create: () => false,
  update(value, tr) {
    for (const effect of tr.effects) if (effect.is(setTypedSyntax)) return effect.value
    return value && !tr.docChanged && !tr.selection ? value : false
  },
})
