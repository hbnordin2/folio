import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { render } from 'vitest-browser-react'

describe('media in the kit', () => {
  it('the kit draws, removes and inserts media', async () => {
    await page.viewport(1280, 800)
    let markdown = 'Intro\n\n![Demo](demo.mp4)'
    const screen = await render(
      <SimpleEditor
        content={markdown}
        upload={async file => `https://cdn.example/${file.name}`}
        onChange={md => {
          markdown = md
        }}
      />,
    )
    await expect.poll(() => document.querySelector('.folio-ui-image video')).not.toBeNull()
    const caption = screen.getByRole('textbox', { name: 'Caption' })
    await expect.element(caption).toHaveValue('Demo')

    const view = document.querySelector('.folio-ui-image')
    if (!view) throw new Error('no media view')
    const rect = view.getBoundingClientRect()
    view.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: rect.left + 4, clientY: rect.top + 4 }),
    )
    await page.getByRole('menuitem', { name: 'Remove video' }).click()
    await expect.poll(() => markdown).toBe('Intro\n\n')

    await screen.getByRole('menuitem', { name: 'Insert' }).click()
    await page.getByRole('menuitem', { name: 'Audio or video…' }).click()
    const dialog = page.getByRole('dialog', { name: 'Insert audio or video' })
    await expect.element(dialog).toBeVisible()
    expect(document.querySelector('[role=dialog] input[type=file]')?.getAttribute('accept')).toBe('audio/*,video/*')
    await dialog.getByRole('textbox', { name: 'Audio or video URL' }).fill('talk.mp3')
    await dialog.getByRole('button', { name: 'Insert' }).click()
    await expect.poll(() => markdown).toContain('![](talk.mp3)')
    await expect.poll(() => document.querySelector('.folio-ui-image audio')).not.toBeNull()
  })
})
