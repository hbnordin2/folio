import type { LanguageDescription } from '@codemirror/language'
import type { Extension as CodeMirrorExtension } from '@codemirror/state'
import type { MarkdownExtension } from '@lezer/markdown'
import type { DOMHandlers } from '../editor/dom-handlers.ts'
import type { Editor } from '../editor/editor.ts'
import type { EditorEvents, RawCommands } from '../editor/types.ts'
import type { GlobalAttributes } from '../preview/global-attributes.ts'
import type { NodeViewRenderer } from '../preview/node-view.ts'
import type { PreviewHandlers } from '../preview/preview-context.ts'
import type { SyntaxNodeSpec } from './fields.ts'

/** `this` inside every function of an extension config. */
export interface ExtensionContext<Options, Storage> {
  readonly name: string
  readonly options: Options
  readonly storage: Storage
  readonly editor: Editor
}

/** `this` for the keys that run before an editor exists. */
export interface OptionsContext<Options> {
  readonly name: string
  readonly options: Options
}

export type KeyboardShortcut = (props: { editor: Editor }) => boolean

export type IsActiveCheck = (props: { editor: Editor; attributes: Readonly<Record<string, unknown>> }) => boolean

/**
 * Lifecycle hooks, written as methods so that an extension of any option type is assignable to
 * `AnyExtension`.
 */
interface Lifecycle<Options, Storage> {
  onCreate?(this: ExtensionContext<Options, Storage>, props: EditorEvents['create']): void
  onUpdate?(this: ExtensionContext<Options, Storage>, props: EditorEvents['update']): void
  onSelectionUpdate?(this: ExtensionContext<Options, Storage>, props: EditorEvents['selectionUpdate']): void
  onTransaction?(this: ExtensionContext<Options, Storage>, props: EditorEvents['transaction']): void
  onFocus?(this: ExtensionContext<Options, Storage>, props: EditorEvents['focus']): void
  onBlur?(this: ExtensionContext<Options, Storage>, props: EditorEvents['blur']): void
  onModeChange?(this: ExtensionContext<Options, Storage>, props: EditorEvents['modeChange']): void
  onDestroy?(this: ExtensionContext<Options, Storage>, props: EditorEvents['destroy']): void
}

export type LifecycleHook = keyof Lifecycle<unknown, unknown>

/**
 * How a feature presents itself in a UI: its label, an icon name (a Lucide icon, in kebab case),
 * and the keyboard shortcut its keymap binds, in CodeMirror's notation (`Mod-Shift-x`).
 */
export interface ExtensionMeta {
  readonly label: string
  readonly icon?: string
  readonly shortcut?: string
  /** A heading for menus that group features, such as `Text`, `Lists` or `Insert`. */
  readonly group?: string
}

/** What `Extension.create` takes. Every key is optional except `name`. */
export interface ExtensionConfig<Options = unknown, Storage = unknown> extends Lifecycle<Options, Storage> {
  /** Unique per editor. `editor.storage[name]` and `editor.isActive(name)` use it. */
  readonly name: string
  /** Higher runs first: its keyboard shortcuts win and its preview handlers claim nodes first. Default 100. */
  readonly priority?: number
  addOptions?(this: { readonly name: string }): Options
  addStorage?(this: OptionsContext<Options>): Storage
  /** Other extensions this one brings, such as a starter kit. */
  addExtensions?(this: OptionsContext<Options>): readonly AnyExtension[]
  /** Lezer Markdown extensions for the syntax this feature adds to the dialect. */
  addMarkdownSyntax?(this: OptionsContext<Options>): readonly MarkdownExtension[]
  /** Describes this extension's features for UIs, keyed by feature name (`bold`, `heading2`). */
  addMeta?(this: OptionsContext<Options>): Readonly<Record<string, ExtensionMeta>>
  /** Languages for syntax highlighting inside fenced code blocks. */
  addCodeLanguages?(this: OptionsContext<Options>): readonly LanguageDescription[]
  /**
   * Convert pasted HTML to Markdown, or return `null` to leave it to the next extension. The
   * first extension that returns a string decides; with none, the plain-text clipboard is used.
   */
  pasteHTML?(this: OptionsContext<Options>, html: string): string | null
  /** How each Lezer node looks in live mode. See `docs/design/api.md`, "Preview handlers". */
  addPreview?(this: OptionsContext<Options>): PreviewHandlers
  /**
   * The syntax node each feature is, with its fields, keyed by feature name. It answers
   * `getAttributes` and `updateAttributes`, and `isActive` where `addIsActive` has no check.
   */
  addSyntaxNodes?(this: OptionsContext<Options>): Readonly<Record<string, SyntaxNodeSpec>>
  /**
   * Draw this extension's feature (its syntax node named after the extension) with your own
   * element while the cursor is outside it. Framework adapters such as `ReactNodeViewRenderer`
   * make the renderer. See `docs/design/api.md`, "Node views".
   */
  addNodeView?(this: OptionsContext<Options>): NodeViewRenderer
  /** Attributes for other extensions' elements, such as an `id` on every heading. */
  addGlobalAttributes?(this: OptionsContext<Options>): readonly GlobalAttributes[]
  /** Handlers for clicks, drops, pastes and keys, run by priority after the editor's `handlers`. */
  addDOMHandlers?(this: ExtensionContext<Options, Storage>): DOMHandlers
  /** Answers `editor.isActive(name, attributes)` for the names this extension owns. */
  addIsActive?(this: OptionsContext<Options>): Readonly<Record<string, IsActiveCheck>>
  addCommands?(this: OptionsContext<Options>): Partial<RawCommands>
  addKeyboardShortcuts?(this: ExtensionContext<Options, Storage>): Readonly<Record<string, KeyboardShortcut>>
  /** Raw CodeMirror extensions: the escape hatch, like TipTap's `addProseMirrorPlugins`. */
  addCodeMirrorExtensions?(this: ExtensionContext<Options, Storage>): readonly CodeMirrorExtension[]
}

