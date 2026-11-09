import type { EditorState, Transaction, TransactionSpec } from '@codemirror/state'
import type { AnyExtension } from '../extension/extension.ts'
import type { Fields } from '../extension/fields.ts'
import type { ContextMenuProps } from '../extensions/context-menu.ts'
import type { TableCell } from '../extensions/table/table-commands.ts'
import type { DOMHandlers } from './dom-handlers.ts'
import type { Editor } from './editor.ts'

/** A stretch of the document, as positions in the Markdown. */
export interface TextRange {
  readonly from: number
  readonly to: number
}

/** Where `focus()` and `autofocus` put the cursor. */
export type FocusPosition = 'start' | 'end' | 'all' | number | boolean | null

/**
 * `document` edits like a word processor and never shows syntax; `live` renders the Markdown in
 * place and shows syntax under the cursor; `source` shows the plain Markdown.
 */
export type EditorMode = 'document' | 'live' | 'source'

/** Attributes for an element Folio draws. `class` values are merged, other keys are replaced. */
export type HTMLAttributes = Record<string, string>

/**
 * What a command receives. `dispatch` is `undefined` when the command runs inside `can()`, so a
 * command checks whether it would apply and writes nothing.
 */
export interface CommandProps {
  readonly editor: Editor
  /** The state as earlier commands in the same chain left it. */
  readonly state: EditorState
  readonly dispatch: ((spec: TransactionSpec) => void) | undefined
  /** Run another command inside this one, against the same chain. */
  readonly commands: SingleCommands
  /** Ask the editor to focus once the chain has applied. */
  readonly requestFocus: (position?: FocusPosition) => void
}

export type Command = (props: CommandProps) => boolean

/**
 * Extensions add their commands here through module augmentation:
 *
 * ```ts
 * declare module '@folio-editor/core' {
 *   interface Commands<ReturnType> {
 *     highlight: { toggleHighlight: () => ReturnType }
 *   }
 * }
 * ```
 */
export interface Commands<ReturnType = unknown> {
  core: {
    /** Focus the editor once the chain applies, optionally moving the cursor. */
    focus: (position?: FocusPosition) => ReturnType
    /** Replace the whole document. */
    setMarkdown: (markdown: string) => ReturnType
    /** Insert Markdown at the selection, replacing it. */
    insertMarkdown: (markdown: string) => ReturnType
    /** Select the whole document. */
    selectAll: () => ReturnType
    /**
     * Give the `name` node at the selection these field values, such as `{ level: 3 }` for a
     * heading. Only the text holding each field changes. False when there is no such node, or a
     * field cannot be written.
     */
    updateAttributes: (name: string, fields: Fields) => ReturnType
    /** Insert Markdown at a position, or in place of a range. */
    insertMarkdownAt: (position: number | TextRange, markdown: string) => ReturnType
    /** Delete a range. */
    deleteRange: (range: TextRange) => ReturnType
    /** Put the cursor at a position, or select a range. */
    setTextSelection: (position: number | TextRange) => ReturnType
    /** Select the whole `name` node at the selection, such as a link. TipTap's `extendMarkRange`. */
    extendRange: (name: string) => ReturnType
    /** Run the feature's toggle, `toggle<Name>(attributes)`, as every definition generates. */
    toggleNode: (name: string, attributes?: Readonly<Record<string, unknown>>) => ReturnType
    /** Run each command until one returns true. */
    first: (commands: readonly Command[]) => ReturnType
    /** Run one command written in place. */
    command: (command: Command) => ReturnType
    /**
     * In document mode, show the Markdown of the block holding the cursor, as Live mode does, until
     * the cursor leaves it; again to hide it. False in other modes.
     */
    revealBlock: () => ReturnType
    /** Delete the selection: in document mode its visible text, keeping formatting that continues outside it. */
    deleteSelection: () => ReturnType
  }
}

type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never

type AllCommands<ReturnType> = UnionToIntersection<Commands<ReturnType>[keyof Commands<ReturnType>]>

/** The command names. Keyed off `Command` so the chained form below can refer to itself. */
type CommandName = keyof AllCommands<Command>

/** Every command, as an extension writes it: `(...args) => Command`. */
export type RawCommands = { [K in CommandName]: AllCommands<Command>[K] }

/** `editor.commands`: each command applies at once and says whether it did. */
export type SingleCommands = { [K in CommandName]: AllCommands<boolean>[K] }

