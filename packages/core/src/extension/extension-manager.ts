import type { LanguageDescription } from '@codemirror/language'
import type { Extension as CodeMirrorExtension } from '@codemirror/state'
import { Prec } from '@codemirror/state'
import { type KeyBinding, keymap } from '@codemirror/view'
import type { MarkdownExtension } from '@lezer/markdown'
import type { DOMHandlers } from '../editor/dom-handlers.ts'
import type { Editor } from '../editor/editor.ts'
import type { EditorEvents, RawCommands } from '../editor/types.ts'
import type { GlobalAttributes } from '../preview/global-attributes.ts'
import type { InstalledView } from '../preview/node-view.ts'
import type { PreviewHandlers } from '../preview/preview-context.ts'
import type {
  AnyExtension,
  ConfigFn,
  ExtensionContext,
  ExtensionMeta,
  IsActiveCheck,
  LifecycleHook,
  OptionsContext,
} from './extension.ts'
import type { SyntaxNodeSpec } from './fields.ts'

const optionsContext = (ext: AnyExtension): OptionsContext<unknown> => ({ name: ext.name, options: ext.options })

/** Config fields that take effect only when the editor is created. */
const CREATION_ONLY = [
  'addMarkdownSyntax',
  'addMeta',
  'addPreview',
  'addCommands',
  'addIsActive',
  'addSyntaxNodes',
  'addNodeView',
  'addGlobalAttributes',
  'addDOMHandlers',
  'addCodeLanguages',
  'addExtensions',
  'pasteHTML',
] as const

/** The first field of `ext` that takes effect only when the editor is created, if it has one. */
export const creationOnlyField = (ext: AnyExtension): (typeof CREATION_ONLY)[number] | undefined =>
  CREATION_ONLY.find(key => ext.config[key] !== undefined)

/** The list with every bundled extension in it, each given the options `overrides` holds for its name. */
const flatten = (list: readonly AnyExtension[], overrides: ReadonlyMap<string, object>): AnyExtension[] =>
  list.flatMap(original => {
    const options = overrides.get(original.name)
    const ext = options ? original.configure(options) : original
    const children = ext.field('addExtensions')?.(optionsContext(ext))
    return [ext, ...flatten(children ?? [], overrides)]
  })

/** What a rebuilt manager carries over: options set on a running editor, and each extension's storage. */
export interface ManagerCarry {
  readonly overrides: ReadonlyMap<string, object>
  readonly storage: Readonly<Record<string, unknown>>
}

/**
 * Turns the `extensions` list into one flat, ordered list, and collects what each contributes.
 * Order is by priority, highest first; equal priorities keep list order.
 */
export class ExtensionManager {
  readonly #editor: Editor
  // Syntax nodes are fixed when the editor is created, and `isActive` reads them on every render.
  #syntaxNodes: Map<string, SyntaxNodeSpec> | undefined = undefined
  readonly extensions: readonly AnyExtension[]
  readonly storage: Record<string, unknown> = {}

  constructor(editor: Editor, list: readonly AnyExtension[], carry?: ManagerCarry) {
    this.#editor = editor
    const kept = carry?.storage ?? {}
    // `toSorted` is stable, which keeps list order among equal priorities.
    this.extensions = flatten(list, carry?.overrides ?? new Map<string, object>()).toSorted(
      (a, b) => b.priority - a.priority,
    )
    const seen = new Set<string>()
    for (const ext of this.extensions) {
      if (seen.has(ext.name)) {
        throw new Error(
          `Folio: two extensions are named "${ext.name}". Remove one, or give one a new name with .extend({ name }).`,
        )
      }
      seen.add(ext.name)
      this.storage[ext.name] = Object.hasOwn(kept, ext.name)
        ? kept[ext.name]
        : (ext.field('addStorage')?.(optionsContext(ext)) ?? {})
    }
  }

