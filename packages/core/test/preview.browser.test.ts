import {
  BubbleMenu,
  Placeholder,
  SlashCommand,
  type SlashItem,
  StarterKit,
  type SuggestionProps,
} from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import { focusAt, indexIn, makeEditor, until, visibleText } from './helpers.ts'

describe('cursor reveal', () => {
  it('hides inline syntax until the cursor touches the element', async () => {
    const editor = makeEditor('a **bold** and *it* b')
    expect(visibleText(editor)).toBe('a bold and it b')
    await focusAt(editor, indexIn(editor, 'bold', 1))
    expect(visibleText(editor)).toBe('a **bold** and it b')
  })

  it('reveals a block marker only on the cursor line', async () => {
    const editor = makeEditor('# One\n\n## Two')
    await focusAt(editor, indexIn(editor, 'Two'))
    expect(visibleText(editor)).toBe('One\n\n## Two')
    expect(editor.view.contentDOM.querySelector('.folio-heading-2')).not.toBeNull()
  })

  it('shows everything rendered while the editor is not focused', async () => {
    const editor = makeEditor('**x**')
    await focusAt(editor, 2)
    editor.view.contentDOM.blur()
    await until(() => !editor.isFocused)
    expect(visibleText(editor)).toBe('x')
  })

  it('hides a link URL and keeps its text, with the URL on the element', () => {
    const editor = makeEditor('see [docs](https://folio.dev) now')
    expect(visibleText(editor)).toBe('see docs now')
    expect(editor.view.contentDOM.querySelector<HTMLElement>('.folio-link')?.dataset['href']).toBe('https://folio.dev')
  })

  it('applies configured HTMLAttributes to what an extension draws', () => {
    const editor = makeEditor('**x**', {
      extensions: [StarterKit.configure({ bold: { HTMLAttributes: { class: 'font-black' } } })],
    })
    const strong = editor.view.contentDOM.querySelector('.folio-strong')
    expect(strong?.classList.contains('font-black')).toBe(true)
  })
})

describe('lists and tasks', () => {
  it('draws bullets in place of list markers', () => {
    const editor = makeEditor('- a\n- b')
    expect(editor.view.contentDOM.querySelectorAll('.folio-bullet')).toHaveLength(2)
  })

  it('clicking a checkbox writes [x] into the Markdown, and clicking again writes [ ]', () => {
    const editor = makeEditor('- [ ] task')
    const box = (): HTMLInputElement => {
      const el = editor.view.contentDOM.querySelector<HTMLInputElement>(':scope .folio-task-checkbox input')
      if (!el) throw new Error('no checkbox')
      return el
    }
    box().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(editor.getMarkdown()).toBe('- [x] task')
    box().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(editor.getMarkdown()).toBe('- [ ] task')
  })
})

describe('callouts', () => {
  it('draws the callout head and hides every > while the cursor is elsewhere', () => {
    const editor = makeEditor('> [!tip] Title\n> body\n> more')
    expect(visibleText(editor)).toBe('Title\nbody\nmore')
    // The head draws the type's icon as an SVG before the title.
    expect(editor.view.contentDOM.querySelector(':scope .folio-callout-head svg.folio-callout-icon')).not.toBeNull()
    expect(editor.view.contentDOM.querySelector('.folio-callout-tip')).not.toBeNull()
  })

  it('folds a [!type]- callout, and the toggle writes + into the Markdown', () => {
    const editor = makeEditor('> [!note]- Toggle\n> hidden body')
    expect(visibleText(editor)).not.toContain('hidden body')
    editor.view.contentDOM
      .querySelector('.folio-callout-toggle')
      ?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    expect(editor.getMarkdown()).toBe('> [!note]+ Toggle\n> hidden body')
    expect(visibleText(editor)).toContain('hidden body')
  })
})

describe('code blocks', () => {
  it('replaces the opening fence with its language and a copy button, and hides the closing fence', () => {
    const editor = makeEditor('```ts\nlet a = 1\n```')
    expect(editor.view.contentDOM.querySelector('.folio-codeblock-language')?.textContent).toBe('ts')
    expect(visibleText(editor)).toBe('Copyts\nlet a = 1\n')
    expect(editor.view.contentDOM.querySelector(':scope .folio-codeblock-copy')?.getAttribute('aria-label')).toBe(
      'Copy code',
    )
  })
})

describe('tables', () => {
  const md = '| a | b |\n| - | - |\n| 1 | **2** |'

  it('renders a grid whose cells render their inline Markdown', () => {
    const editor = makeEditor(md)
    const cells = editor.view.contentDOM.querySelectorAll('.folio-table-cell')
    expect(cells).toHaveLength(4)
    expect(cells[3]?.querySelector('.folio-strong')?.textContent).toBe('2')
  })

  it('typing in a cell rewrites the pipe table, and the cell shows no syntax', async () => {
    const editor = makeEditor(md, { mode: 'document' })
    const cell = editor.view.contentDOM.querySelector<HTMLElement>('.folio-table-cell[data-row="0"][data-column="1"]')
    if (!cell) throw new Error('no cell')
    cell.focus()
    expect(cell.textContent).toBe('2')
    await userEvent.keyboard('2')
    expect(editor.getMarkdown()).toBe('| a   | b      |\n| --- | ------ |\n| 1   | **22** |')
    expect(cell.textContent).toBe('22')
    expect(editor.view.contentDOM.querySelector('.folio-table-cell[data-row="0"][data-column="1"]')).toBe(cell)
  })

  it('Enter in the last row adds a row and focuses it', async () => {
    const editor = makeEditor(md)
    const last = editor.view.contentDOM.querySelector<HTMLElement>('.folio-table-cell[data-row="0"][data-column="0"]')
    last?.focus()
    await userEvent.keyboard('{Enter}')
    expect(editor.getMarkdown().split('\n')).toHaveLength(4)
    await until(() => document.activeElement?.closest<HTMLElement>('.folio-table-cell')?.dataset['row'] === '1')
  })

  it('writes compact rows when formatting is compact', () => {
    const editor = makeEditor(md, { extensions: [StarterKit.configure({ table: { formatting: 'compact' } })] })
    editor.commands.setMarkdown('')
    editor.commands.insertTable({ rows: 1, columns: 2 })
    expect(editor.getMarkdown()).toBe('|  |  |\n| --- | --- |\n|  |  |')
  })
})

