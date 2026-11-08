import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it, vi } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

/** Click the handle of the `index`th line of the editor. */
const openMenu = async (index: number): Promise<void> => {
  const line = document.querySelectorAll<HTMLElement>('.cm-line, .folio-table')[index]
  if (!line) throw new Error('no such line')
  const box = line.getBoundingClientRect()
  const editorRoot = document.querySelector('.cm-editor')
  editorRoot?.dispatchEvent(
    new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 2, clientY: box.top + box.height / 2 }),
  )
  const handle = document.querySelector('.folio-drag-handle.is-visible')
  if (!handle) throw new Error('no handle shows')
  handle.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
  await expect.element(page.getByRole('menu', { name: 'Block options' })).toBeInTheDocument()
}

const mount = async (content: string): Promise<{ markdown: () => string }> => {
  await page.viewport(1280, 800)
  let markdown = content
  await render(
    <SimpleEditor
      content={content}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return { markdown: () => markdown }
}

const tinted = (): Element | null => document.querySelector('.folio-block-highlight:not([hidden])')

describe('the block menu', () => {
  it('Turn into changes the block and closes the menu', async () => {
    const { markdown } = await mount('one\n\ntwo')
    await openMenu(0)
    await vi.waitFor(() => {
      expect(tinted()).not.toBeNull()
    })
    await page.getByRole('menuitem', { name: 'Turn into' }).click()
    await page.getByRole('menuitem', { name: 'Heading 2' }).click()
    await vi.waitFor(() => {
      expect(markdown()).toBe('## one\n\ntwo')
    })
    await expect.element(page.getByRole('menu', { name: 'Block options' })).not.toBeInTheDocument()
    await vi.waitFor(() => {
      expect(tinted()).toBeNull()
    })
    await vi.waitFor(() => {
      expect(document.activeElement?.classList.contains('cm-content')).toBe(true)
    })
  })

  it('the menu ticks the type and disables what cannot run', async () => {
    await mount('one\n\n| a |\n| - |\n| 1 |')
    await openMenu(0)
    await expect.element(page.getByRole('menuitem', { name: /Move up/ })).toHaveAttribute('data-disabled')
    await page.getByRole('menuitem', { name: 'Turn into' }).click()
    await expect.element(page.getByRole('menuitem', { name: 'Text' })).toHaveAttribute('data-active', 'true')
    await page.getByRole('menuitem', { name: 'Text' }).click()
    await expect.element(page.getByRole('menu', { name: 'Block options' })).not.toBeInTheDocument()
    await openMenu(2)
    await expect.element(page.getByRole('menuitem', { name: /Duplicate/ })).toBeInTheDocument()
    await expect.element(page.getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument()
    await expect.element(page.getByRole('menuitem', { name: 'Turn into' })).not.toBeInTheDocument()
  })

  it('Copy says so when the browser blocks the clipboard', async () => {
    const write = vi.spyOn(navigator.clipboard, 'write').mockRejectedValue(new Error('blocked'))
    const { markdown } = await mount('one\n\ntwo')
    await openMenu(0)
    await page.getByRole('menuitem', { name: 'Copy' }).click()
    await vi.waitFor(() => {
      expect(document.querySelector('[role="status"].folio-ui-toast')?.textContent).toContain('clipboard')
    })
    expect(markdown()).toBe('one\n\ntwo')
    write.mockRestore()
  })
})