/** `editor.chain()`: commands queue up and apply as one transaction on `run()`. */
export type ChainedCommands = { [K in CommandName]: AllCommands<ChainedCommands>[K] } & {
  run: () => boolean
}

/** `editor.can()`: each command says whether it would apply, and changes nothing. */
export type CanCommands = SingleCommands & { chain: () => ChainedCommands }

export interface EditorEvents {
  beforeCreate: { editor: Editor }
  create: { editor: Editor }
  update: { editor: Editor; transaction: Transaction }
  selectionUpdate: { editor: Editor; transaction: Transaction }
  transaction: { editor: Editor; transaction: Transaction }
  focus: { editor: Editor; event: FocusEvent }
  blur: { editor: Editor; event: FocusEvent }
  /** Fires before a paste is inserted. Assign `markdown` to change what is inserted. */
  paste: { editor: Editor; event: ClipboardEvent; markdown: string }
  /** Fires for every drop on the editor, before the DOM handlers. `pos` is where it landed. */
  drop: { editor: Editor; event: DragEvent; pos: number; files: readonly File[] }
  /** Fires once for each range of text a transaction removes. `from` and `to` are in the document before it. */
  delete: { editor: Editor; transaction: Transaction; from: number; to: number; text: string }
  /**
   * Asks a UI to open its link dialog (Mod-K): over the link at the cursor, whose address is
   * `href`, or over the selection, where `href` is empty.
   */
  linkEditor: { editor: Editor; from: number; to: number; href: string }
  /** A right-click in a mode the `ContextMenu` extension covers: what is under the pointer. */
  contextMenu: ContextMenuProps
  /** A table's row or column handle was pressed: which cell, and where to draw its menu, in viewport pixels. */
  tableMenu: { editor: Editor; cell: TableCell; axis: 'row' | 'column'; x: number; y: number }
  blockMenu: { editor: Editor; pos: number; x: number; y: number }
  /** A tag was clicked. `name` has no `#`. */
  tag: { editor: Editor; name: string; event: MouseEvent }
  /** A mention chip was clicked. `name` is what its `[[ ]]` links to. */
  mention: { editor: Editor; name: string; event: MouseEvent }
  /** Paint format turned on or off: `sticky` when it stays on after applying. */
  formatPainter: { editor: Editor; active: boolean; sticky: boolean }
  /** Asks a UI to open the dialog `name`, such as `wordCount` or `shortcuts`. */
  dialog: { editor: Editor; name: string }
  /**
   * A preview handler or node view threw. Each one is reported once; its node shows as text. With
   * no handler, the error goes to the page's error reporting.
   */
  error: { editor: Editor; error: unknown; source: string }
  modeChange: { editor: Editor; mode: EditorMode }
  destroy: { editor: Editor }
}

export interface DocumentModeOptions {
  /**
   * Which typed Markdown still formats in document mode: `blocks` (default) keeps `# `, `- `,
   * `1. ` and `> ` at the start of a line, `all` also keeps inline syntax such as `**x**`, `none`
   * keeps nothing, so every typed character stays literal.
   */
  readonly markdownShortcuts?: 'blocks' | 'all' | 'none'
}

/** What `editor.setOptions` can change on a running editor. */
export type RunningOptions = Pick<EditorOptions, 'attributes' | 'editable' | 'mode' | 'handlers' | 'documentMode'>

type EventHandlers = {
  [K in keyof EditorEvents as `on${Capitalize<K>}`]?: (props: EditorEvents[K]) => void
}

export interface EditorOptions extends EventHandlers {
  /** Where the editor mounts. Without one, call `editor.mount(element)` later. */
  readonly element?: HTMLElement | null
  /** The document: always a Markdown string. */
  readonly content?: string
  readonly extensions?: readonly AnyExtension[]
  readonly editable?: boolean
  readonly autofocus?: FocusPosition
  readonly mode?: EditorMode
  /** How document mode treats typed Markdown. See `DocumentModeOptions`. */
  readonly documentMode?: DocumentModeOptions
  /** Attributes for the editable element, such as `class` or `aria-label`, or a function of the state. */
  readonly attributes?: HTMLAttributes | ((state: EditorState) => HTMLAttributes)
  /** DOM event handlers, TipTap's `editorProps`. They run before every extension's `addDOMHandlers`. */
  readonly handlers?: DOMHandlers
}
