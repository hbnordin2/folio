import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const rightClick = (target: Element, shiftKey = false): MouseEvent => {
  const rect = target.getBoundingClientRect()
  const event = new MouseEvent('contextmenu', {
    bubbles: true,
    cancelable: true,
    clientX: rect.left + 4,
    clientY: rect.top + rect.height / 2,
    shiftKey,
  })
  target.dispatchEvent(event)
  return event
}

const renderEditor = async (content: string) => {
  let markdown = content
  await render(
    <SimpleEditor
      content={content}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  return () => markdown
}

describe('the right-click menu', () => {
  it('on a link it offers the clipboard, open and remove; Shift+right-click keeps the browser menu', async () => {
    const markdown = await renderEditor('See [docs](https://a.dev) now')
    const link = document.querySelector('.cm-content .folio-link')
    if (!link) throw new Error('no link drawn')
    expect(rightClick(link, true).defaultPrevented).toBe(false)
    expect(rightClick(link).defaultPrevented).toBe(true)
    await expect.poll(() => document.querySelectorAll('[role=menuitem]').length).toBeGreaterThan(0)
    for (const name of ['Cut', 'Copy', 'Paste', 'Open link', 'Remove link', 'Format']) {
      // A name holds the item's shortcut too, such as "Cut⌘X".
      await expect.element(page.getByRole('menuitem', { name: new RegExp(`^${name}`) }).first()).toBeInTheDocument()
    }
    await page.getByRole('menuitem', { name: 'Remove link' }).click()
    await expect.poll(markdown).toBe('See docs now')
  })

  it('in a table it inserts and deletes rows and columns', async () => {
    const markdown = await renderEditor('| a | b |\n| --- | --- |\n| 1 | 2 |')
    await expect.poll(() => document.querySelector('.folio-table td')).not.toBeNull()
    const td = document.querySelector('.folio-table td')
    if (!td) throw new Error('no cell')
    rightClick(td)
    await page.getByRole('menuitem', { name: 'Insert row below' }).click()
    await expect.poll(() => markdown().split('\n').length).toBe(4)
    const header = document.querySelector('.folio-table th')
    if (!header) throw new Error('no header')
    rightClick(header)
    await page.getByRole('menuitem', { name: 'Delete column' }).click()
    await expect.poll(markdown).not.toContain('| a')
    expect(markdown()).toContain('| b')
  })
})
