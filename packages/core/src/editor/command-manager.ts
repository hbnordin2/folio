import { EditorSelection } from '@codemirror/state'
import { updateFieldsSpec } from '../extension/fields.ts'
import { CommandTargets, inline } from './command-targets.ts'
import type { Editor } from './editor.ts'
import { positionCommands } from './position-commands.ts'
import type { CanCommands, ChainedCommands, Command, CommandProps, RawCommands, SingleCommands } from './types.ts'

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

  #targets(): CommandTargets {
    return new CommandTargets(this.#editor)
  }

  /** What `command` runs with: the state of the view it acts on, and that view's transaction. */
  #props(targets: CommandTargets, command: Command, dry: boolean): CommandProps {
    const editor = this.#editor
    const builder = targets.builderFor(command)
    const commands = this.#bound(targets, dry)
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

  /** Commands that run against `targets` and return whether they applied. */
  #bound(targets: CommandTargets, dry: boolean): SingleCommands {
    const out: Record<string, (...args: unknown[]) => boolean> = {}
    for (const [name, factory] of this.#factories()) {
      out[name] = (...args) => {
        const command = factory(...args)
        return command(this.#props(targets, command, dry))
      }
    }
    if (!isSingleCommands(out)) throw new TypeError('Folio: a command is not a function.')
    return out
  }

  /** `editor.commands`: each call applies at once. */
  get commands(): SingleCommands {
    const out: Record<string, (...args: unknown[]) => boolean> = {}
    for (const [name, factory] of this.#factories()) {
      out[name] = (...args) => {
        const targets = this.#targets()
        const command = factory(...args)
        const ok = command(this.#props(targets, command, false))
        targets.commit()
        return ok
      }
    }
    if (!isSingleCommands(out)) throw new TypeError('Folio: a command is not a function.')
    return out
  }

  /** `editor.chain()`: queue commands, then `run()` applies them as one transaction. */
  chain(dry = false): ChainedCommands {
    const targets = this.#targets()
    const results: boolean[] = []
    const chain: Record<string, unknown> = {
      run: () => {
        if (!dry) targets.commit()
        return results.every(Boolean)
      },
    }
    for (const [name, factory] of this.#factories()) {
      chain[name] = (...args: unknown[]) => {
        const command = factory(...args)
        results.push(command(this.#props(targets, command, dry)))
        return chain
      }
    }
    if (!isChainedCommands(chain)) throw new TypeError('Folio: a command is not a function.')
    return chain
  }

  /** `editor.can()`: commands report whether they would apply, and change nothing. */
  can(): CanCommands {
    const can: Record<string, unknown> = { ...this.#bound(this.#targets(), true), chain: () => this.chain(true) }
    if (!isCanCommands(can)) throw new TypeError('Folio: a command is not a function.')
    return can
  }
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
  insertMarkdown: markdown =>
    inline(({ state, dispatch }) => {
      dispatch?.({ ...state.replaceSelection(markdown), scrollIntoView: true, userEvent: 'input' })
      return true
    }),
  updateAttributes:
    (name, fields) =>
    ({ editor, state, dispatch }) => {
      const spec = editor.extensionManager.syntaxNodes.get(name)
      const update = spec && updateFieldsSpec(state, spec, fields)
      if (!update) return false
      dispatch?.(update)
      return true
    },
  ...positionCommands,
  selectAll:
    () =>
    ({ state, dispatch }) => {
      dispatch?.({ selection: EditorSelection.single(0, state.doc.length) })
      return true
    },
}
