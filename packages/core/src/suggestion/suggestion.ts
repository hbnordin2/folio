import { type Extension as CodeMirrorExtension, Prec } from '@codemirror/state'
import { EditorView, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import type { Editor } from '../editor/editor.ts'
import { focusState } from '../preview/focus-state.ts'

/**
 * Typed triggers such as `/`, `@` or `[[`, with a list of items to pick from. The contract matches
 * TipTap's Suggestion utility, so a TipTap suggestion UI ports with small changes.
 */

export interface SuggestionRange {
  readonly from: number
  readonly to: number
}

export interface SuggestionProps<Item> {
  readonly editor: Editor
  /** The trigger and query in the document, such as `/hea`. */
  readonly range: SuggestionRange
  /** What follows the trigger character. */
  readonly query: string
  readonly items: readonly Item[]
  /** Run the suggestion's `command` for `item`. */
  readonly command: (item: Item) => void
  /** Where to place a popup: the trigger's box on screen. */
  readonly clientRect: () => DOMRect | null
}

export interface SuggestionKeyDownProps {
  readonly event: KeyboardEvent
  readonly range: SuggestionRange
}

/** Your popup's lifecycle. Return `true` from `onKeyDown` to consume a key (arrows, Enter). */
export interface SuggestionRenderer<Item> {
  onStart?: (props: SuggestionProps<Item>) => void
  onUpdate?: (props: SuggestionProps<Item>) => void
  onKeyDown?: (props: SuggestionKeyDownProps) => boolean
  onExit?: (props: SuggestionProps<Item>) => void
}

export interface SuggestionOptions<Item> {
  readonly editor: Editor
  /** The trigger, such as `/`, `@` or `[[`. */
  readonly char: string
  /** Whether the query may contain spaces. */
  readonly allowSpaces?: boolean
  /** Characters that may come right before the trigger; `null` allows any. Start of line always does. */
  readonly allowedPrefixes?: readonly string[] | null
  /** Only at the start of a line. */
  readonly startOfLine?: boolean
  readonly items: (props: { query: string; editor: Editor }) => readonly Item[] | Promise<readonly Item[]>
  readonly command: (props: { editor: Editor; range: SuggestionRange; item: Item }) => void
  readonly render: () => SuggestionRenderer<Item>
  /** Return `false` to switch the suggestion off here, such as inside code. */
  readonly allow?: (props: { editor: Editor; range: SuggestionRange }) => boolean
}

const escapeRegExp = (s: string): string => s.replaceAll(/[.*+?^${}()|[\]\\]/g, char => `\\${char}`)

interface Match {
  readonly range: SuggestionRange
  readonly query: string
}

/** The trigger and query that end at the cursor, if any. */
export const findSuggestion = (
  text: string,
  cursorInLine: number,
  lineFrom: number,
  options: Pick<SuggestionOptions<unknown>, 'char' | 'allowSpaces' | 'allowedPrefixes' | 'startOfLine'>,
): Match | null => {
  const before = text.slice(0, cursorInLine)
  const query = options.allowSpaces === true ? String.raw`[^\n]*` : String.raw`\S*`
  const match = new RegExp(`${escapeRegExp(options.char)}(${query})$`).exec(before)
  if (match?.[1] === undefined) return null
  const start = match.index
  const prefix = before.slice(start - 1, start)
  if (options.startOfLine === true && before.slice(0, start).trim() !== '') return null
  const prefixes = options.allowedPrefixes === undefined ? [' '] : options.allowedPrefixes
  if (prefixes !== null && start > 0 && !prefixes.includes(prefix)) return null
  return { range: { from: lineFrom + start, to: lineFrom + cursorInLine }, query: match[1] }
}

/** Whether an update can start, move or end a suggestion. */
const mayMoveSuggestion = (u: ViewUpdate): boolean =>
  u.docChanged || u.selectionSet || u.focusChanged || u.transactions.length > 0

class SuggestionView<Item> {
  readonly #options: SuggestionOptions<Item>
  active: Match | null = null
  renderer: SuggestionRenderer<Item> | null = null
  items: readonly Item[] = []
  version = 0
  dismissedAt: number | null = null
  readonly view: EditorView
  /** CodeMirror calls this as the editor goes, so an open suggestion's renderer gets `onExit` and can remove its popup. */
  readonly destroy = (): void => {
    this.exit()
  }

  constructor(view: EditorView, options: SuggestionOptions<Item>) {
    this.view = view
    this.#options = options
  }

  props(match: Match): SuggestionProps<Item> {
    const view = this.view
    const options = this.#options
    return {
      editor: options.editor,
      range: match.range,
      query: match.query,
      items: this.items,
      command: item => {
        options.command({ editor: options.editor, range: match.range, item })
        this.exit()
      },
      clientRect: () => {
        const c = view.coordsAtPos(match.range.from, 1)
        return c ? new DOMRect(c.left, c.top, 0, c.bottom - c.top) : null
      },
    }
  }

  find(): Match | null {
    const options = this.#options
    const { state } = this.view
    const sel = state.selection.main
    if (!sel.empty || !state.field(focusState)) return null
    const line = state.doc.lineAt(sel.head)
    const match = findSuggestion(line.text, sel.head - line.from, line.from, options)
    if (!match || match.range.from === this.dismissedAt) return null
    if (options.allow && !options.allow({ editor: options.editor, range: match.range })) return null
    return match
  }

  update(u: ViewUpdate): void {
    if (!mayMoveSuggestion(u)) return
    const options = this.#options
    const match = this.find()
    if (!match) {
      if (this.active) this.exit()
      if (this.dismissedAt !== null && u.docChanged) this.dismissedAt = null
      return
    }
    const starting = !this.active || this.active.range.from !== match.range.from
    if (starting && this.active) this.exit()
    this.active = match
    const version = ++this.version
    void Promise.resolve(options.items({ query: match.query, editor: options.editor })).then(items => {
      if (version !== this.version || !this.active) return
      this.items = items
      if (starting || !this.renderer) {
        this.renderer = options.render()
        this.renderer.onStart?.(this.props(match))
      } else {
        this.renderer.onUpdate?.(this.props(match))
      }
    })
  }

  keydown(event: KeyboardEvent): boolean {
    if (!this.active || !this.renderer) return false
    if (event.key === 'Escape') {
      this.dismissedAt = this.active.range.from
      this.exit()
      return true
    }
    return this.renderer.onKeyDown?.({ event, range: this.active.range }) ?? false
  }

  exit(): void {
    const active = this.active
    const renderer = this.renderer
    this.active = null
    this.renderer = null
    this.version++
    if (active && renderer) renderer.onExit?.(this.props(active))
  }
}

/** A CodeMirror extension that runs one suggestion. Use it from an extension's `addCodeMirrorExtensions`. */
export const Suggestion = <Item>(options: SuggestionOptions<Item>): CodeMirrorExtension => {
  const plugin = ViewPlugin.define(view => new SuggestionView(view, options))
  return [
    plugin,
    Prec.highest(
      EditorView.domEventHandlers({
        keydown(event, view) {
          return view.plugin(plugin)?.keydown(event) ?? false
        },
      }),
    ),
  ]
}
