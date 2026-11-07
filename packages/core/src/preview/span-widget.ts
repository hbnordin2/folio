import { WidgetType } from '@codemirror/view'
import type { HTMLAttributes } from '../editor/types.ts'

/** An empty `<span>` carrying `attributes`, such as a list bullet or a horizontal rule. */
export class SpanWidget extends WidgetType {
  readonly attributes: HTMLAttributes
  constructor(attributes: HTMLAttributes) {
    super()
    this.attributes = attributes
  }
  override eq(other: SpanWidget): boolean {
    return other.attributes === this.attributes
  }
  toDOM(): HTMLElement {
    const el = document.createElement('span')
    for (const [k, v] of Object.entries(this.attributes)) el.setAttribute(k, v)
    return el
  }
}