describe('media and raw HTML', () => {
  it('shows an image in place of ![alt](src)', () => {
    const editor = makeEditor('![a cat](https://example.com/cat.png)')
    const img = editor.view.contentDOM.querySelector<HTMLImageElement>('img.folio-image')
    expect([img?.getAttribute('src'), img?.alt]).toEqual(['https://example.com/cat.png', 'a cat'])
  })

  it('embeds a YouTube URL through youtube-nocookie', () => {
    const editor = makeEditor('![](https://www.youtube.com/watch?v=dQw4w9WgXcQ)')
    expect(editor.view.contentDOM.querySelector('iframe')?.getAttribute('src')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
  })

  it('flags raw HTML instead of rendering it', () => {
    const editor = makeEditor('a <u>b</u> c')
    expect(editor.view.contentDOM.querySelectorAll('.folio-html')).toHaveLength(2)
    expect(editor.view.contentDOM.querySelector('u')).toBeNull()
  })
})

describe('inline syntax across a line break', () => {
  it('opens, moves through and saves in every mode', async () => {
    for (const mode of ['live', 'document'] as const) {
      for (const md of ['![\na]', '![a\nb](c)', '[a](b\n"c")', '[a\nb](c)']) {
        const editor = makeEditor(md, { mode })
        await focusAt(editor, 0)
        await focusAt(editor, md.length)
        expect(editor.getMarkdown()).toBe(md)
      }
    }
  })

  it('draws an image whose text holds a line break, and hides its syntax', () => {
    const editor = makeEditor('![a\nb](c.png)')
    expect(editor.view.contentDOM.querySelector('.folio-image')?.getAttribute('src')).toBe('c.png')
    expect(visibleText(editor)).not.toContain('](')
  })

  it("hides a link's destination when its title is on the next line", () => {
    expect(visibleText(makeEditor('[a](b\n"c")'))).toBe('a\n')
  })
})

describe('placeholder', () => {
  it('shows on an empty document and goes once there is text', () => {
    const editor = makeEditor('', { extensions: [StarterKit, Placeholder.configure({ placeholder: 'Write…' })] })
    expect(editor.view.contentDOM.querySelector('.folio-placeholder')?.textContent).toBe('Write…')
    editor.commands.setMarkdown('x')
    expect(editor.view.contentDOM.querySelector('.folio-placeholder')).toBeNull()
  })
})

describe('slash command', () => {
  it('starts, filters, runs the chosen item, and exits', async () => {
    const events: string[] = []
    let latest: SuggestionProps<SlashItem> | null = null
    const editor = makeEditor('', {
      extensions: [
        StarterKit,
        SlashCommand.configure({
          render: () => ({
            onStart: p => {
              events.push(`start:${p.query}`)
              latest = p
            },
            onUpdate: p => {
              events.push(`update:${p.query}:${p.items.map(i => i.title).join(',')}`)
              latest = p
            },
            onExit: () => {
              events.push('exit')
            },
          }),
        }),
      ],
    })
    await focusAt(editor, 0)
    editor.view.dispatch({ changes: { from: 0, insert: '/' }, selection: { anchor: 1 } })
    await until(() => events.length === 1)
    editor.view.dispatch({ changes: { from: 1, insert: 'h2' }, selection: { anchor: 3 } })
    await until(() => events.length === 2)
    const props = latest as SuggestionProps<SlashItem> | null
    const item = props?.items[0]
    if (!props || !item) throw new Error('no suggestion')
    props.command(item)
    expect(events).toEqual(['start:', 'update:h2:Heading 2', 'exit'])
    expect(editor.getMarkdown()).toBe('## ')
  })
})

describe('bubble menu', () => {
  it('shows the element over a selection while focused, and hides it otherwise', async () => {
    const element = document.createElement('div')
    element.textContent = 'menu'
    document.body.append(element)
    const editor = makeEditor('hello world', { extensions: [StarterKit, BubbleMenu.configure({ element })] })
    await focusAt(editor, 0)
    expect(element.dataset['state']).toBe('closed')
    editor.view.dispatch({ selection: { anchor: 0, head: 5 } })
    await until(() => element.dataset['state'] === 'open')
    editor.view.dispatch({ selection: { anchor: 0 } })
    await until(() => element.dataset['state'] === 'closed')
    expect(element.style.visibility).toBe('hidden')
  })
})

describe('code highlighting', () => {
  it('marks tokens of a known fence language with tok- classes for the stylesheet', async () => {
    const { languages } = await import('@codemirror/language-data')
    const editor = makeEditor('```js\nconst a = "s"\n```', {
      extensions: [StarterKit.configure({ codeBlock: { languages } })],
    })
    await until(() => editor.view.contentDOM.querySelector(':scope .folio-codeblock .tok-keyword') !== null)
    expect(editor.view.contentDOM.querySelector(':scope .folio-codeblock .tok-string')?.textContent).toBe('"s"')
  })
})
