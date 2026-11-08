import { Image, renderToHTML, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { focusAt, makeEditor, until } from './helpers.ts'

const SAMPLE_RATE = 8000

/** A tenth of a second of silence as a WAV file: 16-bit mono PCM. */
const silentWav = (): Blob => {
  const samples = SAMPLE_RATE / 10
  const view = new DataView(new ArrayBuffer(44 + samples * 2))
  const ascii = (at: number, text: string): void => {
    for (let i = 0; i < text.length; i++) view.setUint8(at + i, text.codePointAt(i) ?? 0)
  }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + samples * 2, true)
  ascii(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, SAMPLE_RATE, true)
  view.setUint32(28, SAMPLE_RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, samples * 2, true)
  return new Blob([view.buffer], { type: 'audio/wav' })
}

describe('media', () => {
  it('audio and video URLs draw players', () => {
    const editor = makeEditor('Intro\n\n![Standup](rec/standup.M4A?v=2)\n\n![](demo.mp4#t=12 "Demo")')
    const audio = editor.view.dom.querySelector('audio')
    const video = editor.view.dom.querySelector('video')
    expect(audio?.controls).toBe(true)
    expect(audio?.getAttribute('aria-label')).toBe('Standup')
    expect(audio?.getAttribute('src')).toBe('rec/standup.M4A?v=2')
    expect(video?.getAttribute('src')).toBe('demo.mp4#t=12')
    expect(video?.title).toBe('Demo')
    expect(video?.preload).toBe('metadata')
  })

  it('a host mediaKind option places URLs without an extension', () => {
    const editor = makeEditor('Intro\n\n![](/files/8f3a)', {
      extensions: [StarterKit.configure({ image: false }), Image.configure({ mediaKind: () => 'video' })],
    })
    expect(editor.view.dom.querySelector('video')?.getAttribute('src')).toBe('/files/8f3a')
  })

  it('a blob URL that is not an image is drawn as a player', async () => {
    const url = URL.createObjectURL(silentWav())
    const md = `Intro\n\n![Memo](${url})`
    const editor = makeEditor(md)
    await until(() => editor.view.dom.querySelector('audio') !== null)
    expect(editor.view.dom.querySelector('audio')?.getAttribute('aria-label')).toBe('Memo')
    expect(editor.view.dom.querySelector('img.folio-image')).toBeNull()
    expect(editor.getMarkdown()).toBe(md)
    URL.revokeObjectURL(url)
  })

  it.each(['live', 'document'] as const)('clicking a player keeps the cursor and the Markdown (%s)', async mode => {
    const md = 'Intro\n\n![Memo](memo.mp3)'
    const editor = makeEditor(md, { mode })
    await focusAt(editor, 2)
    const audio = editor.view.dom.querySelector('audio')
    if (!audio) throw new Error('no player is drawn')
    for (const type of ['mousedown', 'mouseup', 'click'] as const) {
      audio.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }))
    }
    expect(editor.state.selection.main.head).toBe(2)
    expect(editor.getMarkdown()).toBe(md)
    expect(editor.view.dom.querySelector('audio')).toBe(audio)
  })

  it('pasted audio and video HTML become Markdown', () => {
    const editor = makeEditor('')
    const data = new DataTransfer()
    data.setData('text/html', '<video title="Demo"><source src="demo.mp4"></video><p><audio src="a.mp3"></audio></p>')
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(editor.getMarkdown()).toBe('![Demo](demo.mp4)\n\n![](a.mp3)')
  })

  it('renderToHTML draws players', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToHTML('![](demo.webm)\n\n![x](https://youtu.be/dQw4w9WgXcQ?t=5)', [StarterKit])
    const video = host.querySelector('video')
    expect(video?.getAttribute('src')).toBe('demo.webm')
    expect(video?.hasAttribute('controls')).toBe(true)
    expect(host.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?start=5',
    )
  })
})