  #context(ext: AnyExtension): ExtensionContext<unknown, unknown> {
    const editor = this.#editor
    const storage = this.storage
    return {
      name: ext.name,
      options: ext.options,
      get storage() {
        return storage[ext.name]
      },
      editor,
    }
  }

  get markdownSyntax(): MarkdownExtension[] {
    return this.extensions.flatMap(ext => {
      return ext.field('addMarkdownSyntax')?.(optionsContext(ext)) ?? []
    })
  }

  get codeLanguages(): LanguageDescription[] {
    return this.extensions.flatMap(ext => {
      return ext.field('addCodeLanguages')?.(optionsContext(ext)) ?? []
    })
  }

  /** The first extension's Markdown for pasted HTML, or `null` when none converts it. */
  pasteHTML(html: string): string | null {
    for (const ext of this.extensions) {
      const md = ext.field('pasteHTML')?.(optionsContext(ext), html)
      if (md !== undefined && md !== null) return md
    }
    return null
  }

  /** Every feature's metadata; the highest-priority extension that describes a feature wins. */
  get meta(): Map<string, ExtensionMeta> {
    const out = new Map<string, ExtensionMeta>()
    for (const ext of this.extensions) {
      const described = ext.field('addMeta')?.(optionsContext(ext)) ?? {}
      for (const [name, meta] of Object.entries(described)) {
        if (!out.has(name)) out.set(name, meta)
      }
    }
    return out
  }

  get preview(): PreviewHandlers[] {
    return this.extensions.map(ext => {
      return ext.field('addPreview')?.(optionsContext(ext)) ?? {}
    })
  }

  /** Every feature's syntax node; the highest-priority extension that names a feature wins. */
  get syntaxNodes(): Map<string, SyntaxNodeSpec> {
    if (this.#syntaxNodes) return this.#syntaxNodes
    const out = new Map<string, SyntaxNodeSpec>()
    for (const ext of this.extensions) {
      const specs = ext.field('addSyntaxNodes')?.(optionsContext(ext)) ?? {}
      for (const [name, spec] of Object.entries(specs)) if (!out.has(name)) out.set(name, spec)
    }
    this.#syntaxNodes = out
    return out
  }

  /** Each extension's node view, on the syntax node named after it. */
  get nodeViews(): InstalledView[] {
    return this.extensions.flatMap(ext => {
      const renderer = ext.field('addNodeView')?.(optionsContext(ext))
      if (!renderer) return []
      const spec = this.syntaxNodes.get(ext.name)
      if (!spec) {
        throw new Error(
          `Folio: "${ext.name}" has addNodeView but no syntax node named "${ext.name}". A view draws its extension's own feature: define it with Node.create, or return { ${ext.name}: { node } } from addSyntaxNodes.`,
        )
      }
      return [{ feature: ext.name, spec, renderer, editor: this.#editor }]
    })
  }

  /** Every extension's global attributes, highest priority first. */
  get globalAttributes(): GlobalAttributes[] {
    return this.extensions.flatMap(ext => ext.field('addGlobalAttributes')?.(optionsContext(ext)) ?? [])
  }

  /** Every extension's DOM handlers, highest priority first. */
  get domHandlers(): DOMHandlers[] {
    return this.extensions.flatMap(ext => ext.field('addDOMHandlers')?.(this.#context(ext)) ?? [])
  }

  get isActive(): Map<string, IsActiveCheck> {
    const out = new Map<string, IsActiveCheck>()
    for (const ext of this.extensions) {
      const checks = ext.field('addIsActive')?.(optionsContext(ext)) ?? {}
      for (const [name, check] of Object.entries(checks)) if (!out.has(name)) out.set(name, check)
    }
    return out
  }

  /** The commands the installed extensions define; a command of an absent extension is missing. */
  get commands(): Partial<RawCommands> {
    const out: Partial<RawCommands> = {}
    // Lowest priority first, so a higher-priority extension's command of the same name wins.
    for (const ext of this.extensions.toReversed()) {
      Object.assign(out, ext.field('addCommands')?.(optionsContext(ext)))
    }
    return out
  }

  /** Keymaps and raw CodeMirror extensions, highest priority first. */
  get codeMirrorExtensions(): CodeMirrorExtension[] {
    return this.extensions.flatMap(ext => this.codeMirrorExtensionsOf(ext))
  }

  /** Every shortcut with `Mod`, as one keymap: what an inline editor runs. */
  get modifierShortcuts(): KeyBinding[] {
    return this.extensions.flatMap(ext =>
      Object.entries(ext.field('addKeyboardShortcuts')?.(this.#context(ext)) ?? {})
        .filter(([key]) => key.startsWith('Mod-'))
        .map(([key, run]) => ({ key, run: () => run({ editor: this.#editor }) })),
    )
  }

  /** One extension's keymap and raw CodeMirror extensions. */
  codeMirrorExtensionsOf(ext: AnyExtension): CodeMirrorExtension[] {
    if (!Object.hasOwn(this.storage, ext.name)) {
      this.storage[ext.name] = ext.field('addStorage')?.(optionsContext(ext)) ?? {}
    }
    const out: CodeMirrorExtension[] = []
    const ctx = this.#context(ext)
    const shortcuts = ext.field('addKeyboardShortcuts')?.(ctx)
    if (shortcuts) {
      const bindings = Object.entries(shortcuts).map(([key, run]) => ({
        key,
        run: () => run({ editor: this.#editor }),
      }))
      out.push(Prec.high(keymap.of(bindings)))
    }
    out.push(...(ext.field('addCodeMirrorExtensions')?.(ctx) ?? []))
    return out
  }

  /** Call one lifecycle hook on every extension, or only on the one named `only`. */
  emit<K extends LifecycleHook>(hook: K, payload: EditorEvents[HookEvent<K>], only?: string): void {
    for (const ext of this.extensions) {
      if (only !== undefined && ext.name !== only) continue
      // Every hook takes the payload of its own event, which the signature above ties to `hook`.
      const run: ConfigFn | undefined = ext.field(hook)
      run?.(this.#context(ext), payload)
    }
  }
}

type HookEvent<K extends string> = K extends `on${infer E}` ? Uncapitalize<E> & keyof EditorEvents : never
