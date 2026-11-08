import { isolateHistory } from '@codemirror/commands'
import { ChangeSet, type ChangeSpec, EditorSelection, type EditorState, type TransactionSpec } from '@codemirror/state'
import { type PendingMark, setPending } from './pending.ts'

/** Edits applied one after another, composed into one change set. */
export class Edit {
  state: EditorState
  changes: ChangeSet

  constructor(state: EditorState) {
    this.state = state
    this.changes = ChangeSet.empty(state.doc.length)
  }

  apply(spec: ChangeSpec): void {
    const set = this.state.changes(spec)
    this.state = this.state.update({ changes: set }).state
    this.changes = this.changes.compose(set)
  }

  /** Take on what `inner`, an edit that started from this edit's state, did. */
  absorb(inner: Edit): void {
    this.apply(inner.changes)
  }

  /** One transaction with these changes, the cursor at `cursor` in the result, and pending marks. */
  finish(cursor: number, pending: readonly PendingMark[], endsWord = false): TransactionSpec {
    return {
      // Undo takes typed text back a word at a time.
      ...(endsWord && { annotations: isolateHistory.of('after') }),
      changes: this.changes,
      selection: EditorSelection.cursor(Math.min(cursor, this.state.doc.length)),
      effects: setPending.of(pending),
      userEvent: 'input.type',
      scrollIntoView: true,
    }
  }
}
