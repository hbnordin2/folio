import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, type EditorOptions, renderToHTML, StarterKit } from '@folio-editor/core'
import { SimpleEditor, type SimpleEditorProps } from '@folio-editor/ui'
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const mount = async (content: string, props: SimpleEditorProps = {}): Promise<{ markdown: () => string }> => {
  let markdown = content
  await render(
    <SimpleEditor
      content={content}
      onChange={md => {
        markdown = md
      }}
      {...props}
    />,
  )
  return { markdown: () => markdown }
}

const openBlockMenu = async (index: number): Promise<void> => {
  const line = document.querySelectorAll<HTMLElement>('.cm-line')[index]
  if (!line) throw new Error('no such line')
  const box = line.getBoundingClientRect()
  document
    .querySelector('.cm-editor')
    ?.dispatchEvent(
      new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 2, clientY: box.top + box.height / 2 }),
    )
  const handle = document.querySelector('.folio-drag-handle.is-visible')
  if (!handle) throw new Error('no handle shows')
  handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  await expect.element(page.getByRole('menu', { name: 'Block options' })).toBeInTheDocument()
}

const COPY = 'Copy link to heading'

const editorWith = (options: EditorOptions): Editor => {
  const editor = new Editor({ extensions: [StarterKit], ...options })
  onTestFinished(() => {
    editor.destroy()
  })
  return editor
}

const spyClipboard = () => vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()

const openCard = async (): Promise<void> => {
  await page.getByText('go', { exact: true }).click()
  await expect.element(page.getByRole('dialog', { name: 'Link' })).toBeVisible()
}

describe('heading links', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('copying the link', async () => {
    const write = spyClipboard()
    const { markdown } = await mount('## Next steps')
    await openBlockMenu(0)
    await page.getByRole('menuitem', { name: COPY }).click()
    await vi.waitFor(() => {
      expect(write).toHaveBeenCalledWith('#next-steps')
    })
    expect(markdown()).toBe('## Next steps')
  })

  it("the host's URL", async () => {
    const write = spyClipboard()
    await mount('## Next steps', { headingLink: slug => `https://a.dev/doc#${slug}` })
    await openBlockMenu(0)
    await page.getByRole('menuitem', { name: COPY }).click()
    await vi.waitFor(() => {
      expect(write).toHaveBeenCalledWith('https://a.dev/doc#next-steps')
    })
  })

  it('a paragraph has no such item', async () => {
    await mount('plain text')
    await openBlockMenu(0)
    await expect.element(page.getByRole('menuitem', { name: /^Duplicate/ })).toBeVisible()
    await expect.element(page.getByRole('menuitem', { name: COPY })).not.toBeInTheDocument()
  })

  it('following a link', async () => {
    const open = vi.spyOn(globalThis, 'open').mockReturnValue(null)
    await mount('[go](#next-steps)\n\nSome text\n\n## Next steps')
    await openCard()
    document.querySelector<HTMLElement>('.folio-ui-link-card-href')?.click()
    await vi.waitFor(() => {
      const caret = getSelection()?.anchorNode?.parentElement?.closest('.cm-line')
      expect(caret?.classList.contains('folio-heading')).toBe(true)
    })
    expect(open).not.toHaveBeenCalled()
  })

  it('a slug with no heading', async () => {
    const open = vi.spyOn(globalThis, 'open').mockReturnValue(null)
    await mount('[go](#nothing)\n\n## Next steps')
    await openCard()
    document.querySelector<HTMLElement>('.folio-ui-link-card-href')?.click()
    expect(open).not.toHaveBeenCalled()
    expect(getSelection()?.anchorNode?.parentElement?.closest('.cm-line')?.classList.contains('folio-heading')).toBe(
      false,
    )
  })

  it('the host follows a hash', () => {
    const editor = editorWith({ content: 'text\n\n## Next steps' })
    expect(editor.commands.scrollToHeading('next-steps')).toBe(true)
    expect(editor.state.selection.main.head).toBe('text\n\n## Next steps'.length)
  })

  it('the exported page', () => {
    expect(renderToHTML('## Next steps', [StarterKit])).toContain('id="next-steps"')
  })

  it("the editor's lines", () => {
    const element = document.createElement('div')
    document.body.append(element)
    editorWith({ element, content: '## Next steps' })
    expect(element.querySelector('[id="next-steps"]')).toBeNull()
    element.remove()
  })
})
