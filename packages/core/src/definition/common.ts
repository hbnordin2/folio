import type { Editor } from '../editor/editor.ts'
import type { HTMLAttributes, RawCommands } from '../editor/types.ts'
import type { ExtensionConfig, ExtensionMeta } from '../extension/extension.ts'
import type { Field } from '../extension/fields.ts'

/** The options a definition's generated preview reads. */
export interface DefinitionOptions {
  /** Merged onto the element Folio draws for this syntax. */
  readonly HTMLAttributes: HTMLAttributes
}

/** The keys a definition adds to an extension config. */
export interface DefinitionKeys {
  /** The keyboard shortcut for the generated command, in CodeMirror's notation (`Mod-Shift-x`). */
  readonly shortcut?: string
  /** How the feature presents itself in a UI. Its shortcut is `shortcut`. */
  readonly meta?: Omit<ExtensionMeta, 'shortcut' | 'label'> & { readonly label?: string }
  /** Fields beyond those the syntax gives, by name. */
  readonly fields?: Readonly<Record<string, Field>>
  /** The class of what the preview draws. Default `folio-<name>`, in kebab case. */
  readonly className?: string
}

/** The `HTMLAttributes` option of an extension whose options may not declare it. */
export const htmlAttributes = (options: unknown): HTMLAttributes => {
  const value: unknown = typeof options === 'object' && options !== null ? Reflect.get(options, 'HTMLAttributes') : null
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(
    Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
  )
}

/** Generated commands are named at run time; this checks the record holds only commands. */
export const isCommands = (record: Record<string, unknown>): record is Partial<RawCommands> =>
  Object.values(record).every(value => typeof value === 'function')

/** Run the command `name` with no arguments, as a generated shortcut does. */
const runCommand = (editor: Editor, name: string): boolean => {
  const command: unknown = Reflect.get(editor.commands, name)
  return typeof command === 'function' && Reflect.apply(command, editor.commands, []) === true
}

/** `wikiLink` → `Wiki link`. */
const labelOf = (name: string): string => {
  const words = name.replaceAll(/[A-Z]/g, c => ` ${c.toLowerCase()}`)
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The shortcut and metadata a definition generates for `name`, whose command is `command`. */
export const generatedUi = <O, S>(
  name: string,
  keys: DefinitionKeys,
  command: string | null,
): Pick<ExtensionConfig<O, S>, 'addMeta' | 'addKeyboardShortcuts'> => {
  const { shortcut, meta } = keys
  const label = meta?.label ?? labelOf(name)
  if (shortcut === undefined) return meta === undefined ? {} : { addMeta: () => ({ [name]: { ...meta, label } }) }
  return {
    addMeta: () => ({ [name]: { ...meta, label, shortcut } }),
    ...(command !== null && {
      addKeyboardShortcuts: () => ({ [shortcut]: ({ editor }) => runCommand(editor, command) }),
    }),
  }
}
