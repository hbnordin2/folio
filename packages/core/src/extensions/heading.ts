import type { HTMLAttributes } from '../editor/types.ts'
import { Extension, type ExtensionMeta, type KeyboardShortcut } from '../extension/extension.ts'
import { linePrefix, setLinePrefix } from '../helpers/text-commands.ts'
import { mergeAttributes, type PreviewContext, type PreviewHandlers } from '../preview/preview-context.ts'

// Keyed by tag name so the six levels are named values rather than bare numbers.
const HEADING_LEVELS = { h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const

export type HeadingLevel = (typeof HEADING_LEVELS)[keyof typeof HEADING_LEVELS]

export interface HeadingOptions {
  /** The levels the commands and shortcuts offer. Every level still renders. */
  readonly levels: readonly HeadingLevel[]
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    heading: {
      setHeading: (attributes: { level: HeadingLevel }) => ReturnType
      toggleHeading: (attributes: { level: HeadingLevel }) => ReturnType
      /** Remove the block marker from the selected lines. */
      setParagraph: () => ReturnType
    }
  }
}

/** `to`, or one past it when a space follows: the marker and its separating space. */
const withSpace = (ctx: PreviewContext, to: number): number => (ctx.sliceDoc(to, to + 1) === ' ' ? to + 1 : to)

/** The shortcut for each level, declared once for both the keymap and the metadata. */
const headingShortcut = (level: HeadingLevel): string => `Mod-Alt-${String(level)}`
const PARAGRAPH_SHORTCUT = 'Mod-Alt-0'

const LEVELS: readonly HeadingLevel[] = Object.values(HEADING_LEVELS)

/** `# Heading` (ATX) and underlined (setext) headings. Mod-Alt-1…6; Mod-Alt-0 for text. */
export const Heading: Extension<HeadingOptions> = Extension.create<HeadingOptions>({
  name: 'heading',
  addOptions: () => ({ levels: LEVELS, HTMLAttributes: {} }),
  addPreview() {
    const handlers: Record<string, PreviewHandlers[string]> = {}
    for (const level of LEVELS) {
      const n = String(level)
      const attrs = mergeAttributes({ class: `folio-heading folio-heading-${n}` }, this.options.HTMLAttributes)
      handlers[`ATXHeading${n}`] = ctx => {
        ctx.lines(ctx.from, ctx.from, attrs)
        const hide = !ctx.lineTouched(ctx.from)
        for (const mark of ctx.children('HeaderMark')) {
          // The opening `##` hangs in the gutter when shown, so the heading text never moves.
          const opening = mark.from === ctx.from
          if (hide) ctx.hide(mark.from, mark.to, true)
          else if (opening) ctx.mark(mark.from, withSpace(ctx, mark.to), { class: 'folio-syntax folio-gutter' })
          else ctx.mark(mark.from, mark.to, { class: 'folio-syntax' })
        }
      }
    }
    for (const level of [1, 2] as const) {
      const n = String(level)
      const attrs = mergeAttributes({ class: `folio-heading folio-heading-${n}` }, this.options.HTMLAttributes)
      handlers[`SetextHeading${n}`] = ctx => {
        const underline = ctx.children('HeaderMark')[0]
        ctx.lines(ctx.from, underline ? underline.from - 1 : ctx.to, attrs)
        if (underline) {
          if (ctx.touched) ctx.mark(underline.from, underline.to, { class: 'folio-syntax' })
          else ctx.lines(underline.from, underline.to, { class: 'folio-setext-underline' })
        }
      }
    }
    return handlers
  },
  addIsActive: () => ({
    heading: ({ editor, attributes }) => {
      const prefix = linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)
      const level = /^(#{1,6}) $/.exec(prefix)?.[1]?.length
      if (level === undefined) return false
      return attributes['level'] === undefined || attributes['level'] === level
    },
    paragraph: ({ editor }) => linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text) === '',
  }),
  addCommands: () => ({
    setHeading:
      ({ level }) =>
      props =>
        setLinePrefix(props, `${'#'.repeat(level)} `),
    toggleHeading:
      ({ level }) =>
      props =>
        setLinePrefix(props, `${'#'.repeat(level)} `, true),
    setParagraph: () => props => setLinePrefix(props, ''),
  }),
  addMeta() {
    const meta: Record<string, ExtensionMeta> = {
      paragraph: { label: 'Text', icon: 'pilcrow', shortcut: PARAGRAPH_SHORTCUT, group: 'Text' },
    }
    for (const level of this.options.levels) {
      const n = String(level)
      meta[`heading${n}`] = {
        label: `Heading ${n}`,
        icon: `heading-${n}`,
        shortcut: headingShortcut(level),
        group: 'Text',
      }
    }
    return meta
  },
  addKeyboardShortcuts() {
    const shortcuts: Record<string, KeyboardShortcut> = {
      [PARAGRAPH_SHORTCUT]: ({ editor }) => editor.commands.setParagraph(),
    }
    for (const level of this.options.levels) {
      shortcuts[headingShortcut(level)] = ({ editor }) => editor.commands.toggleHeading({ level })
    }
    return shortcuts
  },
})
