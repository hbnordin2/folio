import { type DOMHandlers, type Editor, Extension, type FeatureNode, FileHandler, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { indexIn, makeEditor, until } from './helpers.ts'

/** A click at the screen position of document position `pos`. */
const clickAt = (editor: Editor, pos: number): void => {
  const coords = editor.view.coordsAtPos(pos)
  if (!coords) throw new Error(`position ${String(pos)} is not drawn`)
  editor.view.contentDOM.dispatchEvent(
    new MouseEvent('click', { clientX: coords.left + 1, clientY: (coords.top + coords.bottom) / 2, bubbles: true }),
  )
}

const pasteEvent = (data: DataTransfer): ClipboardEvent =>
  new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })

const transfer = (files: readonly File[], text = ''): DataTransfer => {
  const data = new DataTransfer()
  if (text !== '') data.setData('text/plain', text)
  for (const file of files) data.items.add(file)
  return data
}

/** An upload that serves every file from a CDN under its own name. */
const cdnUpload = async (file: File): Promise<string> => `https://cdn.example/${file.name}`

const png = (name: string): File => new File(['x'], name, { type: 'image/png' })

const handlerExtension = (name: string, priority: number, handlers: DOMHandlers): Extension =>
  Extension.create({ name, priority, addDOMHandlers: () => handlers })

describe('DOM handlers', () => {
  it('a click handler gets the feature at the click', async () => {
    const clicked: (FeatureNode | null)[] = []
    const editor = makeEditor('Go [docs](https://a.example) now', {
      handlers: {
        click: ({ node }) => {
          clicked.push(node)
          return false
        },
      },
    })
    editor.focusNow(0)
    await until(() => editor.view.coordsAtPos(indexIn(editor, 'docs', 2)) !== null)
    clickAt(editor, indexIn(editor, 'docs', 2))
    expect(clicked).toHaveLength(1)
    expect(clicked[0]).toMatchObject({ name: 'link', from: 3, to: 28 })
    expect(clicked[0]?.fields['href']).toBe('https://a.example')
  })

  it('the editor option runs first and true stops the rest', () => {
    const calls: string[] = []
    const record = (name: string, result: boolean) => () => {
      calls.push(name)
      return result
    }
    const editor = makeEditor('text', {
      handlers: { keydown: record('option', true) },
      extensions: [
        StarterKit,
        handlerExtension('low', 50, { keydown: record('low', false) }),
        handlerExtension('high', 200, { keydown: record('high', false) }),
      ],
    })
    const event = new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true })
    editor.view.contentDOM.dispatchEvent(event)
    expect(calls).toEqual(['option'])
    expect(event.defaultPrevented).toBe(true)

    calls.length = 0
    const second = makeEditor('text', {
      extensions: [
        StarterKit,
        handlerExtension('low', 50, { keydown: record('low', false) }),
        handlerExtension('high', 200, { keydown: record('high', false) }),
      ],
    })
    second.view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true }))
    expect(calls).toEqual(['high', 'low'])
  })

  it('a paste handler that returns true takes the paste', () => {
    const pasted: string[] = []
    const editor = makeEditor('', {
      handlers: { paste: ({ markdown }) => markdown === 'taken' },
      onPaste: ({ markdown }) => {
        pasted.push(markdown)
      },
    })
    editor.view.contentDOM.dispatchEvent(pasteEvent(transfer([], 'taken')))
    expect(editor.getMarkdown()).toBe('')
    expect(pasted).toEqual([])
    editor.view.contentDOM.dispatchEvent(pasteEvent(transfer([], 'kept')))
    expect(pasted).toEqual(['kept'])
    expect(editor.getMarkdown()).toBe('kept')
  })

  it('the delete event reports removed text', () => {
    const deleted: { from: number; to: number; text: string }[] = []
    const editor = makeEditor('**bold** text', {
      onDelete: ({ from, to, text }) => {
        deleted.push({ from, to, text })
      },
    })
    editor.view.dispatch({ changes: { from: 2, to: 6 } })
    expect(deleted).toEqual([{ from: 2, to: 6, text: 'bold' }])
  })
})

describe('FileHandler', () => {
  it('a dropped image is uploaded and inserted where it landed', async () => {
    // The upload finishes only once the test opens the gate, after it has edited the document.
    const gate = { open: false }
    const upload = async (): Promise<string> => {
      await until(() => gate.open)
      return 'https://cdn.example/a b.png'
    }
    const dropped: number[] = []
    const editor = makeEditor('First line\n\nSecond line', {
      onDrop: ({ pos }) => {
        dropped.push(pos)
      },
      extensions: [StarterKit, FileHandler.configure({ upload })],
    })
    const target = indexIn(editor, 'Second')
    const coords = editor.view.coordsAtPos(target)
    if (!coords) throw new Error('the drop target is not drawn')
    const drop = new DragEvent('drop', {
      dataTransfer: transfer([png('a.png')]),
      clientX: coords.left,
      clientY: (coords.top + coords.bottom) / 2,
      bubbles: true,
      cancelable: true,
    })
    editor.view.contentDOM.dispatchEvent(drop)
    expect(drop.defaultPrevented).toBe(true)
    expect(dropped).toEqual([target])
    editor.view.dispatch({ changes: { from: 0, insert: 'New ' } })
    gate.open = true
    await until(() => editor.getMarkdown().includes('!['))
    expect(editor.getMarkdown()).toBe('New First line\n\n![](<https://cdn.example/a b.png>)Second line')
  })

  it('files that are not accepted or fail to upload insert nothing', async () => {
    // A server that is offline: every upload fails.
    const attempted: string[] = []
    const upload = async (file: File): Promise<string> => {
      attempted.push(file.name)
      throw new Error(`offline: ${file.name}`)
    }
    const failed: string[] = []
    const onError = (error: unknown, file: File): void => {
      failed.push(`${file.name}: ${error instanceof Error ? error.message : 'unknown'}`)
    }
    const editor = makeEditor('', { extensions: [StarterKit, FileHandler.configure({ upload, onError })] })
    editor.view.contentDOM.dispatchEvent(pasteEvent(transfer([new File(['t'], 'notes.txt', { type: 'text/plain' })])))
    expect(attempted).toEqual([])
    editor.view.contentDOM.dispatchEvent(pasteEvent(transfer([png('b.png')])))
    expect(attempted).toEqual(['b.png'])
    await until(() => failed.length === 1)
    expect(failed).toEqual(['b.png: offline: b.png'])
    expect(editor.getMarkdown()).toBe('')
  })
  it('audio and video files are uploaded by default', async () => {
    const editor = makeEditor('', { extensions: [StarterKit, FileHandler.configure({ upload: cdnUpload })] })
    const files = [new File(['a'], 'a.mp3', { type: 'audio/mpeg' }), new File(['v'], 'v.mp4', { type: 'video/mp4' })]
    editor.view.contentDOM.dispatchEvent(pasteEvent(transfer(files)))
    await until(() => editor.getMarkdown() !== '')
    expect(editor.getMarkdown()).toBe('![](https://cdn.example/a.mp3)\n\n![](https://cdn.example/v.mp4)')
  })
})
