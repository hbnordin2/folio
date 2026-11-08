import { syntaxTree } from '@codemirror/language'
import {
  type ChangeSet,
  EditorSelection,
  type EditorState,
  StateEffect,
  Transaction,
  type TransactionSpec,
} from '@codemirror/state'
import { nodeAtSelection, updateFieldsSpec } from '../extension/fields.ts'
import { revealedBlock, setRevealedBlock } from '../preview/reveal.ts'
import type { Editor } from './editor.ts'
import type {
  CanCommands,
  ChainedCommands,
  Command,
  CommandProps,
  FocusPosition,
  RawCommands,
  SingleCommands,
  TextRange,
} from './types.ts'

type CommandFactory = (...args: unknown[]) => Command

const isCommandFactory = (value: unknown): value is CommandFactory => typeof value === 'function'

// The command sets below are built from the `RawCommands` keys, one function per name, so a set
// whose every name is a function is the typed set.
const isSingleCommands = (value: Readonly<Record<string, unknown>>): value is SingleCommands =>
  Object.values(value).every(command => typeof command === 'function')

const isChainedCommands = (value: Readonly<Record<string, unknown>>): value is ChainedCommands =>
  typeof value['run'] === 'function' && isSingleCommands(value)

const isCanCommands = (value: Readonly<Record<string, unknown>>): value is CanCommands =>
  typeof value['chain'] === 'function' && isSingleCommands(value)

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

export class CommandManager {
  readonly #editor: Editor
  readonly #raw: () => Partial<RawCommands>

  constructor(editor: Editor, raw: () => Partial<RawCommands>) {
    this.#editor = editor
    this.#raw = raw
  }

  #factories(): [string, CommandFactory][] {
    const out: [string, CommandFactory][] = []
    for (const [name, factory] of Object.entries<unknown>(this.#raw())) {
      if (isCommandFactory(factory)) out.push([name, factory])
    }
    return out
  }

