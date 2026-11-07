import { WidgetType } from '@codemirror/view'
import { Node } from '../definition/node.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'
import { childText, textBetween } from '../extension/fields.ts'
import { insertBlock } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'

/** Turns an image URL into an embeddable page URL, or `null` when it is a plain image. */
export type EmbedResolver = (src: string) => string | null

export interface ImageOptions {
  /**
   * `![](url)` is also Folio's embed syntax. Each resolver may claim a URL and return the address
   * to show in a frame. The default embeds YouTube.
   */
  readonly embeds: readonly EmbedResolver[]
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    image: { setImage: (attributes: { src: string; alt?: string; title?: string }) => ReturnType }
  }
}

const YOUTUBE = /(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/

/** Embeds `youtube.com/watch?v=…` and `youtu.be/…` through youtube-nocookie.com. */
export const youtubeEmbed: EmbedResolver = src => {
  const id = YOUTUBE.exec(src)?.[1]
  return id === undefined ? null : `https://www.youtube-nocookie.com/embed/${id}`
}

/** What the media widget draws in place of `![alt](src)`. */
interface MediaSpec {
  readonly src: string
  readonly alt: string
  /** The frame address an embed resolver returned, or `null` for a plain image. */
  readonly embed: string | null
  readonly attributes: HTMLAttributes
}

class MediaWidget extends WidgetType {
  readonly spec: MediaSpec
  constructor(spec: MediaSpec) {
    super()
    this.spec = spec
  }
  override eq(other: MediaWidget): boolean {
    const a = this.spec
    const b = other.spec
    return a.src === b.src && a.alt === b.alt && a.embed === b.embed
  }
  toDOM(): HTMLElement {
    const { src, alt, embed, attributes } = this.spec
    if (embed !== null && embed !== '') {
      const frame = document.createElement('iframe')
      const frameAttributes = Object.entries(mergeAttributes({ class: 'folio-embed' }, attributes))
      for (const [k, v] of frameAttributes) frame.setAttribute(k, v)
      frame.src = embed
      frame.title = alt === '' ? 'Embedded content' : alt
      frame.allowFullscreen = true
      frame.loading = 'lazy'
      return frame
    }
    const img = document.createElement('img')
    const imageAttributes = Object.entries(mergeAttributes({ class: 'folio-image' }, attributes))
    for (const [k, v] of imageAttributes) img.setAttribute(k, v)
    img.src = src
    img.alt = alt
    img.loading = 'lazy'
    return img
  }
}

const escapeQuotes = (text: string): string => text.split('"').join(String.raw`\"`)

/** `![alt](src "title")`, shown as the image or embed unless the cursor touches it. */
export const Image: Extension<ImageOptions> = Node.create<ImageOptions>({
  name: 'image',
  syntax: { node: 'Image' },
  fields: { src: childText('URL'), alt: textBetween('LinkMark'), title: childText('LinkTitle', { quoted: true }) },
  addMeta: () => ({ image: { label: 'Image', icon: 'image', group: 'Insert' } }),
  addOptions: () => ({ embeds: [youtubeEmbed], HTMLAttributes: {} }),
  addPreview() {
    const { embeds, HTMLAttributes: attributes } = this.options
    return {
      Image: ctx => {
        ctx.skipChildren()
        if (ctx.touched) return
        const url = ctx.children('URL')[0]
        const marks = ctx.children('LinkMark')
        const src = url ? ctx.sliceDoc(url.from, url.to) : ''
        const altFrom = marks[0]?.to
        const altTo = marks[1]?.from
        const alt = altFrom !== undefined && altTo !== undefined ? ctx.sliceDoc(altFrom, altTo) : ''
        let embed: string | null = null
        for (const resolve of embeds) {
          embed = resolve(src)
          if (embed !== null) break
        }
        ctx.replace(ctx.from, ctx.to, new MediaWidget({ src, alt, embed, attributes }))
      },
    }
  },
  addCommands: () => ({
    setImage:
      ({ src, alt = '', title }) =>
      props =>
        insertBlock(
          props,
          `![${alt}](${src}${title === undefined || title === '' ? '' : ` "${escapeQuotes(title)}"`})`,
        ),
  }),
})
