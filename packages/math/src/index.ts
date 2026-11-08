import { type EditorView, ViewPlugin, WidgetType } from '@codemirror/view'
import { Extension, insertBlock, isInside } from '@folio-editor/core'
import { tags } from '@lezer/highlight'
import type { MarkdownConfig } from '@lezer/markdown'
import katex from 'katex'

const SPACE = 32
const TAB = 9
const NEWLINE = 10
// Lezer reports -1 past the end of the input, which counts as a boundary like whitespace.
const END_OF_INPUT = -1
const DIGIT_0 = 48
const DIGIT_9 = 57
const DOLLAR = 36
const BACKSLASH = 92
const DELIMITERS = new Set([SPACE, TAB, NEWLINE, END_OF_INPUT])
/** `$$` plus the newline after it: where the cursor lands inside a clicked block. */
const BLOCK_BODY_OFFSET = 3

const isDigit = (ch: number): boolean => ch >= DIGIT_0 && ch <= DIGIT_9

/**
 * `$x^2$` inline math, with Pandoc's rule: no space just inside the dollars, and no digit right
 * after the closing one, so "$5 and $10" stays text.
 */
export const inlineMathSyntax: MarkdownConfig = {
  defineNodes: [
    { name: 'InlineMath', style: tags.special(tags.content) },
    { name: 'InlineMathMark', style: tags.processingInstruction },
  ],
  parseInline: [
    {
      name: 'InlineMath',
      parse(cx, next, pos) {
        if (next !== DOLLAR || cx.char(pos + 1) === DOLLAR || DELIMITERS.has(cx.char(pos + 1))) return -1
        for (let i = pos + 1; i < cx.end; i++) {
          const ch = cx.char(i)
          if (ch === BACKSLASH) {
            i++
            continue
          }
          if (ch !== DOLLAR) continue
          if (DELIMITERS.has(cx.char(i - 1)) || isDigit(cx.char(i + 1))) return -1
          return cx.addElement(
            cx.elt('InlineMath', pos, i + 1, [
              cx.elt('InlineMathMark', pos, pos + 1),
              cx.elt('InlineMathMark', i, i + 1),
            ]),
          )
        }
        return -1
      },
      before: 'Emphasis',
    },
  ],
}

/** `$$ … $$` display math on its own lines, or `$$x$$` on one line. */
export const blockMathSyntax: MarkdownConfig = {
  defineNodes: [
    { name: 'BlockMath', block: true, style: tags.special(tags.content) },
    { name: 'BlockMathMark', style: tags.processingInstruction },
  ],
  parseBlock: [
    {
      name: 'BlockMath',
      parse(cx, line) {
        if (line.next !== DOLLAR || line.text.codePointAt(line.pos + 1) !== DOLLAR) return false
        const start = cx.lineStart + line.pos
        const marks = [cx.elt('BlockMathMark', start, start + 2)]
        const rest = line.text.slice(line.pos + 2)
        let end = cx.lineStart + line.text.length
        if (/\$\$\s*$/.test(rest) && rest.trim().length > 2) {
          const close = cx.lineStart + line.text.lastIndexOf('$$')
          marks.push(cx.elt('BlockMathMark', close, close + 2))
          cx.nextLine()
          cx.addElement(cx.elt('BlockMath', start, end, marks))
          return true
        }
        while (cx.nextLine()) {
          end = cx.lineStart + line.text.length
          if (/^\s*\$\$\s*$/.test(line.text)) {
            const at = cx.lineStart + line.text.indexOf('$$')
            marks.push(cx.elt('BlockMathMark', at, at + 2))
            cx.nextLine()
            break
          }
        }
        cx.addElement(cx.elt('BlockMath', start, end, marks))
        return true
      },
      before: 'FencedCode',
    },
  ],
}

const errorText = (tex: string, error: unknown): string => {
  if (tex.trim() === '') return 'Empty equation'
  const message = error instanceof Error ? error.message : String(error)
  return message.replace(/^KaTeX parse error: /, '')
}

const render = (tex: string, displayMode: boolean, options: katex.KatexOptions, tag: 'span' | 'div'): HTMLElement => {
  const el = document.createElement(tag)
  try {
    katex.render(tex, el, { ...options, displayMode, throwOnError: true })
  } catch (error) {
    el.classList.add('folio-math-error')
    el.textContent = errorText(tex, error)
  }
  return el
}

class InlineMathWidget extends WidgetType {
  readonly tex: string
  readonly options: katex.KatexOptions

  constructor(tex: string, options: katex.KatexOptions) {
    super()
    this.tex = tex
    this.options = options
  }
  override eq(other: InlineMathWidget): boolean {
    return other.tex === this.tex
  }
  toDOM(): HTMLElement {
    const el = render(this.tex, false, this.options, 'span')
    el.classList.add('folio-math-inline')
    return el
  }
  // Clicks reach the editor, so they place the cursor in the source and reveal it.
  override ignoreEvent(): boolean {
    return false
  }
}

