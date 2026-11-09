import type { Emitter } from './event-emitter.ts'
import type { EditorEvents, EditorOptions } from './types.ts'

type Subscriber = (emitter: Emitter<EditorEvents>, options: EditorOptions) => void

const subscriber =
  <K extends keyof EditorEvents>(
    event: K,
    pick: (options: EditorOptions) => ((props: EditorEvents[K]) => void) | undefined,
  ): Subscriber =>
  (emitter, options) => {
    const handler = pick(options)
    if (handler) emitter.on(event, handler)
  }

/** One entry per event; the mapped type makes a new event without its `on…` option a type error. */
const SUBSCRIBERS: { readonly [K in keyof EditorEvents]: Subscriber } = {
  beforeCreate: subscriber('beforeCreate', o => o.onBeforeCreate),
  create: subscriber('create', o => o.onCreate),
  update: subscriber('update', o => o.onUpdate),
  selectionUpdate: subscriber('selectionUpdate', o => o.onSelectionUpdate),
  transaction: subscriber('transaction', o => o.onTransaction),
  focus: subscriber('focus', o => o.onFocus),
  blur: subscriber('blur', o => o.onBlur),
  paste: subscriber('paste', o => o.onPaste),
  drop: subscriber('drop', o => o.onDrop),
  delete: subscriber('delete', o => o.onDelete),
  error: subscriber('error', o => o.onError),
  linkEditor: subscriber('linkEditor', o => o.onLinkEditor),
  dialog: subscriber('dialog', o => o.onDialog),
  formatPainter: subscriber('formatPainter', o => o.onFormatPainter),
  tableMenu: subscriber('tableMenu', o => o.onTableMenu),
  blockMenu: subscriber('blockMenu', o => o.onBlockMenu),
  tag: subscriber('tag', o => o.onTag),
  mention: subscriber('mention', o => o.onMention),
  contextMenu: subscriber('contextMenu', o => o.onContextMenu),
  modeChange: subscriber('modeChange', o => o.onModeChange),
  destroy: subscriber('destroy', o => o.onDestroy),
}

/** Subscribe the `on…` handlers in the editor options to their events. */
export const subscribeOptionHandlers = (emitter: Emitter<EditorEvents>, options: EditorOptions): void => {
  for (const subscribe of Object.values(SUBSCRIBERS)) subscribe(emitter, options)
}
