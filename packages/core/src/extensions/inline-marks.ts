import type { HTMLAttributes } from '../editor/types.ts'
import { Extension, type OptionsContext } from '../extension/extension.ts'
import { isInside } from '../helpers/syntax.ts'
import { toggleWrap } from '../helpers/text-commands.ts'
import { mergeAttributes, type PreviewHandlers } from '../preview/preview-context.ts'
import { highlightSyntax } from '../syntax/highlight.ts'

export interface MarkOptions {
  /** Merged onto the element Folio draws for this mark. */
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    bold: { toggleBold: () => ReturnType }
    italic: { toggleItalic: () => ReturnType }
    strike: { toggleStrike: () => ReturnType }
    code: { toggleCode: () => ReturnType }
    highlight: { toggleHighlight: () => ReturnType }
  }
}

/**
 * The preview of a mark that draws its `node` with `className` and leaves the `delimiter` nodes
 * to `inlineMark`.
 */
const markPreview = (node: string, className: string, delimiter: string) =>
  function addPreview(this: OptionsContext<MarkOptions>): PreviewHandlers {
    const attrs = mergeAttributes({ class: className }, this.options.HTMLAttributes)
    return {
      [node]: ctx => {
        ctx.inlineMark(attrs, delimiter)
      },
    }
  }

/** `**bold**`. Mod-B. */
export const Bold: Extension<MarkOptions> = Extension.create<MarkOptions>({
  name: 'bold',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview: markPreview('StrongEmphasis', 'folio-strong', 'EmphasisMark'),
  addIsActive: () => ({ bold: ({ editor }) => isInside(editor.state, 'StrongEmphasis') }),
  addCommands: () => ({ toggleBold: () => props => toggleWrap(props, '**') }),
  addKeyboardShortcuts: () => ({ 'Mod-b': ({ editor }) => editor.commands.toggleBold() }),
})

/** `*italic*`. Mod-I. */
export const Italic: Extension<MarkOptions> = Extension.create<MarkOptions>({
  name: 'italic',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview: markPreview('Emphasis', 'folio-em', 'EmphasisMark'),
  addIsActive: () => ({ italic: ({ editor }) => isInside(editor.state, 'Emphasis') }),
  addCommands: () => ({ toggleItalic: () => props => toggleWrap(props, '*') }),
  addKeyboardShortcuts: () => ({ 'Mod-i': ({ editor }) => editor.commands.toggleItalic() }),
})

/** `~~strike~~` (GFM). Mod-Shift-X. */
export const Strike: Extension<MarkOptions> = Extension.create<MarkOptions>({
  name: 'strike',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview: markPreview('Strikethrough', 'folio-strike', 'StrikethroughMark'),
  addIsActive: () => ({ strike: ({ editor }) => isInside(editor.state, 'Strikethrough') }),
  addCommands: () => ({ toggleStrike: () => props => toggleWrap(props, '~~') }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-x': ({ editor }) => editor.commands.toggleStrike() }),
})

/** `` `code` ``. Mod-E. */
export const Code: Extension<MarkOptions> = Extension.create<MarkOptions>({
  name: 'code',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const attrs = mergeAttributes({ class: 'folio-code' }, this.options.HTMLAttributes)
    return {
      InlineCode: ctx => {
        ctx.inlineMark(attrs, 'CodeMark')
        ctx.skipChildren()
      },
    }
  },
  addIsActive: () => ({ code: ({ editor }) => isInside(editor.state, 'InlineCode') }),
  addCommands: () => ({ toggleCode: () => props => toggleWrap(props, '`') }),
  addKeyboardShortcuts: () => ({ 'Mod-e': ({ editor }) => editor.commands.toggleCode() }),
})

/** `==highlight==`. Mod-Shift-H. */
export const Highlight: Extension<MarkOptions> = Extension.create<MarkOptions>({
  name: 'highlight',
  addOptions: () => ({ HTMLAttributes: {} }),
  addMarkdownSyntax: () => [highlightSyntax],
  addPreview: markPreview('Highlight', 'folio-highlight', 'HighlightMark'),
  addIsActive: () => ({ highlight: ({ editor }) => isInside(editor.state, 'Highlight') }),
  addCommands: () => ({ toggleHighlight: () => props => toggleWrap(props, '==') }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-h': ({ editor }) => editor.commands.toggleHighlight() }),
})
