import { syntaxTree } from '@codemirror/language'
import type { Line } from '@codemirror/state'
import { type EditorView, type PluginValue, ViewPlugin, type ViewUpdate } from '@codemirror/view'
import { computePosition, flip, offset, type Placement, shift } from '@floating-ui/dom'
import type { Editor } from '../editor/editor.ts'
import { Extension } from '../extension/extension.ts'
import { focusState } from '../preview/focus-state.ts'

/**
 * Folio positions your menu element; it never draws one. The element is hidden with
 * `visibility: hidden` and `data-state="closed"` when the menu should not show.
 */
export interface MenuOptions {
  /** Your menu. It may live anywhere in the document: Folio positions it with `position: fixed`. */
  readonly element: HTMLElement | null
  readonly shouldShow: ((props: { editor: Editor; from: number; to: number }) => boolean) | null
  readonly placement: Placement
  /** Distance in pixels between the menu and the text. */
  readonly offset: number
}

type ShowCheck = NonNullable<MenuOptions['shouldShow']>

/** What differs between the bubble and the floating menu. */
interface MenuKind {
  readonly editor: () => Editor
  /** Used when the options give no `shouldShow`. */
  readonly defaultShow: ShowCheck
  /** The box the menu sits beside. */
  readonly anchor: (view: EditorView, from: number, to: number) => DOMRect | null
  /** Whether it is about a selection: then it waits for the pointer, and follows a table cell in use. */
  readonly forSelection: boolean
}

/** Where `element` goes beside `rect`. Floating UI measures the menu itself, outside the editor. */
const positionFor = async (
  element: HTMLElement,
  rect: DOMRect,
  options: MenuOptions,
): ReturnType<typeof computePosition> =>
  computePosition({ getBoundingClientRect: () => rect }, element, {
    strategy: 'fixed',
    placement: options.placement,
    middleware: [offset(options.offset), flip(), shift({ padding: 8 })],
  })

/** Whether the pointer is held down on `view`, calling `changed` when that changes. */
const trackPress = (view: EditorView, changed: () => void): { isPressed: () => boolean; stop: () => void } => {
  let pressed = false
  const set = (down: boolean): void => {
    if (down === pressed) return
    pressed = down
    changed()
  }
  const onPress = (): void => {
    set(true)
  }
  const onRelease = (): void => {
    set(false)
  }
  view.dom.addEventListener('mousedown', onPress)
  document.addEventListener('mouseup', onRelease)
  return {
    isPressed: () => pressed,
    stop: () => {
      view.dom.removeEventListener('mousedown', onPress)
      document.removeEventListener('mouseup', onRelease)
    },
  }
}

const menuPlugin = (
  options: MenuOptions,
  { editor, defaultShow, anchor, forSelection }: MenuKind,
): ViewPlugin<PluginValue> =>
  ViewPlugin.define(view => {
    const element = options.element
    if (!element) return {}
    element.style.position = 'fixed'
    element.style.top = '0'
    element.style.left = '0'
    const close = (): void => {
      element.style.visibility = 'hidden'
      element.dataset['state'] = 'closed'
    }
    close()
    // Focus moving into the menu (an input inside it) keeps it open.
    const keepOpen = (): boolean => element.contains(document.activeElement)
    /** Measure in CodeMirror's read phase: whether to show, and the box to anchor to. */
    const measure = (): { show: boolean; rect: DOMRect | null } => {
      if (forSelection && press.isPressed()) return { show: false, rect: null }
      const target = (forSelection ? editor().inlineEditor : null) ?? view
      const { from, to } = target.state.selection.main
      const show = (options.shouldShow ?? defaultShow)({ editor: editor(), from, to })
      return { show, rect: show ? anchor(target, from, to) : null }
    }
    /** Apply in the write phase. */
    const apply = ({ show, rect }: { show: boolean; rect: DOMRect | null }): void => {
      if (!show && keepOpen()) return
      if (!show || !rect) {
        close()
        return
      }
      void positionFor(element, rect, options).then(({ x, y }) => {
        element.style.transform = `translate(${String(Math.round(x))}px, ${String(Math.round(y))}px)`
        element.style.visibility = 'visible'
        element.dataset['state'] = 'open'
      })
    }
    const position = (): void => {
      view.requestMeasure({ key: element, read: measure, write: apply })
    }
    const onScroll = (): void => {
      if (element.dataset['state'] === 'open') position()
    }
    window.addEventListener('scroll', onScroll, { capture: true })
    const press = trackPress(view, position)
    const stopFollowing = forSelection ? editor().on('selectionUpdate', position) : null
    position()
    return {
      update(u: ViewUpdate) {
        if (u.docChanged || u.selectionSet || u.focusChanged || u.geometryChanged || u.transactions.length > 0)
          position()
      },
      destroy() {
        window.removeEventListener('scroll', onScroll, { capture: true })
        press.stop()
        stopFollowing?.()
        close()
      },
    }
  })