/** Rendered `$$…$$`. Clicking it moves the cursor inside, which shows the source. */
class BlockMathWidget extends WidgetType {
  readonly tex: string
  readonly preview: boolean
  readonly options: katex.KatexOptions

  constructor(tex: string, preview: boolean, options: katex.KatexOptions) {
    super()
    this.tex = tex
    this.preview = preview
    this.options = options
  }
  override eq(other: BlockMathWidget): boolean {
    return other.tex === this.tex && other.preview === this.preview
  }
  toDOM(view: EditorView): HTMLElement {
    const el = render(this.tex, true, this.options, 'div')
    el.classList.add('folio-math-block')
    if (this.preview) el.classList.add('folio-math-preview')
    if (!this.preview) {
      el.addEventListener('mousedown', event => {
        event.preventDefault()
        const pos = view.posAtDOM(el)
        view.focus()
        view.dispatch({ selection: { anchor: Math.min(view.state.doc.length, pos + BLOCK_BODY_OFFSET) } })
      })
    }
    return el
  }
}

export interface MathOptions {
  /** Passed to KaTeX, such as `{ macros: { '\\RR': '\\mathbb{R}' } }`. */
  readonly katex: katex.KatexOptions
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    math: {
      /** Insert `$$…$$` on its own lines, with the cursor inside. */
      insertBlockMath: (attributes?: { latex?: string }) => ReturnType
      /** Wrap the selection in `$…$`, or insert `$x$`. */
      insertInlineMath: (attributes?: { latex?: string }) => ReturnType
    }
  }
}

/** `$inline$` and `$$display$$` math, rendered with KaTeX unless the cursor is inside. */
export const Mathematics: Extension<MathOptions> = Extension.create<MathOptions>({
  name: 'mathematics',
  addMeta: () => ({ mathematics: { label: 'Math', icon: 'sigma', group: 'Insert' } }),
  addOptions: () => ({ katex: {} }),
  addMarkdownSyntax: () => [inlineMathSyntax, blockMathSyntax],
  addPreview() {
    const options = this.options.katex
    return {
      InlineMath: ctx => {
        ctx.skipChildren()
        if (ctx.touched) ctx.mark(ctx.from, ctx.to, { class: 'folio-math-source-inline' })
        else ctx.replace(ctx.from, ctx.to, new InlineMathWidget(ctx.sliceDoc(ctx.from + 1, ctx.to - 1), options))
      },
      BlockMath: {
        block: true,
        handle: ctx => {
          ctx.skipChildren()
          const tex = ctx.text
            .replace(/^\s*\$\$/, '')
            .replace(/\$\$\s*$/, '')
            .trim()
          if (ctx.touched) {
            ctx.lines(ctx.from, ctx.to, { class: 'folio-math-source' })
            ctx.widget(ctx.state.doc.lineAt(ctx.to).to, new BlockMathWidget(tex, true, options), {
              side: 1,
              block: true,
            })
          } else {
            ctx.replace(ctx.from, ctx.to, new BlockMathWidget(tex, false, options), { block: true })
          }
        },
      },
    }
  },
  // Document mode never shows the TeX; a click on drawn math opens its block's source to edit.
  // A native listener, because CodeMirror leaves events inside widgets alone.
  addCodeMirrorExtensions() {
    const { editor } = this
    return [
      ViewPlugin.define(view => {
        const open = (event: MouseEvent): void => {
          if (editor.mode !== 'document' || !(event.target instanceof Element)) return
          const math = event.target.closest('.folio-math-inline, .folio-math-block')
          if (!math) return
          event.preventDefault()
          view.focus()
          view.dispatch({ selection: { anchor: view.posAtDOM(math) } })
          editor.commands.revealBlock()
        }
        view.contentDOM.addEventListener('mousedown', open)
        return {
          destroy: () => {
            view.contentDOM.removeEventListener('mousedown', open)
          },
        }
      }),
    ]
  },
  addIsActive: () => ({
    mathematics: ({ editor }) => isInside(editor.state, /^(InlineMath|BlockMath)$/),
  }),
  addCommands: () => ({
    insertBlockMath:
      ({ latex = '' } = {}) =>
      props =>
        insertBlock(props, `$$\n${latex}\n$$`, BLOCK_BODY_OFFSET + latex.length),
    insertInlineMath:
      ({ latex } = {}) =>
      ({ state, dispatch }) => {
        const sel = state.selection.main
        const selected = state.sliceDoc(sel.from, sel.to)
        const body = latex ?? (selected === '' ? 'x' : selected)
        dispatch?.({
          changes: { from: sel.from, to: sel.to, insert: `$${body}$` },
          selection: { anchor: sel.from + 1, head: sel.from + 1 + body.length },
          userEvent: 'input.format',
        })
        return true
      },
  }),
})
