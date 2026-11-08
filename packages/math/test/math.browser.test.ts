import { Editor, StarterKit } from '@folio-editor/core'
import { blockMathSyntax, inlineMathSyntax, Mathematics } from '@folio-editor/math'
import { GFM, parser } from '@lezer/markdown'
import { afterEach, describe, expect, it } from 'vitest'

const editors: Editor[] = []
afterEach(() => {
  for (const e of editors) e.destroy()
  editors.length = 0
  document.body.replaceChildren()
})

function makeEditor(content: string): Editor {
  const element = document.createElement('div')
  document.body.append(element)
  const editor = new Editor({ element, content, extensions: [StarterKit, Mathematics] })
  editors.push(editor)
  return editor
}

const dialect = parser.configure([GFM, inlineMathSyntax, blockMathSyntax])
const names = (md: string): string[] => {
  const out: string[] = []
  dialect.parse(md).iterate({
    enter: n => {
      if (n.name === 'InlineMath' || n.name === 'BlockMath') out.push(`${n.name}[${md.slice(n.from, n.to)}]`)
    },
  })
  return out
}

describe('math syntax', () => {
  it('reads $x$ but leaves prices alone', () => {
    expect(names('a $x^2$ b, costs $5 and $10')).toEqual(['InlineMath[$x^2$]'])
  })

  it('needs no space just inside the dollars', () => {
    expect(names('$ x $')).toEqual([])
  })

  it('reads display math on its own lines and on one line', () => {
    expect(names('$$\na\n$$\n\n$$b$$')).toEqual(['BlockMath[$$\na\n$$]', 'BlockMath[$$b$$]'])
  })
})

describe('math rendering', () => {
  it('renders inline math with KaTeX', () => {
    const editor = makeEditor(String.raw`e is $e^{i\pi}$`)
    expect(editor.view.contentDOM.querySelector(':scope .folio-math-inline .katex')).not.toBeNull()
  })

  it('renders display math, and shows the KaTeX error instead of throwing on bad input', () => {
    const editor = makeEditor('$$\n\\frac{1}{\n$$')
    expect(editor.view.contentDOM.querySelector('.folio-math-error')).not.toBeNull()
  })

  it('insertBlockMath puts the cursor inside the block', () => {
    const editor = makeEditor('')
    editor.commands.insertBlockMath()
    expect(editor.getMarkdown()).toBe('$$\n\n$$')
    expect(editor.state.selection.main.head).toBe(3)
  })

  it('in document mode, a click on drawn math shows its TeX to edit', async () => {
    const editor = makeEditor(String.raw`e is $e^{i\pi}$ ok`)
    editor.setMode('document')
    const math = editor.view.contentDOM.querySelector<HTMLElement>(':scope .folio-math-inline')
    expect(math).not.toBeNull()
    math?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    await expect.poll(() => editor.view.contentDOM.textContent).toContain('$e^{i')
  })
})
