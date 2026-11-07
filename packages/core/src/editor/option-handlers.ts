import type { Emitter } from './event-emitter.ts'
import type { EditorEvents, EditorOptions } from './types.ts'

/** Subscribe the `on…` handlers in the editor options to their events. */
export const subscribeOptionHandlers = (emitter: Emitter<EditorEvents>, options: EditorOptions): void => {
  const on = <K extends keyof EditorEvents>(
    event: K,
    handler: ((props: EditorEvents[K]) => void) | undefined,
  ): void => {
    if (handler) emitter.on(event, handler)
  }
  on('beforeCreate', options.onBeforeCreate)
  on('create', options.onCreate)
  on('update', options.onUpdate)
  on('selectionUpdate', options.onSelectionUpdate)
  on('transaction', options.onTransaction)
  on('focus', options.onFocus)
  on('blur', options.onBlur)
  on('paste', options.onPaste)
  on('modeChange', options.onModeChange)
  on('destroy', options.onDestroy)
}
