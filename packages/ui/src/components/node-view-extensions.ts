import { Callout, CodeBlock, Frontmatter, Image } from '@folio-editor/core'
import { ReactNodeViewRenderer } from '@folio-editor/react'
import { CalloutHeader, CodeBlockHeader, ImageView } from './node-views.tsx'
import { PropertiesView } from './properties-view.tsx'

/** The image, drawn by `ImageView`. Use it instead of the StarterKit's `image`. */
export const ImageWithView = Image.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) })

/** Frontmatter edited in a panel, drawn by `PropertiesView`. Use it instead of the StarterKit's `frontmatter`. */
export const FrontmatterWithView = Frontmatter.extend({
  addNodeView: () => ReactNodeViewRenderer(PropertiesView, { as: 'div', className: 'folio-properties' }),
})

/** Callouts whose header is drawn by `CalloutHeader`. Use it instead of the StarterKit's `callout`. */
export const CalloutWithView = Callout.extend({
  addNodeView: () => ReactNodeViewRenderer(CalloutHeader, { covers: 'firstLine' }),
})

/** Code blocks whose first line shows the language as a field. Use it instead of the StarterKit's `codeBlock`. */
export const CodeBlockWithView = CodeBlock.extend({
  addNodeView: () => ReactNodeViewRenderer(CodeBlockHeader, { covers: 'firstLine' }),
})
