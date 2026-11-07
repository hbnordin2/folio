import { Mark } from '../definition/mark.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'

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

const addOptions = (): MarkOptions => ({ HTMLAttributes: {} })

/** `**bold**`. Mod-B. */
export const Bold: Extension<MarkOptions> = Mark.create<MarkOptions>({
  name: 'bold',
  syntax: { delimiter: '**', node: 'StrongEmphasis', markNode: 'EmphasisMark' },
  className: 'folio-strong',
  shortcut: 'Mod-b',
  meta: { icon: 'bold' },
  addOptions,
})

/** `*italic*`. Mod-I. */
export const Italic: Extension<MarkOptions> = Mark.create<MarkOptions>({
  name: 'italic',
  syntax: { delimiter: '*', node: 'Emphasis', markNode: 'EmphasisMark' },
  className: 'folio-em',
  shortcut: 'Mod-i',
  meta: { icon: 'italic' },
  addOptions,
})

/** `~~strike~~` (GFM). Mod-Shift-X. */
export const Strike: Extension<MarkOptions> = Mark.create<MarkOptions>({
  name: 'strike',
  syntax: { delimiter: '~~', node: 'Strikethrough' },
  shortcut: 'Mod-Shift-x',
  meta: { label: 'Strikethrough', icon: 'strikethrough' },
  addOptions,
})

/** `` `code` ``. Mod-E. */
export const Code: Extension<MarkOptions> = Mark.create<MarkOptions>({
  name: 'code',
  syntax: { delimiter: '`', node: 'InlineCode', markNode: 'CodeMark', atomic: true },
  shortcut: 'Mod-e',
  meta: { icon: 'code' },
  addOptions,
})

/** `==highlight==`. Mod-Shift-H. */
export const Highlight: Extension<MarkOptions> = Mark.create<MarkOptions>({
  name: 'highlight',
  syntax: { delimiter: '==' },
  shortcut: 'Mod-Shift-h',
  meta: { icon: 'highlighter' },
  addOptions,
})