interface Span {
  readonly left: number
  readonly right: number
}

/** How far across the page the part of `line` from `from` to `to` reaches. A wrapped line fills its box. */
const lineSpan = (view: EditorView, line: Line, from: number, to: number): Span | null => {
  const start = view.coordsAtPos(Math.max(from, line.from), 1)
  const end = view.coordsAtPos(Math.min(to, line.to), -1)
  if (!start || !end) return null
  if (start.top === end.top) return { left: Math.min(start.left, end.left), right: Math.max(start.right, end.right) }
  const { node } = view.domAtPos(line.from)
  const element = node instanceof Element ? node : node.parentElement
  const box = element?.closest('.cm-line')?.getBoundingClientRect()
  return box ? { left: box.left, right: box.right } : { left: start.left, right: end.right }
}

/** How far across the page the drawn lines of the selection reach. */
const selectionSpan = (view: EditorView, from: number, to: number): Span | null => {
  let span: Span | null = null
  const last = Math.min(to, view.viewport.to)
  for (let pos = Math.max(from, view.viewport.from); pos <= last; ) {
    const line = view.state.doc.lineAt(pos)
    const part = lineSpan(view, line, from, to)
    if (part) {
      span = span ? { left: Math.min(span.left, part.left), right: Math.max(span.right, part.right) } : part
    }
    pos = line.to + 1
  }
  return span
}

/** The selected text's box: a menu centres over the whole of it, however many lines it runs to. */
const selectionRect = (view: EditorView, from: number, to: number): DOMRect | null => {
  const start = view.coordsAtPos(from, 1)
  const end = view.coordsAtPos(to, -1)
  const span = selectionSpan(view, from, to)
  if (!start || !end || !span) return null
  return new DOMRect(span.left, start.top, span.right - span.left, end.bottom - start.top)
}

const caretRect = (view: EditorView, from: number): DOMRect | null => {
  const c = view.coordsAtPos(from, 1)
  return c ? new DOMRect(c.left, c.top, 0, c.bottom - c.top) : null
}

/** A menu over the selection, such as bold / italic / link buttons. */
export const BubbleMenu: Extension<MenuOptions> = Extension.create<MenuOptions>({
  name: 'bubbleMenu',
  addOptions: () => ({ element: null, shouldShow: null, placement: 'top', offset: 8 }),
  addCodeMirrorExtensions() {
    const editor = this.editor
    return [
      menuPlugin(this.options, {
        editor: () => editor,
        defaultShow: ({ editor: e, from, to }) => from !== to && e.isEditable && e.state.field(focusState),
        anchor: selectionRect,
        forSelection: true,
      }),
    ]
  },
})

/** A menu beside an empty line, such as a `+` that opens a block picker. */
export const FloatingMenu: Extension<MenuOptions> = Extension.create<MenuOptions>({
  name: 'floatingMenu',
  addOptions: () => ({ element: null, shouldShow: null, placement: 'left', offset: 12 }),
  addCodeMirrorExtensions() {
    const editor = this.editor
    return [
      menuPlugin(this.options, {
        editor: () => editor,
        defaultShow: ({ editor: e, from, to }) => {
          if (from !== to || !e.isEditable || !e.state.field(focusState)) return false
          const line = e.state.doc.lineAt(from)
          return line.text.trim() === '' && !/Code|Math/.test(syntaxTree(e.state).resolveInner(from, -1).name)
        },
        anchor: (view, from) => caretRect(view, from),
        forSelection: false,
      }),
    ]
  },
})
