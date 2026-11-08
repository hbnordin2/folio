import { WidgetType } from '@codemirror/view'
import { Node } from '../definition/node.ts'
import type { Editor } from '../editor/editor.ts'
import type { HTMLAttributes } from '../editor/types.ts'
import type { Extension } from '../extension/extension.ts'
import { childText, textBetween } from '../extension/fields.ts'
import {
  DEFAULT_EMBEDS,
  type EmbedResolver,
  type MediaOptions,
  type ResolvedMedia,
  resolveMedia,
} from '../helpers/media.ts'
import { insertBlock } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'

export interface ImageOptions extends MediaOptions {
  /**
   * `![](url)` is also Folio's embed and media syntax. Each resolver may claim a URL and return
   * the address to show in a frame. The default embeds YouTube and Vimeo.
   */
  readonly embeds: readonly EmbedResolver[]
  readonly HTMLAttributes: HTMLAttributes
}

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    image: { setImage: (attributes: { src: string; alt?: string; title?: string }) => ReturnType }
  }
}

/** What the media widget draws in place of `![alt](src "title")`. */
interface MediaSpec {
  readonly src: string
  readonly alt: string
  readonly title: string
  readonly media: ResolvedMedia
  readonly attributes: HTMLAttributes
}

/** `el` with `base` as its class, merged with the extension's `HTMLAttributes`. */
const withAttributes = <E extends HTMLElement>(el: E, base: string, attributes: HTMLAttributes): E => {
  const merged = Object.entries(mergeAttributes({ class: base }, attributes))
  for (const [k, v] of merged) el.setAttribute(k, v)
  return el
}

/** An audio or video element with the browser's controls, loading only its metadata until played. */
export const createPlayer = (kind: 'audio' | 'video', src: string, label: string): HTMLMediaElement => {
  const player = document.createElement(kind)
  player.className = `folio-${kind}`
  player.controls = true
  player.preload = 'metadata'
  player.src = src
  if (label !== '') player.setAttribute('aria-label', label)
  return player
}

/**
 * Whether `src` holds audio or video, found by loading its metadata into a video element, which
 * plays both: video has a picture size. `null` when it is neither. For URLs that carry no type,
 * such as `blob:` URLs.
 */
export const probeMediaKind = async (src: string): Promise<'audio' | 'video' | null> =>
  new Promise(resolve => {
    const probe = document.createElement('video')
    probe.preload = 'metadata'
    probe.addEventListener(
      'loadedmetadata',
      () => {
        resolve(probe.videoWidth > 0 ? 'video' : 'audio')
      },
      { once: true },
    )
    probe.addEventListener(
      'error',
      () => {
        resolve(null)
      },
      { once: true },
    )
    probe.src = src
  })

const drawFrame = ({ alt, media, attributes }: MediaSpec): HTMLElement => {
  const frame = withAttributes(document.createElement('iframe'), 'folio-embed', attributes)
  frame.src = media.url
  frame.title = alt === '' ? 'Embedded content' : alt
  frame.allowFullscreen = true
  frame.loading = 'lazy'
  return frame
}

const drawImage = ({ src, alt, attributes }: MediaSpec): HTMLElement => {
  const img = withAttributes(document.createElement('img'), 'folio-image', attributes)
  img.src = src
  img.alt = alt
  img.loading = 'lazy'
  return img
}

/** The element for `spec`: a frame, an image or a player. */
const drawMedia = (spec: MediaSpec): HTMLElement => {
  const { kind, url } = spec.media
  const el =
    kind === 'embed'
      ? drawFrame(spec)
      : kind === 'image'
        ? drawImage(spec)
        : withAttributes(createPlayer(kind, url, spec.alt), `folio-${kind}`, spec.attributes)
  if (spec.title !== '') el.title = spec.title
  return el
}

/** Redraws `holder`'s image as a player when its URL turns out to hold audio or video. */
const redrawAsPlayer = async (holder: HTMLElement, spec: MediaSpec): Promise<void> => {
  const kind = await probeMediaKind(spec.src)
  if (kind !== null) holder.replaceChildren(drawMedia({ ...spec, media: { kind, url: spec.src } }))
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
    return a.src === b.src && a.alt === b.alt && a.title === b.title && a.media.url === b.media.url
  }
  toDOM(): HTMLElement {
    const { spec } = this
    if (spec.media.kind !== 'image' || !spec.src.startsWith('blob:')) return drawMedia(spec)
    // A `blob:` URL carries no type. The holder stays the widget's element, so CodeMirror keeps
    // track of it when an image that fails to load is redrawn as a player.
    const holder = document.createElement('span')
    holder.className = 'folio-media'
    const img = drawImage(spec)
    img.addEventListener(
      'error',
      () => {
        void redrawAsPlayer(holder, spec)
      },
      { once: true },
    )
    holder.append(img)
    return holder
  }
}

/** Each editor's media options, from its `image` extension, for views that draw media themselves. */
const editorMedia = new WeakMap<Editor, MediaOptions>()

/** What `editor` draws `![](src)` as, with its `image` extension's options, as a node view needs. */
export const resolveEditorMedia = (editor: Editor, src: string): ResolvedMedia =>
  resolveMedia(src, editorMedia.get(editor) ?? { embeds: DEFAULT_EMBEDS, mediaKind: null })

/** The text between a title's quotes. */
const unquote = (title: string): string => title.slice(1, -1)

const escapeQuotes = (text: string): string => text.split('"').join(String.raw`\"`)

/** `![alt](src "title")`, shown as the image, player or embed its URL names unless the cursor touches it. */
export const Image: Extension<ImageOptions> = Node.create<ImageOptions>({
  name: 'image',
  syntax: { node: 'Image' },
  fields: { src: childText('URL'), alt: textBetween('LinkMark'), title: childText('LinkTitle', { quoted: true }) },
  addMeta: () => ({ image: { label: 'Image', icon: 'image', group: 'Insert' } }),
  addOptions: () => ({ embeds: DEFAULT_EMBEDS, mediaKind: null, HTMLAttributes: {} }),
  addCodeMirrorExtensions() {
    editorMedia.set(this.editor, { embeds: this.options.embeds, mediaKind: this.options.mediaKind })
    return []
  },
  addPreview() {
    const { embeds, mediaKind, HTMLAttributes: attributes } = this.options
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
        const titleNode = ctx.children('LinkTitle')[0]
        const title = titleNode ? unquote(ctx.sliceDoc(titleNode.from, titleNode.to)) : ''
        const media = resolveMedia(src, { embeds, mediaKind })
        ctx.replace(ctx.from, ctx.to, new MediaWidget({ src, alt, title, media, attributes }))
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
