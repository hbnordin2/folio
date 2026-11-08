import { type MediaKind, type MediaOptions, resolveMedia, vimeoEmbed, youtubeEmbed } from '@folio-editor/core'
import fc from 'fast-check'
import { describe, expect, it } from 'vitest'

const defaults: MediaOptions = { embeds: [youtubeEmbed, vimeoEmbed], mediaKind: null }

describe('resolveMedia', () => {
  it('resolveMedia chooses the kind from the URL', () => {
    const kinds = (urls: readonly string[], options = defaults): MediaKind[] =>
      urls.map(url => resolveMedia(url, options).kind)
    expect(kinds(['a.mp3', 'rec/standup.M4A?v=2', 'x/voice.opus#t=3', 'b.WAV', 'c.flac'])).toEqual([
      'audio',
      'audio',
      'audio',
      'audio',
      'audio',
    ])
    expect(kinds(['demo.mp4#t=12', 'clip.MOV?x=1', 'rec.webm', 'film.mkv'])).toEqual([
      'video',
      'video',
      'video',
      'video',
    ])
    expect(kinds(['data:audio/mpeg;base64,AA', 'data:video/mp4,AA', 'data:image/png;base64,AA'])).toEqual([
      'audio',
      'video',
      'image',
    ])
    expect(kinds(['pic.png', 'https://x.dev/files/8f3a', 'mp3', 'https://x.dev/a.mp3/page', ''])).toEqual([
      'image',
      'image',
      'image',
      'image',
      'image',
    ])
    // Embed resolvers come first; the host's mediaKind comes before data: types and extensions.
    expect(kinds(['https://youtu.be/dQw4w9WgXcQ', 'https://vimeo.com/76979871'])).toEqual(['embed', 'embed'])
    const hosted: MediaOptions = {
      ...defaults,
      mediaKind: (src: string) => (src.startsWith('/files/') ? ('audio' as const) : null),
    }
    expect(kinds(['/files/8f3a', '/files/a.mp4', 'data:video/mp4,AA', 'b.mp4'], hosted)).toEqual([
      'audio',
      'audio',
      'video',
      'video',
    ])
  })

  it('YouTube and Vimeo keep their start times', () => {
    expect(youtubeEmbed('https://youtu.be/dQw4w9WgXcQ?t=1m2s')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=62',
    )
    expect(youtubeEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=42',
    )
    expect(youtubeEmbed('https://www.youtube.com/watch?list=x&v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
    expect(vimeoEmbed('https://vimeo.com/76979871#t=30s')).toBe('https://player.vimeo.com/video/76979871?dnt=1#t=30s')
    expect(vimeoEmbed('https://vimeo.com/channels/x')).toBeNull()
  })

  it('any URL resolves to one kind, and only an embed changes the address', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.webUrl()), src => {
        const { kind, url } = resolveMedia(src, defaults)
        expect(['image', 'audio', 'video', 'embed']).toContain(kind)
        expect(kind === 'embed' || url === src).toBe(true)
      }),
    )
  })
})
