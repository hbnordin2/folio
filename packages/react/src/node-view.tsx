import type { Editor, NodeViewProps, NodeViewRenderer } from '@folio-editor/core'
import { type ComponentType, type ReactElement, type ReactNode, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'

/** A mounted React view: the element CodeMirror holds, and what renders into it. */
interface Portal {
  readonly key: string
  readonly dom: HTMLElement
  readonly element: ReactElement
}

/** The React views mounted in one editor, which `EditorContent` renders as portals. */
class PortalStore {
  readonly #portals = new Map<string, Portal>()
  readonly #listeners = new Set<() => void>()
  #snapshot: readonly Portal[] = []

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => {
      this.#listeners.delete(listener)
    }
  }

  readonly snapshot = (): readonly Portal[] => this.#snapshot

  #changed(): void {
    const next: Portal[] = []
    for (const portal of this.#portals.values()) next.push(portal)
    this.#snapshot = next
    for (const listener of this.#listeners) listener()
  }

  set(portal: Portal): void {
    this.#portals.set(portal.key, portal)
    this.#changed()
  }

  delete(key: string): void {
    if (this.#portals.delete(key)) this.#changed()
  }
}

const stores = new WeakMap<Editor, PortalStore>()

const storeOf = (editor: Editor): PortalStore => {
  const existing = stores.get(editor)
  if (existing) return existing
  const store = new PortalStore()
  stores.set(editor, store)
  return store
}

export interface ReactNodeViewRendererOptions {
  /** The element that holds the component. Default `span`, since a view may sit inside a line. */
  readonly as?: keyof HTMLElementTagNameMap
  /** A class for that element. */
  readonly className?: string
  /** What the view replaces: the whole node, or only its first line. See `NodeViewRenderer`. */
  readonly covers?: NodeViewRenderer['covers']
}

/**
 * Draw a feature's node with a React component: `Image.extend({ addNodeView: () =>
 * ReactNodeViewRenderer(ImageView) })`. The component renders through a portal under
 * `EditorContent`, so it sees the app's React context, and it stays mounted while the node changes.
 */
export const ReactNodeViewRenderer = (
  Component: ComponentType<NodeViewProps>,
  options: ReactNodeViewRendererOptions = {},
): NodeViewRenderer => ({
  ...(options.covers !== undefined && { covers: options.covers }),
  create: props => {
    const dom = document.createElement(options.as ?? 'span')
    if (options.className !== undefined) dom.className = options.className
    const key = crypto.randomUUID()
    const store = storeOf(props.editor)
    const render = (next: NodeViewProps): void => {
      store.set({ key, dom, element: <Component {...next} /> })
    }
    render(props)
    return {
      dom,
      update: render,
      destroy: () => {
        store.delete(key)
      },
    }
  },
})

/** Renders the editor's React node views into their elements. */
export const NodeViewPortals = ({ editor }: { readonly editor: Editor }): ReactNode => {
  const store = storeOf(editor)
  const portals = useSyncExternalStore(store.subscribe, store.snapshot, store.snapshot)
  return portals.map(p => createPortal(p.element, p.dom, p.key))
}