/** An extension of any option and storage type, as an `extensions` list holds them. */
export type AnyExtension = Extension

/**
 * A config function, taking the `this` it runs with as its first argument. Written as a method so
 * its parameters compare bivariantly, which lets each key's precise type (`FieldOf`) relate to it.
 */
export type ConfigFn = { run(context: object, ...args: unknown[]): unknown }['run']

/** The function under a config key, with its `this` moved to the first parameter. */
export type FieldOf<F> = F extends (this: infer This, ...args: infer Args) => infer Result
  ? (context: This, ...args: Args) => Result
  : never

/** The config keys that hold functions. */
type FunctionKey<O, S> = {
  [K in keyof ExtensionConfig<O, S>]-?: NonNullable<ExtensionConfig<O, S>[K]> extends (...args: never[]) => unknown
    ? K
    : never
}[keyof ExtensionConfig<O, S>]

type MethodFn = (this: object, ...args: unknown[]) => unknown

const isMethod = (value: unknown): value is MethodFn => typeof value === 'function'

const DEFAULT_PRIORITY = 100

/**
 * One feature of the editor. Create with `Extension.create`, then derive variants with
 * `configure` (new options) and `extend` (new behaviour, with `this.parent` for the original).
 */
export class Extension<Options = unknown, Storage = unknown> {
  static create<O = unknown, S = unknown>(config: ExtensionConfig<O, S>): Extension<O, S> {
    return new Extension<O, S>(config, null, {})
  }

  readonly #configured: Partial<Options>
  readonly config: ExtensionConfig<Options, Storage>
  readonly parent: Extension<Options, Storage> | null

  private constructor(
    config: ExtensionConfig<Options, Storage>,
    parent: Extension<Options, Storage> | null,
    configured: Partial<Options>,
  ) {
    this.config = config
    this.parent = parent
    this.#configured = configured
  }

  // `addOptions` returns `Options` by the config's own signature; without it the options are what
  // `configure` set alone, which the extension's type vouches for as TipTap's does.
  #defaults(): Options
  #defaults(): unknown {
    return this.field('addOptions')?.({ name: this.name }) ?? {}
  }

  get name(): string {
    return this.config.name
  }

  get priority(): number {
    return this.config.priority ?? this.parent?.priority ?? DEFAULT_PRIORITY
  }

  /** The defaults from `addOptions`, overlaid with what `configure` set. */
  get options(): Options {
    return mergeOptions(this.#defaults(), this.#configured)
  }

  /** A copy with these options. `HTMLAttributes` merge with the defaults rather than replace them. */
  configure(options: Partial<Options> = {}): Extension<Options, Storage> {
    return new Extension(this.config, this.parent, mergeOptions(this.#configured, options))
  }

  /** A child with some keys replaced. Inside a replaced function, `this.parent` calls the original. */
  extend<O = Options, S = Storage>(config: Partial<ExtensionConfig<O, S>>): Extension<O, S>
  // The child may declare other option and storage types than its parent, which TypeScript cannot
  // follow through the shared config, so the public signature above states what the caller gets.
  extend(config: Partial<ExtensionConfig>): AnyExtension {
    return new Extension({ ...this.config, ...config }, this, this.#configured)
  }

  /**
   * The function stored under `key`, taking its `this` as the first argument. Inside it,
   * `this.parent` calls the same key on the parent extension.
   */
  field<K extends FunctionKey<Options, Storage>>(
    key: K,
  ): FieldOf<NonNullable<ExtensionConfig<Options, Storage>[K]>> | undefined
  // The config's own signature for `key` types the result; the shared implementation below binds
  // `this` and `this.parent` the same way for every key.
  field(key: FunctionKey<Options, Storage>): ConfigFn | undefined {
    const own = this.config[key]
    if (!isMethod(own)) return undefined
    const parentField: ConfigFn | undefined = this.parent?.config[key] === own ? undefined : this.parent?.field(key)
    return (context, ...args) => {
      const parent = parentField && ((...parentArgs: unknown[]) => parentField(context, ...parentArgs))
      return Reflect.apply(own, { ...context, parent }, args)
    }
  }
}

const htmlAttributesOf = (value: unknown): object | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const attributes: unknown = Reflect.get(value, 'HTMLAttributes')
  return typeof attributes === 'object' && attributes !== null ? attributes : undefined
}

const mergeOptions = <O>(base: O, override: Partial<O>): O => {
  const a = htmlAttributesOf(base)
  const b = htmlAttributesOf(override)
  return { ...base, ...override, ...(a && b && { HTMLAttributes: { ...a, ...b } }) }
}
