import { type Extension as CodeMirrorExtension, Compartment, type EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { documentMode } from '../document/document-mode.ts'
import type { AnyExtension, ExtensionMeta } from '../extension/extension.ts'
import { creationOnlyField, ExtensionManager } from '../extension/extension-manager.ts'
import { attributesAtSelection, type FieldValue, fieldsMatch } from '../extension/fields.ts'
import { focusState } from '../preview/focus-state.ts'
import { type NodeHandle, queryNodes } from '../query/node-handle.ts'
import { CommandManager, coreCommands } from './command-manager.ts'
import type { DOMHandlers } from './dom-handlers.ts'
import {
  appendRemovably,
  contentAttributes,
  editableExtensions,
  editorState,
  featureExtensions,
  focusAt,
  noSuchExtension,
  type Previews,
  previewFor,
} from './editor-setup.ts'
import { Emitter } from './event-emitter.ts'
import { inlineEditorExtensions } from './inline-editor.ts'
import { subscribeOptionHandlers } from './option-handlers.ts'
import { readerText } from './reader-text.ts'
import type {
  CanCommands,
  ChainedCommands,
  DocumentModeOptions,
  EditorEvents,
  EditorMode,
  EditorOptions,
  FocusPosition,
  RawCommands,
  RunningOptions,
  SingleCommands,
} from './types.ts'

/**
 * A Markdown editor. The document is the Markdown string: `getMarkdown()` returns it unchanged
 * when nothing was edited. See `docs/design/api.md`.
 */
export class Editor extends Emitter<EditorEvents> {
  readonly #commandManager: CommandManager
  readonly #mode = new Compartment()
  readonly #editable = new Compartment()
  readonly #attributes = new Compartment()
  readonly #features = new Compartment()
  readonly #extensions: AnyExtension[]
  readonly #overrides = new Map<string, object>()
  #manager: ExtensionManager
  #previews: Previews
  #documentOptions: DocumentModeOptions
  #meta: Map<string, ExtensionMeta>
  #handlers: DOMHandlers | undefined
  #currentMode: EditorMode
  #destroyed = false
  /** While set, `update` and `transaction` events are not emitted (`setMarkdown` with `emitUpdate: false`). */
  #silent = false
  #inlineEditor: EditorView | null = null
  readonly view: EditorView

  constructor(options: EditorOptions = {}) {
    super()
    subscribeOptionHandlers(this, options)
    this.emit('beforeCreate', { editor: this })

    this.#extensions = [...(options.extensions ?? [])]
    this.#manager = new ExtensionManager(this, this.#extensions)
    this.#commandManager = new CommandManager(this, () => ({ ...coreCommands, ...this.#manager.commands }))
    this.#currentMode = options.mode ?? 'live'
    this.#handlers = options.handlers
    this.#previews = previewFor(this, this.#manager)
    this.#documentOptions = options.documentMode ?? {}
    this.#meta = this.#manager.meta

    this.view = new EditorView({
      state: editorState(this, options.content ?? '', [
        this.#features.of(featureExtensions(this, this.#manager, this.#handlers)),
        this.#mode.of(this.#modeExtensions(this.#currentMode)),
        this.#editable.of(editableExtensions(options.editable ?? true)),
        this.#attributes.of(contentAttributes(options.attributes)),
      ]),
    })

    if (options.element) this.mount(options.element)
    if (options.autofocus !== undefined && options.autofocus !== false) this.focusNow(options.autofocus)

    queueMicrotask(() => {
      if (this.#destroyed) return
      this.emit('create', { editor: this })
      this.#manager.emit('onCreate', { editor: this })
    })
  }

  /** How `mode` draws and edits text, apart from the classes on the editor's own element. */
  #modeBehaviour(mode: EditorMode): CodeMirrorExtension {
    const rules = mode === 'document' ? documentMode(this, this.#previews.resolved, this.#documentOptions) : []
    const preview = { source: [], live: this.#previews.live, document: this.#previews.document }[mode]
    return [preview, rules]
  }

  #modeExtensions(mode: EditorMode): CodeMirrorExtension {
    return [EditorView.editorAttributes.of({ class: `folio folio-${mode}` }), this.#modeBehaviour(mode)]
  }

  /** Rebuild everything extensions contribute, after the extension list or an extension's options changed. */
  #rebuild(): void {
    const all = [...this.#extensions]
    this.#manager = new ExtensionManager(this, all, { overrides: this.#overrides, storage: this.#manager.storage })
    this.#previews = previewFor(this, this.#manager)
    this.#meta = this.#manager.meta
    this.view.dispatch({
      effects: [
        this.#features.reconfigure(featureExtensions(this, this.#manager, this.#handlers)),
        this.#mode.reconfigure(this.#modeExtensions(this.#currentMode)),
      ],
    })
  }

  /** The installed extensions, flattened and in priority order. */
  get extensionManager(): ExtensionManager {
    return this.#manager
  }

  // ---- Content ----

  get state(): EditorState {
    return this.view.state
  }

  /** The nested editor holding the cursor, such as a table cell's, or `null`. */
  get inlineEditor(): EditorView | null {
    return this.#inlineEditor
  }

  /** Say which nested editor holds the cursor. Commands tagged `inline()` then run there. */
  setInlineEditor(view: EditorView | null): void {
    this.#inlineEditor = view
  }

  /** The CodeMirror extensions a nested editor needs to edit inline Markdown as this editor does. */
  inlineEditorExtensions(): CodeMirrorExtension {
    return inlineEditorExtensions(this, this.#manager, this.#modeBehaviour(this.#currentMode))
  }

  /** The document, exactly as stored. */
  getMarkdown(): string {
    return this.view.state.doc.toString()
  }

  /** Replace the document. With `emitUpdate: false`, no `update` event fires. */
  setMarkdown(markdownText: string, options: { emitUpdate?: boolean } = {}): void {
    this.#silent = options.emitUpdate === false
    try {
      this.view.dispatch({
        changes: { from: 0, to: this.view.state.doc.length, insert: markdownText },
        userEvent: 'set',
      })
    } finally {
      this.#silent = false
    }
  }

  override emit<K extends keyof EditorEvents>(event: K, payload: EditorEvents[K]): void {
    if (this.#silent && (event === 'update' || event === 'transaction')) return
    super.emit(event, payload)
  }

  /** The text a reader sees, of the document or of `range`: the Markdown without its syntax. */
  getText(range?: { readonly from: number; readonly to: number }): string {
    return readerText(this.view.state, range?.from, range?.to)
  }

  get isEmpty(): boolean {
    return this.view.state.doc.toString().trim() === ''
  }

  // ---- Commands ----

  get commands(): SingleCommands {
    return this.#commandManager.commands
  }

  chain(): ChainedCommands {
    return this.#commandManager.chain()
  }

  can(): CanCommands {
    return this.#commandManager.can()
  }

  /** Every installed command, as extensions defined them. */
  get rawCommands(): Partial<RawCommands> {
    return { ...coreCommands, ...this.extensionManager.commands }
  }

  // ---- Queries ----

  /** Whether the syntax at the selection is `name`, such as `bold` or `heading` with `{ level: 2 }`. */
  isActive(name: string, attributes: Readonly<Record<string, unknown>> = {}): boolean {
    const check = this.extensionManager.isActive.get(name)
    if (check) return check({ editor: this, attributes })
    const spec = this.extensionManager.syntaxNodes.get(name)
    return spec ? fieldsMatch(this.#inlineEditor?.state ?? this.state, spec, attributes) : false
  }

  /** The fields of the `name` node at the selection, such as a link's `href`; `{}` outside one. */
  getAttributes(name: string): Record<string, FieldValue> {
    const spec = this.extensionManager.syntaxNodes.get(name)
    return spec ? attributesAtSelection(this.#inlineEditor?.state ?? this.state, spec) : {}
  }

  /** Every `name` node in the document whose fields equal `fields`, such as `$nodes('heading', { level: 2 })`. */
  $nodes(name: string, fields: Readonly<Record<string, unknown>> = {}): NodeHandle[] {
    return queryNodes(this, name, fields)
  }

  /** The first `name` node in the document whose fields equal `fields`, or `null`. */
  $node(name: string, fields: Readonly<Record<string, unknown>> = {}): NodeHandle | null {
    return queryNodes(this, name, fields)[0] ?? null
  }

  /** How a feature presents itself in a UI, or `undefined` when no installed extension describes it. */
  getMeta(feature: string): ExtensionMeta | undefined {
    return this.#meta.get(feature)
  }

  /** Each extension's storage, by extension name. */
  get storage(): Record<string, unknown> {
    return this.extensionManager.storage
  }

  get isEditable(): boolean {
    return this.view.state.facet(EditorView.editable)
  }

  get isFocused(): boolean {
    return this.view.state.field(focusState)
  }

  get mode(): EditorMode {
    return this.#currentMode
  }

  /** Which typed Markdown makes blocks. Outside document mode it is all of it: typed Markdown is the text. */
  get markdownShortcuts(): NonNullable<DocumentModeOptions['markdownShortcuts']> {
    return this.#currentMode === 'document' ? (this.#documentOptions.markdownShortcuts ?? 'blocks') : 'all'
  }

  get isDestroyed(): boolean {
    return this.#destroyed
  }

  // ---- View ----

  /** Put the editor in `element`. Moves it if it is mounted elsewhere. */
  mount(element: HTMLElement): void {
    element.append(this.view.dom)
    this.view.requestMeasure()
  }

  /**
   * Add an extension to the running editor, as a menu component does when it mounts. Returns a
   * function that removes it again. An extension with only keyboard shortcuts and CodeMirror
   * extensions is appended; one with syntax, preview handlers, commands or other keys read at
   * creation rebuilds what every extension contributes, and the document re-parses.
   */
  registerExtension(extension: AnyExtension): () => void {
    if (creationOnlyField(extension) === undefined) {
      return appendRemovably(this, this.#manager.codeMirrorExtensionsOf(extension))
    }
    this.#extensions.push(extension)
    this.#rebuild()
    this.#manager.emit('onCreate', { editor: this }, extension.name)
    return () => {
      const at = this.#extensions.indexOf(extension)
      if (at === -1 || this.#destroyed) return
      this.#manager.emit('onDestroy', { editor: this }, extension.name)
      this.#extensions.splice(at, 1)
      this.#rebuild()
    }
  }

  /**
   * Give an installed extension new options, such as Placeholder's text or Link's `openOnClick`.
   * They merge with the options it has; what every extension contributes is rebuilt.
   */
  configureExtension(name: string, options: object): void {
    if (this.#manager.extensions.every(ext => ext.name !== name)) throw noSuchExtension(name)
    this.#overrides.set(name, { ...this.#overrides.get(name), ...options })
    this.#rebuild()
  }

  /** Change options of the running editor: `attributes`, `editable`, `mode`, `handlers` and `documentMode`. */
  setOptions(options: RunningOptions): void {
    if (options.attributes !== undefined) {
      this.view.dispatch({ effects: this.#attributes.reconfigure(contentAttributes(options.attributes)) })
    }
    if (options.editable !== undefined) this.setEditable(options.editable)
    if (options.mode !== undefined) this.setMode(options.mode)
    if (options.handlers !== undefined) this.#handlers = options.handlers
    if (options.documentMode !== undefined)
      this.#documentOptions = { ...this.#documentOptions, ...options.documentMode }
    // Handlers and document mode are read where everything extensions contribute is built.
    if (options.handlers !== undefined || options.documentMode !== undefined) this.#rebuild()
  }

  setEditable(editable: boolean): void {
    this.view.dispatch({ effects: this.#editable.reconfigure(editableExtensions(editable)) })
  }

  /** Switch between rendered Markdown (`live`) and plain Markdown (`source`). */
  setMode(mode: EditorMode): void {
    if (mode === this.#currentMode) return
    this.#currentMode = mode
    this.view.dispatch({ effects: this.#mode.reconfigure(this.#modeExtensions(mode)) })
    this.emit('modeChange', { editor: this, mode })
    this.extensionManager.emit('onModeChange', { editor: this, mode })
  }

  /** Focus now. Inside a chain, use the `focus()` command instead. */
  focusNow(position: FocusPosition = null): void {
    focusAt(position === null ? (this.#inlineEditor ?? this.view) : this.view, position)
  }

  destroy(): void {
    if (this.#destroyed) return
    this.#destroyed = true
    this.emit('destroy', { editor: this })
    this.extensionManager.emit('onDestroy', { editor: this })
    this.view.destroy()
    this.removeAll()
  }
}
