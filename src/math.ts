import katex from 'katex'
import 'katex/dist/katex.min.css'
import { WidgetType } from '@codemirror/view'
import type { EditorView } from '@codemirror/view'

function render(tex: string, displayMode: boolean, into: HTMLElement) {
  try {
    katex.render(tex, into, { displayMode, throwOnError: true })
  } catch (err) {
    into.classList.add('cm-math-error')
    into.textContent = tex.trim() ? (err as Error).message.replace(/^KaTeX parse error: /, '') : 'Empty equation'
  }
}

export class InlineMathWidget extends WidgetType {
  constructor(readonly tex: string) {
    super()
  }
  eq(o: InlineMathWidget) {
    return o.tex === this.tex
  }
  toDOM() {
    const el = document.createElement('span')
    el.className = 'cm-math-inline'
    render(this.tex, false, el)
    return el
  }
  ignoreEvent() {
    return false
  }
}

/** Rendered `$$…$$`. Clicking it puts the cursor inside, which reveals the source. */
export class BlockMathWidget extends WidgetType {
  constructor(readonly tex: string, readonly preview = false) {
    super()
  }
  eq(o: BlockMathWidget) {
    return o.tex === this.tex && o.preview === this.preview
  }
  toDOM(view: EditorView) {
    const el = document.createElement('div')
    el.className = this.preview ? 'cm-math-block cm-math-preview' : 'cm-math-block'
    render(this.tex, true, el)
    if (!this.preview) {
      el.addEventListener('mousedown', e => {
        e.preventDefault()
        const pos = view.posAtDOM(el)
        view.focus()
        view.dispatch({ selection: { anchor: pos + 3 } })
      })
    }
    return el
  }
  ignoreEvent() {
    return true
  }
}