  #props(builder: ChainBuilder, dry: boolean): CommandProps {
    const editor = this.#editor
    const commands = this.#bound(builder, dry)
    return {
      editor,
      get state() {
        return builder.state
      },
      dispatch: dry
        ? undefined
        : spec => {
            builder.apply(spec)
          },
      commands,
      requestFocus: position => {
        builder.requestFocus(position)
      },
    }
  }

  /** Commands that run against `builder` and return whether they applied. */
  #bound(builder: ChainBuilder, dry: boolean): SingleCommands {
    const out: Record<string, (...args: unknown[]) => boolean> = {}
    for (const [name, factory] of this.#factories()) {
      out[name] = (...args) => factory(...args)(this.#props(builder, dry))
    }
    if (!isSingleCommands(out)) throw new TypeError('Folio: a command is not a function.')
    return out
  }

  #commit(builder: ChainBuilder): void {
    const view = this.#editor.view
    const spec = builder.combined()
    if (spec) view.dispatch(spec)
    if (builder.focus !== undefined) this.#editor.focusNow(builder.focus)
  }

  /** `editor.commands`: each call applies at once. */
  get commands(): SingleCommands {
    const out: Record<string, (...args: unknown[]) => boolean> = {}
    for (const [name, factory] of this.#factories()) {
      out[name] = (...args) => {
        const builder = new ChainBuilder(this.#editor.state)
        const ok = factory(...args)(this.#props(builder, false))
        this.#commit(builder)
        return ok
      }
    }
    if (!isSingleCommands(out)) throw new TypeError('Folio: a command is not a function.')
    return out
  }

  /** `editor.chain()`: queue commands, then `run()` applies them as one transaction. */
  chain(dry = false): ChainedCommands {
    const builder = new ChainBuilder(this.#editor.state)
    const results: boolean[] = []
    const chain: Record<string, unknown> = {
      run: () => {
        if (!dry) this.#commit(builder)
        return results.every(Boolean)
      },
    }
    for (const [name, factory] of this.#factories()) {
      chain[name] = (...args: unknown[]) => {
        results.push(factory(...args)(this.#props(builder, dry)))
        return chain
      }
    }
    if (!isChainedCommands(chain)) throw new TypeError('Folio: a command is not a function.')
    return chain
  }

  /** `editor.can()`: commands report whether they would apply, and change nothing. */
  can(): CanCommands {
    const builder = new ChainBuilder(this.#editor.state)
    const can: Record<string, unknown> = { ...this.#bound(builder, true), chain: () => this.chain(true) }
    if (!isCanCommands(can)) throw new TypeError('Folio: a command is not a function.')
    return can
  }
}

/** A position or range, kept inside the document. */
const clampRange = (state: EditorState, position: number | TextRange): TextRange => {
  const clamp = (n: number): number => Math.max(0, Math.min(n, state.doc.length))
  if (typeof position === 'number') return { from: clamp(position), to: clamp(position) }
  const [from, to] = [clamp(position.from), clamp(position.to)]
  return from <= to ? { from, to } : { from: to, to: from }
}

/** The commands every editor has, whatever its extensions. */
export const coreCommands: Partial<RawCommands> = {
  focus: position => props => {
    props.requestFocus(position)
    return true
  },
  setMarkdown:
    markdown =>
    ({ state, dispatch }) => {
      dispatch?.({ changes: { from: 0, to: state.doc.length, insert: markdown }, userEvent: 'set' })
      return true
    },
  insertMarkdown:
    markdown =>
    ({ state, dispatch }) => {
      dispatch?.({ ...state.replaceSelection(markdown), scrollIntoView: true, userEvent: 'input' })
      return true
    },
  updateAttributes:
    (name, fields) =>
    ({ editor, state, dispatch }) => {
      const spec = editor.extensionManager.syntaxNodes.get(name)
      const update = spec && updateFieldsSpec(state, spec, fields)
      if (!update) return false
      dispatch?.(update)
      return true
    },
  insertMarkdownAt:
    (position, markdown) =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, position)
      dispatch?.({ changes: { from, to, insert: markdown }, userEvent: 'input' })
      return true
    },
  deleteRange:
    range =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, range)
      if (to <= from) return false
      dispatch?.({ changes: { from, to }, userEvent: 'delete' })
      return true
    },
  setTextSelection:
    position =>
    ({ state, dispatch }) => {
      const { from, to } = clampRange(state, position)
      dispatch?.({ selection: EditorSelection.single(from, to), scrollIntoView: true })
      return true
    },
  extendRange:
    name =>
    ({ editor, state, dispatch }) => {
      const spec = editor.extensionManager.syntaxNodes.get(name)
      const node = spec && nodeAtSelection(state, spec)
      if (!node) return false
      dispatch?.({ selection: EditorSelection.single(node.from, node.to) })
      return true
    },
  toggleNode:
    (name, attributes) =>
    ({ commands }) => {
      const toggle: unknown = Reflect.get(commands, `toggle${name.charAt(0).toUpperCase()}${name.slice(1)}`)
      if (typeof toggle !== 'function') return false
      return Reflect.apply(toggle, commands, attributes === undefined ? [] : [attributes]) === true
    },
  first: list => props => list.some(run => run(props)),
  revealBlock:
    () =>
    ({ editor, state, dispatch }) => {
      if (editor.mode !== 'document') return false
      const head = state.selection.main.head
      let node = syntaxTree(state).resolveInner(head, 1)
      while (node.parent && node.parent.name !== 'Document') node = node.parent
      const open = state.field(revealedBlock, false)
      const block = node.parent ? { from: node.from, to: node.to } : { from: head, to: head }
      dispatch?.({ effects: setRevealedBlock.of(open ? null : block) })
      return true
    },
  command: run => props => run(props),
  selectAll:
    () =>
    ({ state, dispatch }) => {
      dispatch?.({ selection: EditorSelection.single(0, state.doc.length) })
      return true
    },
}
