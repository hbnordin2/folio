import { htmlToMarkdown } from '@folio-editor/core'
import { describe, expect, it } from 'vitest'
import { makeEditor } from './helpers.ts'

describe('htmlToMarkdown', () => {
  it.each([
    ['<h2>Title</h2><p>Text</p>', '## Title\n\nText'],
    ['<p><strong>b</strong> <em>i</em> <s>s</s> <mark>m</mark> <code>c</code></p>', '**b** *i* ~~s~~ ==m== `c`'],
    ['<p><a href="https://x.dev/a b">link</a></p>', '[link](https://x.dev/a%20b)'],
    ['<ul><li>a<ul><li>nested</li></ul></li><li>b</li></ul>', '- a\n  - nested\n- b'],
    ['<ol start="3"><li>c</li><li>d</li></ol>', '3. c\n4. d'],
    ['<ul><li><input type="checkbox" checked> done</li></ul>', '- [x] done'],
    ['<blockquote><p>q</p></blockquote>', '> q'],
    ['<pre><code class="language-js">a\n`b`</code></pre>', '```js\na\n`b`\n```'],
    ['<hr>', '---'],
    ['<p><img src="https://x.dev/i.png" alt="pic"></p>', '![pic](https://x.dev/i.png)'],
  ])('converts %s', (html, markdown) => {
    expect(htmlToMarkdown(html)).toBe(markdown)
  })

  it('bins what the dialect cannot express and keeps the text', () => {
    expect(htmlToMarkdown('<p><u>under</u> <span style="color:red">red</span> <font size="7">big</font></p>')).toBe(
      'under red big',
    )
  })

  it('flattens merged table cells into a GFM grid and escapes pipes', () => {
    expect(
      htmlToMarkdown('<table><tr><td colspan="2">Merged</td></tr><tr><td>a|b</td><td><b>c</b></td></tr></table>'),
    ).toBe('| Merged |  |\n| --- | --- |\n| a\\|b | **c** |')
  })

  it('reads Google Docs: an outer normal-weight <b> and marks as inline styles', () => {
    const html =
      '<b style="font-weight:normal" id="docs-internal-guid-1"><p><span style="font-weight:700">Bold</span> and <span style="font-style:italic">it</span></p><ul><li><p>One</p></li></ul></b>'
    expect(htmlToMarkdown(html)).toBe('**Bold** and *it*\n\n- One')
  })

  it('escapes Markdown characters in plain text, so pasted prose stays prose', () => {
    expect(htmlToMarkdown('<p>2 * 3 [sic] a_b</p>')).toBe(String.raw`2 \* 3 \[sic\] a\_b`)
  })

  it('drops script and style, and javascript: links', () => {
    expect(htmlToMarkdown('<script>x()</script><style>p{}</style><p><a href="javascript:alert(1)">t</a></p>')).toBe('t')
  })
})

describe('pasting into the editor', () => {
  it('inserts converted Markdown when the clipboard has HTML', () => {
    const editor = makeEditor('')
    const data = new DataTransfer()
    data.setData('text/html', '<h1>Hi</h1><p><b>there</b></p>')
    data.setData('text/plain', 'Hi there')
    editor.view.contentDOM.dispatchEvent(
      new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
    )
    expect(editor.getMarkdown()).toBe('# Hi\n\n**there**')
  })
})
