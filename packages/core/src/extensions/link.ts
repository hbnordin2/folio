import type { EditorState } from '@codemirror/state'
import { EditorSelection } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { Node } from '../definition/node.ts'
import { inline } from '../editor/command-targets.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'
import { childText, textBetween } from '../extension/fields.ts'
import { ancestorAt, childrenNamed } from '../helpers/syntax.ts'
import { mergeAttributes } from '../preview/preview-context.ts'

export interface LinkOptions {
  /** Open a link on Mod-click (⌘ on macOS, Ctrl elsewhere). A plain click edits it. */
  readonly openOnClick: boolean
  readonly HTMLAttributes: HTMLAttributes
}

/** Where a `[text](url)` link's parts are in the document. */
export interface LinkRange {
  readonly from: number
  readonly to: number
  readonly textFrom: number
  readonly textTo: number
  readonly urlFrom: number
  readonly urlTo: number
  readonly href: string
}

const LINK_SHORTCUT = 'Mod-k'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    link: {
      /** Link the selection, or insert `[href](href)` at the cursor. Inside a link, change its URL. */
      setLink: (attributes: { href: string }) => ReturnType
      /** Replace the link at the cursor with its text. */
      unsetLink: () => ReturnType
      /**
       * Ask the UI to open its link dialog, with the `linkEditor` event. False when nothing listens,
       * so Mod-K falls back to writing `[text]()`.
       */
      openLinkEditor: () => ReturnType
    }
  }
}

/** The inline link around `pos`, if there is one. */
export const linkAt = (state: EditorState, pos: number): LinkRange | null => {
  const node = ancestorAt(state, pos, 'Link', -1) ?? ancestorAt(state, pos, 'Link', 1)
  if (!node) return null
  const marks = childrenNamed(node, 'LinkMark')
  const url = childrenNamed(node, 'URL')[0]
  const open = marks[0]
  const close = marks[1]
  if (!url || !open || !close) return null
  return {
    from: node.from,
    to: node.to,
    textFrom: open.to,
    textTo: close.from,
    urlFrom: url.from,
    urlTo: url.to,
    href: state.sliceDoc(url.from, url.to),
  }
}

/** `[text](url)` and GFM autolinks. Mod-K links the selection. */
export const Link: Extension<LinkOptions> = Node.create<LinkOptions>({
  name: 'link',
  syntax: { node: 'Link' },
  fields: { href: childText('URL'), title: childText('LinkTitle', { quoted: true }), text: textBetween('LinkMark') },
  addMeta: () => ({ link: { label: 'Link', icon: 'link', shortcut: LINK_SHORTCUT } }),
  addOptions: () => ({ openOnClick: true, HTMLAttributes: {} }),
  addPreview() {
    const base = this.options.HTMLAttributes
    return {
      Link: ctx => {
        ctx.skipChildren()
        const marks = ctx.children('LinkMark')
        const url = ctx.children('URL')[0]
        const open = marks[0]
        const close = marks[1]
        if (!open || !close) return
        const href = url ? ctx.sliceDoc(url.from, url.to) : ''
        ctx.mark(open.to, close.from, mergeAttributes({ class: 'folio-link', 'data-href': href, title: href }, base))
        if (ctx.touched) {
          ctx.mark(open.from, open.to, { class: 'folio-syntax' })
          ctx.mark(close.from, ctx.to, { class: 'folio-syntax folio-link-url' })
        } else {
          ctx.hide(open.from, open.to)
          ctx.hide(close.from, ctx.to)
        }
      },
      Autolink: ctx => {
        ctx.skipChildren()
        const url = ctx.children('URL')[0]
        const href = url ? ctx.sliceDoc(url.from, url.to) : ctx.text
        if (!url || ctx.touched) {
          ctx.mark(ctx.from, ctx.to, mergeAttributes({ class: 'folio-link', 'data-href': href }, base))
          return
        }
        ctx.hide(ctx.from, url.from)
        ctx.mark(url.from, url.to, mergeAttributes({ class: 'folio-link', 'data-href': href }, base))
        ctx.hide(url.to, ctx.to)
      },
      // A bare GFM URL in text.
      URL: ctx => {
        if (ctx.node.parent?.name === 'Paragraph' || ctx.node.parent?.name === 'TableCell') {
          ctx.mark(ctx.from, ctx.to, mergeAttributes({ class: 'folio-link', 'data-href': ctx.text }, base))
        }
      },
    }
  },
  addCommands: () => ({
    setLink: ({ href }) =>
      inline(({ state, dispatch }) => {
        const sel = state.selection.main
        const existing = linkAt(state, sel.head)
        if (existing) {
          dispatch?.({
            changes: { from: existing.urlFrom, to: existing.urlTo, insert: href },
            userEvent: 'input.format',
          })
          return true
        }
        const selected = state.sliceDoc(sel.from, sel.to)
        const text = selected === '' ? href : selected
        const insert = `[${text}](${href})`
        dispatch?.({
          changes: { from: sel.from, to: sel.to, insert },
          selection: EditorSelection.cursor(sel.from + insert.length),
          userEvent: 'input.format',
        })
        return true
      }),
    openLinkEditor: () =>
      inline(({ editor, state }) => {
        if (!editor.listens('linkEditor')) return false
        const sel = state.selection.main
        const link = linkAt(state, sel.head)
        const range = link
          ? { from: link.from, to: link.to, href: link.href }
          : { from: sel.from, to: sel.to, href: '' }
        editor.emit('linkEditor', { editor, ...range })
        return true
      }),
    unsetLink: () =>
      inline(({ state, dispatch }) => {
        const link = linkAt(state, state.selection.main.head)
        if (!link) return false
        const text = state.sliceDoc(link.textFrom, link.textTo)
        dispatch?.({
          changes: { from: link.from, to: link.to, insert: text },
          selection: EditorSelection.cursor(link.from + text.length),
          userEvent: 'input.format',
        })
        return true
      }),
  }),
  addKeyboardShortcuts: () => ({
    // In a link, select its URL. Otherwise wrap the selection as `[text]()` with the cursor where the
    // URL goes, or insert `[]()` with the cursor where the text goes.
    [LINK_SHORTCUT]: ({ editor }) => {
      if (editor.commands.openLinkEditor()) return true
      const state = editor.state
      const sel = state.selection.main
      const link = linkAt(state, sel.head)
      if (link) {
        editor.view.dispatch({ selection: EditorSelection.range(link.urlFrom, link.urlTo) })
        return true
      }
      const text = state.sliceDoc(sel.from, sel.to)
      const insert = `[${text}]()`
      editor.view.dispatch({
        changes: { from: sel.from, to: sel.to, insert },
        selection: { anchor: text === '' ? sel.from + 1 : sel.from + insert.length - 1 },
        userEvent: 'input.format',
      })
      return true
    },
  }),
  addCodeMirrorExtensions() {
    if (!this.options.openOnClick) return []
    return [
      EditorView.domEventHandlers({
        mousedown: event => {
          const target = event.target instanceof Element ? event.target.closest<HTMLElement>('.folio-link') : null
          const href = target?.dataset['href']
          if (href === undefined || href === '' || (!event.metaKey && !event.ctrlKey)) return false
          event.preventDefault()
          window.open(href, '_blank', 'noopener,noreferrer')
          return true
        },
      }),
    ]
  },
})
