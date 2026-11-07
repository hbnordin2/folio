import { indentLess, indentMore } from '@codemirror/commands'
import { deleteMarkupBackward, insertNewlineContinueMarkup } from '@codemirror/lang-markdown'
import { type EditorView, WidgetType } from '@codemirror/view'
import type { HTMLAttributes } from '../editor/types.ts'
import { Extension } from '../extension/extension.ts'
import { ancestorAt, childrenNamed } from '../helpers/syntax.ts'
import { linePrefix, setLinePrefix } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'
import { SpanWidget } from '../preview/span-widget.ts'

export interface ListOptions {
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    bulletList: { toggleBulletList: () => ReturnType }
    orderedList: { toggleOrderedList: () => ReturnType }
    taskList: {
      toggleTaskList: () => ReturnType
      /** Check or uncheck the task at the cursor. */
      toggleTask: () => ReturnType
    }
  }
}

/** `- item` and `* item`. The marker draws as a bullet unless the cursor is on its line. Mod-Shift-8. */
export const BulletList: Extension<ListOptions> = Extension.create<ListOptions>({
  name: 'bulletList',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const bullet = new SpanWidget({
      ...mergeAttributes({ class: 'folio-bullet' }, this.options.HTMLAttributes),
      'aria-hidden': 'true',
    })
    return {
      ListMark: ctx => {
        const item = ctx.node.parent
        const list = item?.parent
        if (!item || !list) return
        if (list.name === 'OrderedList') {
          ctx.mark(ctx.from, ctx.to, { class: 'folio-list-number' })
          return
        }
        const task = childrenNamed(item, 'Task').length > 0
        if (ctx.lineTouched(ctx.from)) ctx.mark(ctx.from, ctx.to, { class: 'folio-syntax' })
        else if (task) ctx.hide(ctx.from, ctx.to, true)
        else ctx.replace(ctx.from, ctx.to, bullet)
      },
    }
  },
  addIsActive: () => ({
    bulletList: ({ editor }) =>
      /^[-*+] (?!\[)/.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({ toggleBulletList: () => props => setLinePrefix(props, '- ', true) }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-8': ({ editor }) => editor.commands.toggleBulletList() }),
})

/** `1. item`. Mod-Shift-7. */
export const OrderedList: Extension<ListOptions> = Extension.create<ListOptions>({
  name: 'orderedList',
  addOptions: () => ({ HTMLAttributes: {} }),
  addIsActive: () => ({
    orderedList: ({ editor }) =>
      /^\d+[.)] $/.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({ toggleOrderedList: () => props => setLinePrefix(props, '1. ', true) }),
  addKeyboardShortcuts: () => ({ 'Mod-Shift-7': ({ editor }) => editor.commands.toggleOrderedList() }),
})

class CheckboxWidget extends WidgetType {
  readonly checked: boolean
  readonly attributes: HTMLAttributes
  constructor(checked: boolean, attributes: HTMLAttributes) {
    super()
    this.checked = checked
    this.attributes = attributes
  }
  override eq(other: CheckboxWidget): boolean {
    return other.checked === this.checked && other.attributes === this.attributes
  }
  toDOM(view: EditorView): HTMLElement {
    const wrap = document.createElement('span')
    for (const [k, v] of Object.entries(this.attributes)) wrap.setAttribute(k, v)
    const box = document.createElement('input')
    box.type = 'checkbox'
    box.checked = this.checked
    box.setAttribute('aria-label', this.checked ? 'Completed task' : 'Task')
    box.addEventListener('mousedown', event => {
      event.preventDefault()
      // The widget replaces `[ ]`, so its position is the `[`.
      const pos = view.posAtDOM(wrap)
      view.dispatch({
        changes: { from: pos + 1, to: pos + 2, insert: this.checked ? ' ' : 'x' },
        userEvent: 'input.toggle',
      })
    })
    wrap.append(box)
    return wrap
  }
  // Clicks on the checkbox reach the editor, which keeps focus and selection where they were.
  override ignoreEvent(): boolean {
    return false
  }
}

/** `- [ ] task` (GFM). Clicking the checkbox writes `[x]`. Mod-Shift-9; Mod-Enter checks the task. */
export const TaskList: Extension<ListOptions> = Extension.create<ListOptions>({
  name: 'taskList',
  addOptions: () => ({ HTMLAttributes: {} }),
  addPreview() {
    const attrs = mergeAttributes({ class: 'folio-task-checkbox' }, this.options.HTMLAttributes)
    const checked = new CheckboxWidget(true, attrs)
    const unchecked = new CheckboxWidget(false, attrs)
    return {
      TaskMarker: ctx => {
        const done = /x/i.test(ctx.text)
        if (!ctx.touched) ctx.replace(ctx.from, ctx.to, done ? checked : unchecked)
        if (done) {
          const end = ctx.state.doc.lineAt(ctx.from).to
          ctx.mark(ctx.to, end, { class: 'folio-task-done' })
        }
      },
    }
  },
  addIsActive: () => ({
    taskList: ({ editor }) =>
      /^[-*+] \[[ x]\] $/i.test(linePrefix(editor.state.doc.lineAt(editor.state.selection.main.head).text)),
  }),
  addCommands: () => ({
    toggleTaskList: () => props => setLinePrefix(props, '- [ ] ', true),
    toggleTask:
      () =>
      ({ state, dispatch }) => {
        const line = state.doc.lineAt(state.selection.main.head)
        const m = /^(\s*[-*+] \[)([ x])\]/i.exec(line.text)
        if (m?.[1] === undefined || m[2] === undefined) return false
        const at = line.from + m[1].length
        dispatch?.({ changes: { from: at, to: at + 1, insert: m[2] === ' ' ? 'x' : ' ' }, userEvent: 'input.toggle' })
        return true
      },
  }),
  addKeyboardShortcuts: () => ({
    'Mod-Shift-9': ({ editor }) => editor.commands.toggleTaskList(),
    'Mod-Enter': ({ editor }) => editor.commands.toggleTask(),
  }),
})

const inList = (view: EditorView): boolean =>
  ancestorAt(view.state, view.state.selection.main.head, 'ListItem', -1) !== null

/**
 * List editing keys: Enter continues a list or quote (and ends it on an empty item), Backspace
 * removes a marker, Tab and Shift-Tab nest and un-nest.
 */
export const ListKeymap: Extension = Extension.create({
  name: 'listKeymap',
  addKeyboardShortcuts: () => ({
    Enter: ({ editor }) => insertNewlineContinueMarkup(editor.view),
    Backspace: ({ editor }) => deleteMarkupBackward(editor.view),
    Tab: ({ editor }) => (inList(editor.view) ? indentMore(editor.view) : false),
    'Shift-Tab': ({ editor }) => (inList(editor.view) ? indentLess(editor.view) : false),
  }),
})
