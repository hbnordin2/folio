import { type LanguageDescription, syntaxHighlighting } from '@codemirror/language'
import { WidgetType } from '@codemirror/view'
import { classHighlighter } from '@lezer/highlight'
import type { HTMLAttributes } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { isInside } from '../helpers/syntax.ts'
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

class LanguageLabel extends WidgetType {
  readonly language: string
  constructor(language: string) {
    super()
    this.language = language
  }
  override eq(other: LanguageLabel): boolean {
    return other.language === this.language
  }
  toDOM(): HTMLElement {
    const el = document.createElement('span')
    el.className = 'folio-codeblock-language'
    el.textContent = this.language
    return el
  }
}

/** Fenced code blocks. The fences hide until the cursor enters the block. Mod-Alt-C. */
export const CodeBlock: Extension<CodeBlockOptions> = Extension.create<CodeBlockOptions>({
  name: 'codeBlock',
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
        for (let n = first.number; n <= last.number; n++) {
          const line = doc.line(n)
          const classes = ['folio-codeblock']
          if (n === first.number) classes.push('folio-codeblock-start')
          if (n === last.number) classes.push('folio-codeblock-end')
          ctx.lines(line.from, line.from, mergeAttributes({ class: classes.join(' ') }, base))
        }
        if (ctx.touched) {
          for (const mark of ctx.children('CodeMark')) ctx.mark(mark.from, mark.to, { class: 'folio-syntax' })
          return
        }
        const info = ctx.children('CodeInfo')[0]
        ctx.replace(first.from, first.to, new LanguageLabel(info ? ctx.sliceDoc(info.from, info.to) : ''))
        // An unclosed fence runs to the end of the document and has no closing line to hide.
        if (ctx.children('CodeMark').length > 1 && last.number > first.number) ctx.hide(last.from, last.to)
      },
    }
  },
  addIsActive: () => ({ codeBlock: ({ editor }) => isInside(editor.state, 'FencedCode') }),
  addCommands: () => ({
    setCodeBlock:
      (attributes = {}) =>
      ({ state, dispatch }) => {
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
  addKeyboardShortcuts: () => ({ 'Mod-Alt-c': ({ editor }) => editor.commands.setCodeBlock() }),
})
