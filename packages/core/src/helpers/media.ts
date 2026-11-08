/** What `![](url)` is drawn as. */
export type MediaKind = 'image' | 'audio' | 'video' | 'embed'

/** Turns an image URL into an embeddable page URL, or `null` when it is not an embed. */
export type EmbedResolver = (src: string) => string | null

/** What a URL is drawn as, and the address to draw: the frame's for an embed, else the URL itself. */
export interface ResolvedMedia {
  readonly kind: MediaKind
  readonly url: string
}

export interface MediaOptions {
  readonly embeds: readonly EmbedResolver[]
  /** The host's own answer for URLs that carry no extension, or `null` to go on to the next rule. */
  readonly mediaKind: ((src: string) => MediaKind | null) | null
}

const AUDIO = new Set(['mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg', 'oga', 'opus'])
const VIDEO = new Set(['mp4', 'm4v', 'mov', 'webm', 'ogv', 'mkv'])

const SECONDS_PER_MINUTE = 60
const SECONDS_PER_HOUR = 3600

/** `1h2m3s`, `62s` or `62` as seconds, or `null`. */
const seconds = (time: string): number | null => {
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(time)
  if (match === null || time === '') return null
  const [, h = '0', m = '0', s = '0'] = match
  return Number(h) * SECONDS_PER_HOUR + Number(m) * SECONDS_PER_MINUTE + Number(s)
}

const YOUTUBE = /(?:youtube\.com\/watch\?(?:.*&)?v=|youtu\.be\/)([\w-]{11})/

/** Embeds `youtube.com/watch?v=…` and `youtu.be/…` through youtube-nocookie.com, keeping `t=` or `start=`. */
export const youtubeEmbed: EmbedResolver = src => {
  const id = YOUTUBE.exec(src)?.[1]
  if (id === undefined) return null
  const time = /[?&#](?:t|start)=([\dhms]+)/.exec(src)?.[1]
  const start = time === undefined ? null : seconds(time)
  return `https://www.youtube-nocookie.com/embed/${id}${start === null || start === 0 ? '' : `?start=${String(start)}`}`
}

const VIMEO = /(?:\/\/(?:www\.)?vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)/

/** Embeds `vimeo.com/…` without tracking, keeping a `#t=` start time. */
export const vimeoEmbed: EmbedResolver = src => {
  const id = VIMEO.exec(src)?.[1]
  if (id === undefined) return null
  const time = /#t=([\dhms]+)/.exec(src)?.[1]
  return `https://player.vimeo.com/video/${id}?dnt=1${time === undefined ? '' : `#t=${time}`}`
}

/** The lower-case extension of the URL's last path segment, without its query or fragment. */
const extensionOf = (src: string): string => {
  const path = src.split(/[?#]/, 1)[0] ?? ''
  const name = path.slice(path.lastIndexOf('/') + 1)
  const dot = name.lastIndexOf('.')
  return dot === -1 ? '' : name.slice(dot + 1).toLowerCase()
}

const KINDS_BY_TYPE: ReadonlyMap<string, MediaKind> = new Map([
  ['audio', 'audio'],
  ['video', 'video'],
  ['image', 'image'],
])

/** The kind a MIME type names, or `null` for one that is not media. */
export const kindOfType = (type: string): MediaKind | null => {
  const top = type.split('/', 1)[0]?.toLowerCase() ?? ''
  return KINDS_BY_TYPE.get(top) ?? null
}

/**
 * What `![](src)` is drawn as: an embed resolver's frame, the host's `mediaKind`, a `data:` URL's
 * MIME type, the path's extension, and otherwise an image, in that order.
 */
export const resolveMedia = (src: string, { embeds, mediaKind }: MediaOptions): ResolvedMedia => {
  for (const resolve of embeds) {
    const url = resolve(src)
    if (url !== null && url !== '') return { kind: 'embed', url }
  }
  const hosted = mediaKind?.(src) ?? null
  if (hosted !== null) return { kind: hosted, url: src }
  const data = /^data:([^;,]+)/i.exec(src)?.[1]
  const typed = data === undefined ? null : kindOfType(data)
  if (typed !== null) return { kind: typed, url: src }
  const extension = extensionOf(src)
  if (AUDIO.has(extension)) return { kind: 'audio', url: src }
  if (VIDEO.has(extension)) return { kind: 'video', url: src }
  return { kind: 'image', url: src }
}

/** The default embed resolvers: YouTube and Vimeo. */
export const DEFAULT_EMBEDS: readonly EmbedResolver[] = [youtubeEmbed, vimeoEmbed]
