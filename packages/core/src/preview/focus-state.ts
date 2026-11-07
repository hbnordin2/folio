import { StateEffect, StateField } from '@codemirror/state'
import { EditorView } from '@codemirror/view'

/**
 * Focus as editor state, so a StateField (which never sees the view) can reveal syntax only while
 * the editor has focus, the same as a ViewPlugin can.
 */
const setFocus: ReturnType<typeof StateEffect.define<boolean>> = StateEffect.define<boolean>()

export const focusState: StateField<boolean> = StateField.define<boolean>({
  create: () => false,
  update(value, tr) {
    for (const e of tr.effects) if (e.is(setFocus)) return e.value
    return value
  },
})

export const trackFocus: ReturnType<typeof EditorView.domEventHandlers> = EditorView.domEventHandlers({
  focus(_event, view) {
    if (!view.state.field(focusState)) view.dispatch({ effects: setFocus.of(true) })
  },
  blur(_event, view) {
    // A widget with its own focusable element (a table cell) still counts as inside the editor.
    queueMicrotask(() => {
      if (!view.dom.isConnected) return
      if (!view.dom.contains(document.activeElement) && view.state.field(focusState)) {
        view.dispatch({ effects: setFocus.of(false) })
      }
    })
  },
})
