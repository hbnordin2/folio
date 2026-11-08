import { type LanguageDescription, syntaxHighlighting } from '@codemirror/language'
import { WidgetType } from '@codemirror/view'
import { classHighlighter } from '@lezer/highlight'
import { Node } from '../definition/node.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'
import type { Field } from '../extension/fields.ts'
import { inTable } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'

export interface CodeBlockOptions {
  /**
   * Languages to highlight inside fences, by the name after the backticks. Pass
   * `languages` from `@codemirror/language-data` for every common language, loaded on demand.
   */
  readonly languages: readonly LanguageDescription[]
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    codeBlock: {
      /** Wrap the selected lines in a fence, or insert an empty fenced block. */
      setCodeBlock: (attributes?: { language?: string }) => ReturnType
    }
  }
}

/** The fence line's pill: the language, and a button that copies the code. */
class FencePill extends WidgetType {
  readonly language: string
  readonly code: string
  constructor(language: string, code: string) {
    super()
    this.language = language
    this.code = code
  }
  override eq(other: FencePill): boolean {
    return other.language === this.language && other.code === this.code
  }
  toDOM(): HTMLElement {
    const pill = document.createElement('span')
    pill.className = 'folio-codeblock-pill'
    const copy = document.createElement('button')
    copy.type = 'button'
    copy.className = 'folio-codeblock-copy'
    copy.textContent = 'Copy'
    copy.setAttribute('aria-label', 'Copy code')
    copy.addEventListener('mousedown', event => {
      event.preventDefault()
      void navigator.clipboard.writeText(this.code).then(() => {
        copy.textContent = 'Copied'
        copy.dataset['state'] = 'done'
      })
    })
    pill.append(copy)
    // The language sits at the edge; the copy button, shown on hover, sits before it.
    if (this.language !== '') {
      const language = document.createElement('span')
      language.className = 'folio-codeblock-language'
      language.textContent = this.language
      pill.append(language)
    }
    return pill
  }
  // The copy button handles its own clicks; the editor leaves them alone.
  override ignoreEvent(): boolean {
    return true
  }
}

const CODE_BLOCK_SHORTCUT = 'Mod-Alt-c'

/** The classes of line `n` of a block whose fences are lines `first` and, when `closed`, `last`. */
const lineClass = (n: number, first: number, last: number, closed: boolean): string => {
  const classes = ['folio-codeblock']
  if (n === first) classes.push('folio-codeblock-start', 'folio-codeblock-fence')
  if (n === last) classes.push('folio-codeblock-end')
  if (closed && n === last) classes.push('folio-codeblock-fence')
  return classes.join(' ')
}

/** Fenced code blocks. The fences hide until the cursor enters the block. Mod-Alt-C. */
/** The info string after the opening fence. Writing it adds one when the fence has none. */
const languageField: Field = {
  read: ({ node, state }) => {
    const info = node.getChild('CodeInfo')
    return info && state.sliceDoc(info.from, info.to)
  },
  write: ({ node }, value) => {
    const text = value === null ? '' : String(value)
    const info = node.getChild('CodeInfo')
    if (info) return [{ from: info.from, to: info.to, insert: text }]
    const fence = node.getChild('CodeMark')
    return fence ? [{ from: fence.to, insert: text }] : null
  },
}

export const CodeBlock: Extension<CodeBlockOptions> = Node.create<CodeBlockOptions>({
  name: 'codeBlock',
  syntax: { node: 'FencedCode' },
  fields: { language: languageField },
  addMeta: () => ({
    codeBlock: { label: 'Code block', icon: 'square-code', shortcut: CODE_BLOCK_SHORTCUT, group: 'Blocks' },
  }),
  addOptions: () => ({ languages: [], HTMLAttributes: {} }),
  // Tokens get `tok-*` classes; style.css colours them inside code blocks only, from `--folio-code-*`.
  addCodeMirrorExtensions: () => [syntaxHighlighting(classHighlighter)],
  addCodeLanguages: function () {
    return this.options.languages
  },
  addPreview() {
    const base = this.options.HTMLAttributes
    return {
      FencedCode: ctx => {
        ctx.skipChildren()
        const doc = ctx.state.doc
        const first = doc.lineAt(ctx.from)
        const last = doc.lineAt(ctx.to)
        // An unclosed fence runs to the end of the document and has no closing fence line.
        const closed = ctx.children('CodeMark').length > 1 && last.number > first.number
        for (let n = first.number; n <= last.number; n++) {
          ctx.lines(
            doc.line(n).from,
            doc.line(n).from,
            mergeAttributes({ class: lineClass(n, first.number, last.number, closed) }, base),
          )
        }
        if (ctx.touched) {
          for (const mark of ctx.children('CodeMark')) ctx.mark(mark.from, mark.to, { class: 'folio-syntax' })
          return
        }
        const info = ctx.children('CodeInfo')[0]
        const codeEnd = closed ? last.from - 1 : last.to
        const code = first.to < codeEnd ? ctx.sliceDoc(first.to + 1, codeEnd) : ''
        ctx.replace(first.from, first.to, new FencePill(info ? ctx.sliceDoc(info.from, info.to) : '', code))
        if (closed) ctx.hide(last.from, last.to)
      },
    }
  },
  addCommands: () => ({
    setCodeBlock:
      (attributes = {}) =>
      ({ state, dispatch }) => {
        if (inTable(state)) return false
        const sel = state.selection.main
        const a = state.doc.lineAt(sel.from)
        const b = state.doc.lineAt(sel.to)
        const body = sel.empty && a.text.trim() === '' ? '' : state.sliceDoc(a.from, b.to)
        const open = `\`\`\`${attributes.language ?? ''}\n`
        dispatch?.({
          changes: { from: a.from, to: b.to, insert: `${open}${body}\n\`\`\`` },
          selection: { anchor: a.from + open.length + body.length },
          userEvent: 'input.format',
        })
        return true
      },
  }),
  addKeyboardShortcuts: () => ({ [CODE_BLOCK_SHORTCUT]: ({ editor }) => editor.commands.setCodeBlock() }),
})
