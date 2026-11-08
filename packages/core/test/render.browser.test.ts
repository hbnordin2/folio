import '@folio-editor/core/style.css'
import { Extension, renderToHTML, StarterKit } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'

const parse = (html: string): HTMLElement => {
  const host = document.createElement('div')
  host.innerHTML = html
  return host
}

describe('renderToHTML', () => {
  it('draws a document with the editor’s classes and no syntax', () => {
    const host = parse(
      renderToHTML('# Title\n\nSome **bold** and a [link](https://a.dev).\n\n- one\n- two\n\n> [!tip] Note\n> body', [
        StarterKit,
      ]),
    )
    const root = host.firstElementChild
    expect(root?.classList.contains('folio')).toBe(true)
    expect(host.querySelector('.folio-strong')?.textContent).toBe('bold')
    expect(host.querySelector('.folio-link')?.textContent).toBe('link')
    expect(host.textContent).not.toContain('**')
    expect(host.textContent).not.toContain('](')
    expect(host.querySelectorAll('.cm-line.folio-callout')).toHaveLength(2)
    expect(host.querySelector('.folio-callout-head')).not.toBeNull()
    expect(host.querySelector('.cm-line')?.textContent).toBe('Title')
  })

  it('includes global attributes and block widgets such as tables', () => {
    const Ids = Extension.create({
      name: 'ids',
      addGlobalAttributes: () => [{ types: ['heading'], attributes: () => ({ 'data-anchor': 'yes' }) }],
    })
    const host = parse(renderToHTML('## H\n\n| a | b |\n| - | - |\n| 1 | 2 |', [StarterKit, Ids]))
    expect(host.querySelector('[data-anchor="yes"]')?.textContent).toBe('H')
    expect(host.querySelectorAll(':scope .folio-table td')).toHaveLength(2)
    expect(host.textContent).not.toContain('| - |')
  })

  it('escapes the text it writes', () => {
    const host = parse(renderToHTML('a < b & "c"', [StarterKit]))
    expect(host.textContent).toBe('a < b & "c"')
    expect(host.querySelector('b')).toBeNull()
  })
})
