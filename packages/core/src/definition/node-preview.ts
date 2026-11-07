import type { HTMLAttributes } from '../editor/types.ts'
import type { PreviewHandlers } from '../preview/preview-context.ts'
import { escapeRegExp } from './names.ts'

/** A pattern node: the match drawn with its attributes. */
export const patternPreview = (node: string, attrs: HTMLAttributes): PreviewHandlers => ({
  [node]: ctx => {
    ctx.mark(ctx.from, ctx.to, attrs)
  },
})

/**
 * A prefix block, laid out as a quote is: every line takes the attributes, and the markers hide
 * until their line is touched, then hang in the gutter so the text never moves. The outermost block
 * lays out nested ones' markers too, as one run.
 */
export const prefixPreview = (node: string, prefix: string, attrs: HTMLAttributes): PreviewHandlers => {
  const run = new RegExp(`^(?:[ \\t]*${escapeRegExp(prefix.trimEnd())}[ \\t]?)+`)
  return {
    [node]: ctx => {
      for (let up = ctx.node.parent; up; up = up.parent) if (up.name === node) return
      const doc = ctx.state.doc
      for (let n = doc.lineAt(ctx.from).number; n <= doc.lineAt(ctx.to).number; n++) {
        const line = doc.line(n)
        ctx.lines(line.from, line.from, attrs)
        const length = run.exec(line.text)?.[0].length ?? 0
        if (length === 0) continue
        if (ctx.lineTouched(line.from)) ctx.mark(line.from, line.from + length, { class: 'folio-syntax folio-gutter' })
        else ctx.hide(line.from, line.from + length)
      }
    },
  }
}

/**
 * A fenced container: every line takes the attributes, the fence lines also take `<class>-fence`,
 * the info string takes `<class>-title`, and the fence characters hide until their line is touched.
 */
export const fencePreview = (node: string, cls: string, attrs: HTMLAttributes): PreviewHandlers => ({
  [node]: ctx => {
    const marks = ctx.children(`${node}Mark`)
    const open = marks[0]
    const close = marks.length > 1 ? marks.at(-1) : undefined
    const info = ctx.children(`${node}Info`)[0]
    ctx.lines(ctx.from, ctx.to, attrs)
    for (const [fence, side] of [
      [open, 'open'],
      [close, 'close'],
    ] as const) {
      if (!fence) continue
      ctx.lines(fence.from, fence.from, { class: `${cls}-fence ${cls}-${side}` })
      if (ctx.lineTouched(fence.from)) ctx.mark(fence.from, fence.to, { class: 'folio-syntax' })
      else ctx.hide(fence.from, fence.to, true)
    }
    if (info) ctx.mark(info.from, info.to, { class: `${cls}-title` })
  },
})
