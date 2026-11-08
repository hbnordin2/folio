import { Callout, Image } from '@folio-editor/core'
import { ReactNodeViewRenderer } from '@folio-editor/react'
import { CalloutHeader, ImageView } from './node-views.tsx'

/** The image, drawn by `ImageView`. Use it instead of the StarterKit's `image`. */
export const ImageWithView = Image.extend({ addNodeView: () => ReactNodeViewRenderer(ImageView) })

/** Callouts whose header is drawn by `CalloutHeader`. Use it instead of the StarterKit's `callout`. */
export const CalloutWithView = Callout.extend({
  addNodeView: () => ReactNodeViewRenderer(CalloutHeader, { covers: 'firstLine' }),
})
