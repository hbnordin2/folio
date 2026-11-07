import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  type Extension as CodeMirrorExtension,
  Compartment,
  EditorSelection,
  EditorState,
  StateEffect,
  type Transaction,
} from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import type { AnyExtension, ExtensionMeta } from '../extension/extension.ts'
import { creationOnlyField, ExtensionManager } from '../extension/extension-manager.ts'
import { attributesAtSelection, type FieldValue, fieldsMatch } from '../extension/fields.ts'
import { focusState, trackFocus } from '../preview/focus-state.ts'
import { mergeAttributes } from '../preview/preview-context.ts'
import { previewEngine, resolvePreview } from '../preview/preview-plugin.ts'
import { CommandManager, coreCommands } from './command-manager.ts'
import { Emitter } from './event-emitter.ts'
import { subscribeOptionHandlers } from './option-handlers.ts'
import { readerText } from './reader-text.ts'
import type {
  CanCommands,
  ChainedCommands,
  EditorEvents,
  EditorMode,
  EditorOptions,
  FocusPosition,
  RawCommands,
  SingleCommands,
} from './types.ts'

const editableExtensions = (editable: boolean): CodeMirrorExtension => [
  EditorView.editable.of(editable),
  EditorState.readOnly.of(!editable),
]

/**
 * A Markdown editor. The document is the Markdown string: `getMarkdown()` returns it unchanged
 * when nothing was edited. See `docs/design/api.md`.
 */
export class Editor extends Emitter<EditorEvents> {
  readonly #commandManager: CommandManager
  readonly #mode = new Compartment()
  readonly #editable = new Compartment()
  readonly #preview: CodeMirrorExtension
  readonly #meta: Map<string, ExtensionMeta>
  #currentMode: EditorMode
  #destroyed = false
  /** While set, `update` and `transaction` events are not emitted (`setMarkdown` with `emitUpdate: false`). */
  #silent = false
  readonly view: EditorView
  readonly extensionManager: ExtensionManager

  constructor(options: EditorOptions = {}) {
    super()
    subscribeOptionHandlers(this, options)
    this.emit('beforeCreate', { editor: this })

    this.extensionManager = new ExtensionManager(this, options.extensions ?? [])
    this.#commandManager = new CommandManager(this, () => ({ ...coreCommands, ...this.extensionManager.commands }))
    this.#currentMode = options.mode ?? 'live'
    const editable = options.editable ?? true

    const preview = previewEngine(resolvePreview(this.extensionManager.preview))
    const manager = this.extensionManager

    this.view = new EditorView({
      state: EditorState.create({
        doc: options.content ?? '',
        extensions: [
          markdown({
            base: markdownLanguage,
            extensions: manager.markdownSyntax,
            codeLanguages: manager.codeLanguages,
          }),
          focusState,
          trackFocus,
          EditorView.lineWrapping,
          this.#mode.of(this.#modeExtensions(this.#currentMode, preview)),
          this.#editable.of(editableExtensions(editable)),
          EditorView.contentAttributes.of(mergeAttributes({ class: 'folio-content' }, options.attributes)),
          EditorView.domEventHandlers({
            focus: event => {
              this.emit('focus', { editor: this, event })
            },
            blur: (event, view) => {
              // Focus moving into a widget's own field, such as a table cell, stays inside the editor.
              if (event.relatedTarget instanceof Node && view.dom.contains(event.relatedTarget)) return
              this.emit('blur', { editor: this, event })
            },
            paste: (event, view) => this.#paste(event, view),
          }),
          EditorView.updateListener.of(update => {
            for (const transaction of update.transactions) this.#afterTransaction(transaction, update.docChanged)
          }),
          ...manager.codeMirrorExtensions,
        ],
      }),
    })
    this.#preview = preview
    this.#meta = manager.meta

    if (options.element) this.mount(options.element)
    if (options.autofocus !== undefined && options.autofocus !== false) this.focusNow(options.autofocus)

    queueMicrotask(() => {
      if (this.#destroyed) return
      this.emit('create', { editor: this })
      manager.emit('onCreate', { editor: this })
    })
  }

  #modeExtensions(mode: EditorMode, preview = this.#preview): CodeMirrorExtension {
    return [EditorView.editorAttributes.of({ class: `folio folio-${mode}` }), mode === 'live' ? preview : []]
  }

