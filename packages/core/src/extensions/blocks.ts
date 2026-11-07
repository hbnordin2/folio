import type { HTMLAttributes } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { ancestorAt, isInside } from '../helpers/syntax.ts'
import { insertBlock, setLinePrefix } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'
import { SpanWidget } from '../preview/span-widget.ts'

export interface BlockOptions {
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    blockquote: { toggleBlockquote: () => ReturnType }
    horizontalRule: { setHorizontalRule: () => ReturnType }
  }
}

/** `> quote`. Mod-Shift-B. */
export const Blockquote: Extension<BlockOptions> = Extension.create<BlockOptions>({
  name: 'blockquote',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const attrs = mergeAttributes({ class: 'folio-blockquote' }, this.options.HTMLAttributes)
    return {
      Blockquote: ctx => {
        ctx.lines(ctx.from, ctx.to, attrs)
      },
      QuoteMark: ctx => {
        // A `>` belongs to the innermost quote around it; a callout's own marks are its handler's.
        if (ancestorAt(ctx.state, ctx.from, /^(Blockquote|Callout)$/, 1)?.name !== 'Blockquote') return
        if (ctx.lineTouched(ctx.from)) ctx.mark(ctx.from, ctx.to, { class: 'folio-syntax' })
        else ctx.hide(ctx.from, ctx.to, true)
      },
    }
  },
  addIsActive: () => ({ blockquote: ({ editor }) => isInside(editor.state, 'Blockquote') }),
  addCommands: () => ({ toggleBlockquote: () => props => setLinePrefix(props, '> ', true) }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-b': ({ editor }) => editor.commands.toggleBlockquote() }),
})

const RULE = '---\n'

/** `---`, drawn as a line unless the cursor is on it. */
export const HorizontalRule: Extension<BlockOptions> = Extension.create<BlockOptions>({
  name: 'horizontalRule',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const widget = new SpanWidget({
      ...mergeAttributes({ class: 'folio-hr' }, this.options.HTMLAttributes),
      role: 'separator',
    })
    return {
      HorizontalRule: ctx => {
        if (!ctx.lineTouched(ctx.from)) ctx.replace(ctx.from, ctx.to, widget)
      },
    }
  },
  addCommands: () => ({ setHorizontalRule: () => props => insertBlock(props, RULE, RULE.length) }),
})

/** Hides the backslash of an escape such as `\*` unless the cursor touches it. */
export const Escape: Extension = Extension.create({
  name: 'escape',
  addPreview: () => ({
    Escape: ctx => {
      if (!ctx.touched) ctx.hide(ctx.from, ctx.from + 1)
    },
  }),
})

export interface RawHtmlOptions {
  /**
   * Raw HTML is outside Folio's dialect. `'flag'` marks it so the writer sees it will not render,
   * `'plain'` shows it as ordinary text.
   */
  readonly display: 'flag' | 'plain'
}

/** How raw HTML in the Markdown looks. It never renders as HTML. */
export const RawHtml: Extension<RawHtmlOptions> = Extension.create<RawHtmlOptions>({
  name: 'rawHtml',
  addOptions: () => ({ display: 'flag' }),
  addPreview() {
    if (this.options.display === 'plain') return {}
    const flag = { class: 'folio-html', title: 'Raw HTML is not part of the Markdown dialect, so it does not render.' }
    return {
      HTMLTag: ctx => {
        ctx.mark(ctx.from, ctx.to, flag)
      },
      HTMLBlock: ctx => {
        ctx.mark(ctx.from, ctx.to, flag)
        ctx.skipChildren()
      },
    }
  },
})
