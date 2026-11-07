import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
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

const renderTemplate = async (theme: (typeof THEMES)[number]): Promise<void> => {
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

    it(`the heading menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme)
      await page.getByRole('button', { name: 'Text style' }).click()
      await expect.element(page.getByRole('menu')).toMatchScreenshot(`heading-menu-${theme}`)
    })

    it(`the slash menu looks as reviewed (${theme})`, async () => {
      await renderTemplate(theme)
      await page.getByRole('textbox', { name: 'Document' }).click()
      await userEvent.keyboard('{Control>}{End}{/Control}\n/')
      await expect.element(page.getByRole('listbox', { name: 'Insert block' })).toMatchScreenshot(`slash-menu-${theme}`)
    })
  }
})