  #afterTransaction(transaction: Transaction, docChanged: boolean): void {
    const payload = { editor: this, transaction }
    this.emit('transaction', payload)
    this.extensionManager.emit('onTransaction', payload)
    if (transaction.docChanged) {
      this.emit('update', payload)
      this.extensionManager.emit('onUpdate', payload)
    } else if (!docChanged && transaction.selection !== undefined) {
      this.emit('selectionUpdate', payload)
      this.extensionManager.emit('onSelectionUpdate', payload)
    }
  }

  #paste(event: ClipboardEvent, view: EditorView): boolean {
    const data = event.clipboardData
    if (!data) return false
    const html = data.getData('text/html')
    const converted = html === '' ? null : this.extensionManager.pasteHTML(html)
    const payload = { editor: this, event, markdown: converted ?? data.getData('text/plain') }
    this.emit('paste', payload)
    // Leave a plain paste nobody changed to CodeMirror, which handles multiple cursors.
    if (converted === null && payload.markdown === data.getData('text/plain')) return false
    event.preventDefault()
    view.dispatch(view.state.replaceSelection(payload.markdown), {
      userEvent: 'input.paste',
      scrollIntoView: true,
    })
    return true
  }

  // ---- Content ----

  get state(): EditorState {
    return this.view.state
  }

  /** The document, exactly as stored. */
  getMarkdown(): string {
    return this.view.state.doc.toString()
  }

  /** Replace the document. With `emitUpdate: false`, no `update` event fires. */
  setMarkdown(markdownText: string, options: { emitUpdate?: boolean } = {}): void {
    const { emitUpdate = true } = options
    const spec = { changes: { from: 0, to: this.view.state.doc.length, insert: markdownText }, userEvent: 'set' }
    if (emitUpdate) {
      this.view.dispatch(spec)
      return
    }
    this.#silent = true
    try {
      this.view.dispatch(spec)
    } finally {
      this.#silent = false
    }
  }

  override emit<K extends keyof EditorEvents>(event: K, payload: EditorEvents[K]): void {
    if (this.#silent && (event === 'update' || event === 'transaction')) return
    super.emit(event, payload)
  }

  /** The text a reader sees: the Markdown with its syntax characters removed. */
  getText(): string {
    return readerText(this.view.state)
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
    return spec ? fieldsMatch(this.state, spec, attributes) : false
  }

  /** The fields of the `name` node at the selection, such as a link's `href`; `{}` outside one. */
  getAttributes(name: string): Record<string, FieldValue> {
    const spec = this.extensionManager.syntaxNodes.get(name)
    return spec ? attributesAtSelection(this.state, spec) : {}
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
   * Add an extension's keyboard shortcuts and CodeMirror extensions to the running editor, as a
   * menu component does when it mounts. Returns a function that removes them again. Syntax,
   * preview handlers and commands are fixed when the editor is created, so an extension with any
   * of those belongs in the editor's `extensions` option instead.
   */
  registerExtension(extension: AnyExtension): () => void {
    const found = creationOnlyField(extension)
    if (found !== undefined) {
      throw new Error(
        `Folio: "${extension.name}" has ${found}, which takes effect only when the editor is created. Pass it in the editor's \`extensions\` option instead of registerExtension().`,
      )
    }
    const compartment = new Compartment()
    this.view.dispatch({
      effects: StateEffect.appendConfig.of(compartment.of(this.extensionManager.codeMirrorExtensionsOf(extension))),
    })
    return () => {
      if (!this.#destroyed) this.view.dispatch({ effects: compartment.reconfigure([]) })
    }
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
    const view = this.view
    view.focus()
    const length = view.state.doc.length
    const anchor =
      position === 'start'
        ? 0
        : position === 'end'
          ? length
          : typeof position === 'number'
            ? Math.min(position, length)
            : null
    if (position === 'all') view.dispatch({ selection: EditorSelection.single(0, length) })
    else if (anchor !== null) view.dispatch({ selection: { anchor }, scrollIntoView: true })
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
