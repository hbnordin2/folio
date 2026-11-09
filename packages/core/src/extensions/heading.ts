import { Node } from '../definition/node.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension, ExtensionMeta, KeyboardShortcut } from '../extension/extension.ts'
import type { Field } from '../extension/fields.ts'
import { headingSlug, headingSlugs } from '../helpers/heading-slugs.ts'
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
      /** Put the cursor in the heading with this slug and scroll to it. False when none has it. */
      scrollToHeading: (slug: string) => ReturnType
    }
  }
}

/** `to`, or one past it when a space follows: the marker and its separating space. */
const withSpace = (ctx: PreviewContext, to: number): number => (ctx.sliceDoc(to, to + 1) === ' ' ? to + 1 : to)

/** `attrs`, with the heading's slug as its `id` on an exported page, so `#slug` links work there. */
const anchored = (ctx: PreviewContext, attrs: HTMLAttributes): HTMLAttributes =>
  ctx.exporting ? mergeAttributes(attrs, { id: headingSlug(ctx.state, ctx.from) ?? '' }) : attrs

/** The shortcut for each level, declared once for both the keymap and the metadata. */
const headingShortcut = (level: HeadingLevel): string => `Mod-Alt-${String(level)}`
const PARAGRAPH_SHORTCUT = 'Mod-Alt-0'

const LEVELS: readonly HeadingLevel[] = Object.values(HEADING_LEVELS)

const isLevel = (value: unknown): value is HeadingLevel => LEVELS.some(level => level === value)

/**
 * A heading's level, from its node name. Writing it rewrites an ATX heading's `#` run, or a setext
 * heading's underline when the level is 1 (`=`) or 2 (`-`).
 */
const levelField: Field = {
  read: ({ node }) => Number(node.name.at(-1)),
  write: ({ node, state }, value) => {
    if (!isLevel(value)) return null
    const marks = node.getChildren('HeaderMark')
    if (node.name.startsWith('ATX')) {
      const open = marks[0]
      return open && open.from === node.from ? [{ from: open.from, to: open.to, insert: '#'.repeat(value) }] : null
    }
    const underline = marks[0]
    if (!underline || value > HEADING_LEVELS.h2) return null
    const char = value === HEADING_LEVELS.h1 ? '=' : '-'
    return [
      {
        from: underline.from,
        to: underline.to,
        insert: char.repeat(state.sliceDoc(underline.from, underline.to).length),
      },
    ]
  },
}

/** `# Heading` (ATX) and underlined (setext) headings. Mod-Alt-1…6; Mod-Alt-0 for text. */
export const Heading: Extension<HeadingOptions> = Node.create<HeadingOptions>({
  name: 'heading',
  syntax: { node: /^(?:ATX|Setext)Heading[1-6]$/ },
  fields: { level: levelField },
  addOptions: () => ({ levels: LEVELS, HTMLAttributes: {} }),
  addPreview() {
    const handlers: Record<string, PreviewHandlers[string]> = {}
    for (const level of LEVELS) {
      const n = String(level)
      const attrs = mergeAttributes({ class: `folio-heading folio-heading-${n}` }, this.options.HTMLAttributes)
      handlers[`ATXHeading${n}`] = ctx => {
        ctx.lines(ctx.from, ctx.from, anchored(ctx, attrs))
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
        ctx.lines(ctx.from, underline ? underline.from - 1 : ctx.to, anchored(ctx, attrs))
        if (underline) {
          if (ctx.touched) ctx.mark(underline.from, underline.to, { class: 'folio-syntax' })
          else ctx.lines(underline.from, underline.to, { class: 'folio-setext-underline' })
        }
      }
    }
    return handlers
  },
  addIsActive: () => ({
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
    scrollToHeading:
      slug =>
      ({ state, dispatch, editor }) => {
        const heading = headingSlugs(state).find(h => h.slug === slug)
        if (!heading) return false
        if (dispatch) {
          dispatch({ selection: { anchor: heading.to }, scrollIntoView: true, userEvent: 'select' })
          editor.view.focus()
        }
        return true
      },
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
