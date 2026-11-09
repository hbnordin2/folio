import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { Editor, SlashCommand, StarterKit } from '@folio-editor/core'
import { EditorContent, EditorProvider } from '@folio-editor/react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Modal,
  SlashMenu,
  SlashMenuStore,
} from '@folio-editor/ui'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

interface Arrival {
  readonly element: HTMLElement
  readonly visibility: string
}

/** The moment `selector` first enters the page, before anything later can place or finish it. */
const arrivalOf = async (selector: string): Promise<Arrival> =>
  new Promise(resolve => {
    const observer = new MutationObserver(() => {
      const element = document.querySelector<HTMLElement>(selector)
      if (!element) return
      observer.disconnect()
      resolve({ element, visibility: getComputedStyle(element).visibility })
    })
    observer.observe(document.body, { childList: true, subtree: true })
  })

/** Every animation on `element` at the moment its `data-state` becomes `closed`, paused there. */
const heldAtClosing = async (element: HTMLElement): Promise<readonly Animation[]> =>
  new Promise(resolve => {
    const observer = new MutationObserver(() => {
      if (element.dataset['state'] !== 'closed') return
      observer.disconnect()
      const animations = element.getAnimations()
      for (const animation of animations) animation.pause()
      resolve(animations)
    })
    observer.observe(element, { attributes: true })
  })

const openSlashMenu = async (): Promise<void> => {
  const store = new SlashMenuStore()
  const editor = new Editor({
    content: 'a\n\nb\n\n',
    extensions: [StarterKit, SlashCommand.configure({ render: store.renderer })],
  })
  onTestFinished(() => {
    editor.destroy()
  })
  await render(
    <EditorProvider editor={editor}>
      <EditorContent editor={editor} />
      <SlashMenu store={store} />
    </EditorProvider>,
  )
  editor.focusNow(editor.getMarkdown().length)
  await userEvent.keyboard('/')
}

const SLASH = '.folio-ui-slash'
const NEAR = 12

describe('the slash menu', () => {
  it('the slash menu starts at the caret', async () => {
    await openSlashMenu()
    await expect.element(page.getByRole('listbox', { name: 'Insert block' })).toBeVisible()
    const menu = document.querySelector<HTMLElement>(SLASH)
    if (!menu) throw new Error('the menu is not open')
    for (const animation of menu.getAnimations()) {
      animation.pause()
      animation.currentTime = 0
    }
    const caret = getSelection()?.getRangeAt(0).getClientRects()[0]
    const box = menu.getBoundingClientRect()
    expect(Math.abs(box.left - (caret?.left ?? 0))).toBeLessThan(NEAR)
    expect(Math.abs(box.top - (caret?.bottom ?? 0))).toBeLessThan(NEAR)
  })

  it('the slash menu is hidden until placed', async () => {
    const arrival = arrivalOf(SLASH)
    await openSlashMenu()
    const { visibility } = await arrival
    expect(visibility).toBe('hidden')
  })
})

describe('surfaces', () => {
  it('a dialog has an entrance', async () => {
    const arrival = arrivalOf('.folio-ui-modal')
    await render(
      <Modal label="Dialog" onClose={vi.fn()}>
        body
      </Modal>,
    )
    const { element } = await arrival
    expect(element.getAnimations().length).toBeGreaterThan(0)
  })

  it('a menu leaves and is then removed', async () => {
    await render(
      <DropdownMenu>
        <DropdownMenuTrigger>Open</DropdownMenuTrigger>
        <DropdownMenuContent label="Menu">
          <DropdownMenuItem label="One" onSelect={vi.fn()} />
        </DropdownMenuContent>
      </DropdownMenu>,
    )
    await page.getByRole('button', { name: 'Open' }).click()
    await expect.element(page.getByRole('menu')).toBeVisible()
    const menu = document.querySelector<HTMLElement>('.folio-ui-menu')
    if (!menu) throw new Error('the menu is not open')
    const closing = heldAtClosing(menu)
    await userEvent.keyboard('{Escape}')
    const animations = await closing
    expect(animations.length).toBeGreaterThan(0)
    expect(menu.isConnected).toBe(true)
    for (const animation of animations) animation.finish()
    await expect.poll(() => menu.isConnected).toBe(false)
  })
})
