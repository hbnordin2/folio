import { type ChangeSet, type EditorState, StateEffect, Transaction, type TransactionSpec } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import type { Editor } from './editor.ts'
import type { Command, FocusPosition } from './types.ts'

const inlineCommands = new WeakSet<Command>()

/**
 * Mark a command as acting on inline text. While an inline editor is set, such as a table cell's,
 * it runs there; every other command runs on the document.
 */
export const inline = (command: Command): Command => {
  inlineCommands.add(command)
  return command
}

/**
 * Collects the transactions of one chain. Each command sees the state the previous one left, and
 * the whole chain dispatches as one transaction, so one undo step reverts it.
 */
class ChainBuilder {
  readonly #transactions: Transaction[] = []
  state: EditorState
  focus: FocusPosition | undefined = undefined

  constructor(state: EditorState) {
    this.state = state
  }

  apply(spec: TransactionSpec): void {
    const tr = this.state.update(spec)
    this.#transactions.push(tr)
    this.state = tr.state
  }

  requestFocus(position: FocusPosition | undefined): void {
    this.focus = position ?? null
  }

  /** One spec equivalent to every collected transaction in order. */
  combined(): TransactionSpec | null {
    const trs = this.#transactions
    const first = trs[0]
    if (!first) return null
    let changes: ChangeSet = first.changes
    const effects: StateEffect<unknown>[] = []
    let selectionSet = false
    let scroll = false
    let userEvent: string | undefined = undefined
    for (const [i, tr] of trs.entries()) {
      if (i > 0) changes = changes.compose(tr.changes)
      // An effect's positions refer to the document at its own step; map them to the end.
      let later = tr.changes.desc
      const following = trs.slice(i + 1)
      for (const next of following) later = later.composeDesc(next.changes.desc)
      effects.push(...StateEffect.mapEffects(tr.effects, later))
      selectionSet ||= tr.selection !== undefined
      scroll ||= tr.scrollIntoView
      userEvent ??= tr.annotation(Transaction.userEvent)
    }
    return {
      changes,
      effects,
      ...(selectionSet && { selection: this.state.selection }),
      scrollIntoView: scroll,
      ...(userEvent !== undefined && userEvent !== '' && { userEvent }),
    }
  }
}

/** The transactions one `commands` call or chain builds: for the document, and for the inline editor if one is set. */
export class CommandTargets {
  readonly #editor: Editor
  readonly #main: ChainBuilder
  readonly #inline: { readonly view: EditorView; readonly builder: ChainBuilder } | null

  constructor(editor: Editor) {
    this.#editor = editor
    this.#main = new ChainBuilder(editor.state)
    const view = editor.inlineEditor
    this.#inline = view && { view, builder: new ChainBuilder(view.state) }
  }

  builderFor(command: Command): ChainBuilder {
    return this.#inline && inlineCommands.has(command) ? this.#inline.builder : this.#main
  }

  /** Dispatch what was built, the inline editor first since its edit writes to the document. */
  commit(): void {
    const inlineSpec = this.#inline?.builder.combined()
    if (inlineSpec) this.#inline?.view.dispatch(inlineSpec)
    const spec = this.#main.combined()
    if (spec) this.#editor.view.dispatch(spec)
    const focus = this.#main.focus === undefined ? this.#inline?.builder.focus : this.#main.focus
    if (focus !== undefined) this.#editor.focusNow(focus)
  }
}
