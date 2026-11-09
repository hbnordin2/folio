import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import '../src/templates/simple-editor/simple-editor.css'
import { SimpleEditor } from '@folio-editor/ui'
import { describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

// Screenshots hold the settled look: transitions and the menus' entry animations would make frames differ.
const stillness = document.createElement('style')
stillness.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'
document.head.append(stillness)

const THEMES = ['light', 'dark'] as const
const BACKGROUND = { light: '#ffffff', dark: '#0e0e11' } as const

const renderTemplate = async (theme: (typeof THEMES)[number], width = 1024): Promise<void> => {
  await page.viewport(width, 768)
  document.documentElement.dataset['theme'] = theme
  document.body.style.background = BACKGROUND[theme]
  document.body.style.margin = '0'
  await render(<SimpleEditor content={'# Title\n\nSome **bold** text.'} />)
  await document.fonts.ready
}

describe('template look', () => {
  for (const theme of THEMES) {
    it(`the toolbar looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme)
      await expect.element(page.getByRole('toolbar', { name: 'Formatting' })).toMatchScreenshot(`toolbar-${theme}`)
    })

    it(`the style menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme)
      await page.getByRole('button', { name: 'Styles' }).click()
      await expect.element(page.getByRole('menu')).toMatchScreenshot(`style-menu-${theme}`)
    })

    it(`the blank page looks as reviewed (${theme})`, async () => {
      // Tall enough for the whole sheet: a scrolled frame would hold the sticky toolbar too.
      await page.viewport(1280, 1300)
      document.documentElement.dataset['theme'] = theme
      document.body.style.background = BACKGROUND[theme]
      await render(<SimpleEditor outline={false} />)
      await document.fonts.ready
      await expect.element(page.getByText('Type / to add a block')).toBeVisible()
      await expect(page.getByRole('main')).toMatchScreenshot(`blank-page-${theme}`)
    })

    it(`the slash menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme)
      await page.getByRole('textbox', { name: 'Document' }).click()
      await userEvent.keyboard('{Control>}{End}{/Control}\n/')
      await expect.element(page.getByRole('listbox', { name: 'Insert block' })).toMatchScreenshot(`slash-menu-${theme}`)
    })

    it(`the menu bar and toolbar look as reviewed (${theme})`, async () => {
      await renderTemplate(theme, 1280)
      const header = document.querySelector('.folio-docs-chrome')
      if (!header) throw new Error('no header drawn')
      await expect.element(page.elementLocator(header)).toMatchScreenshot(`docs-chrome-${theme}`)
    })

    it(`a table in use looks as reviewed (${theme})`, async () => {
      await page.viewport(1024, 768)
      document.documentElement.dataset['theme'] = theme
      document.body.style.background = BACKGROUND[theme]
      document.body.style.margin = '0'
      await render(<SimpleEditor content={'Above\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\nBelow'} />)
      await document.fonts.ready
      await expect.poll(() => document.querySelector('.folio-table td')).not.toBeNull()
      const cell = document.querySelector('.folio-table td')
      const table = document.querySelector('.folio-table')
      if (!cell || !table) throw new Error('no table drawn')
      cell.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }))
      await expect.element(page.elementLocator(table)).toMatchScreenshot(`table-in-use-${theme}`)
    })

    it(`the block menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme, 1280)
      const line = document.querySelector('.cm-line')
      if (!line) throw new Error('no line drawn')
      const box = line.getBoundingClientRect()
      document
        .querySelector('.cm-editor')
        ?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: box.left + 2, clientY: box.top + 4 }))
      const handle = document.querySelector('.folio-drag-handle.is-visible')
      handle?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
      document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
      await expect.element(page.getByRole('menu', { name: 'Block options' })).toMatchScreenshot(`block-menu-${theme}`)
    })

    it(`the selection toolbar looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme, 1280)
      const word = document.querySelector('.folio-strong')
      if (!word) throw new Error('no bold word drawn')
      await userEvent.dblClick(word)
      const bar = page.getByRole('toolbar', { name: 'Text formatting' })
      await expect.element(bar).toBeVisible()
      await expect.element(bar).toMatchScreenshot(`selection-toolbar-${theme}`)
    })

    it(`the More menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme, 600)
      await page.getByRole('button', { name: 'More' }).click()
      await expect.element(page.getByRole('menu', { name: 'More' })).toMatchScreenshot(`more-menu-${theme}`)
    })
  }
})
