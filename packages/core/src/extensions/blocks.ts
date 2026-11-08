import { Node } from '../definition/node.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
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

/** Every `>` at the start of a line, with the spaces around it. */
const QUOTE_PREFIX = /^(?:[ \t]*>[ \t]?)+/

/** `> quote`. Mod-Shift-B. */
export const Blockquote: Extension<BlockOptions> = Node.create<BlockOptions>({
  name: 'blockquote',
  syntax: { prefix: '> ', node: 'Blockquote', markNode: 'QuoteMark' },
  shortcut: 'Mod-Shift-b',
  meta: { label: 'Quote', icon: 'text-quote', group: 'Blocks' },
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const attrs = mergeAttributes({ class: 'folio-blockquote' }, this.options.HTMLAttributes)
    return {
      Blockquote: ctx => {
        // The outermost quote lays out every line, including nested quotes' `> > `, as one prefix.
        for (let up = ctx.node.parent; up; up = up.parent) if (up.name === 'Blockquote' || up.name === 'Callout') return
        const doc = ctx.state.doc
        for (let n = doc.lineAt(ctx.from).number; n <= doc.lineAt(ctx.to).number; n++) {
          const line = doc.line(n)
          ctx.lines(line.from, line.from, attrs)
          const prefix = QUOTE_PREFIX.exec(line.text)?.[0].length ?? 0
          if (prefix === 0) continue
          // Shown, the `>` hangs in the gutter left of the bar, so the quoted text never moves.
          if (ctx.lineTouched(line.from))
            ctx.mark(line.from, line.from + prefix, { class: 'folio-syntax folio-gutter' })
          else ctx.hide(line.from, line.from + prefix)
        }
      },
    }
  },
  // A quote replaces another block marker on the line rather than nesting it.
  addCommands: () => ({ toggleBlockquote: () => props => setLinePrefix(props, '> ', true) }),
})

const RULE = '---\n'

/** `---`, drawn as a line unless the cursor is on it. */
export const HorizontalRule: Extension<BlockOptions> = Extension.create<BlockOptions>({
  name: 'horizontalRule',
  addMeta: () => ({ horizontalRule: { label: 'Divider', icon: 'minus', group: 'Insert' } }),
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const widget = new SpanWidget({
      ...mergeAttributes({ class: 'folio-hr' }, this.options.HTMLAttributes),
      role: 'separator',
    })
    return {
      HorizontalRule: ctx => {
        ctx.lines(ctx.from, ctx.from, { class: 'folio-hr-line' })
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
    // A hard line break written as a backslash at the line's end.
    HardBreak: ctx => {
      if (!ctx.touched && ctx.text.startsWith('\\')) ctx.hide(ctx.from, ctx.from + 1)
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
