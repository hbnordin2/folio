import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { searchEmoji } from '@folio-editor/emoji'
import { SimpleEditor } from '@folio-editor/ui'
import { beforeEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const SMILE = '😄'
const ROCKET = '🚀'

const list = () => page.getByRole('listbox', { name: 'Emoji' })

const mount = async (content = '', mode: 'document' | 'source' = 'document'): Promise<{ markdown: () => string }> => {
  let markdown = content
  await render(
    <SimpleEditor
      content={content}
      mode={mode}
      onChange={md => {
        markdown = md
      }}
    />,
  )
  await page.getByRole('textbox', { name: 'Document' }).click()
  return { markdown: () => markdown }
}

/** Type `text`, then give any list it would open the time to open, by asking for the same data. */
const type = async (text: string): Promise<void> => {
  await userEvent.keyboard(text)
  await searchEmoji(text)
}

const noList = async (): Promise<void> => {
  await expect.element(list()).not.toBeInTheDocument()
}

describe('typing a colon', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
    await searchEmoji('load')
  })

  it('choosing a match', async () => {
    const { markdown } = await mount('Hi ')
    const [first] = await searchEmoji('smi')
    await userEvent.keyboard('{End}:smi')
    await expect.element(list()).toBeVisible()
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe(`Hi ${first?.emoji ?? ''}`)
    await noList()
  })

  it('one character opens nothing', async () => {
    const { markdown } = await mount()
    await type(':s')
    await expect.poll(markdown).toBe(':s')
    await noList()
  })

  it('a time does not open it', async () => {
    const { markdown } = await mount()
    await type('12:30')
    await expect.poll(markdown).toBe('12:30')
    await noList()
  })

  it('an emoticon does not open it', async () => {
    const { markdown } = await mount()
    await type(':)')
    await expect.poll(markdown).not.toBe('')
    await noList()
  })

  it('escape keeps the text', async () => {
    const { markdown } = await mount()
    await userEvent.keyboard(':smi')
    await expect.element(list()).toBeVisible()
    await userEvent.keyboard('{Escape}')
    await noList()
    expect(markdown()).toBe(':smi')
  })

  it('inside code', async () => {
    const { markdown } = await mount('```\n\n```')
    await userEvent.keyboard('{ArrowDown}')
    await type(':smi')
    await expect.poll(markdown).toContain(':smi')
    await noList()
  })

  it('source mode', async () => {
    const { markdown } = await mount('', 'source')
    await type(':smi')
    await expect.poll(markdown).toBe(':smi')
    await noList()
  })

  it('typing a whole shortcode', async () => {
    const { markdown } = await mount()
    await userEvent.keyboard(':smile:')
    await expect.poll(markdown).toBe(SMILE)
  })

  it('an unknown shortcode stays', async () => {
    const { markdown } = await mount()
    await userEvent.keyboard(':notanemoji:')
    await expect.poll(markdown).toBe(':notanemoji:')
  })
})

const openPicker = async (): Promise<void> => {
  await page.getByRole('menuitem', { name: /^Insert/ }).click()
  await page.getByRole('menuitem', { name: /^Emoji/ }).click()
  await expect.element(page.getByRole('dialog', { name: 'Insert emoji' })).toBeVisible()
  await expect.element(page.getByRole('button', { name: 'smile', exact: true })).toBeVisible()
}

describe('the picker', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('picking from the grid', async () => {
    const { markdown } = await mount('a')
    await userEvent.keyboard('{Meta>}{ArrowRight}{/Meta}{End}')
    await openPicker()
    const first = document.querySelector<HTMLButtonElement>('.folio-ui-emoji-button')
    const emoji = first?.textContent ?? ''
    first?.click()
    await expect.poll(markdown).toContain(emoji)
    await expect.element(page.getByRole('dialog', { name: 'Insert emoji' })).not.toBeInTheDocument()
  })

  it('searching the picker', async () => {
    await mount('a')
    await openPicker()
    await page.getByRole('textbox', { name: 'Search emoji' }).fill('rocket')
    await expect.element(page.getByRole('button', { name: 'rocket', exact: true })).toHaveTextContent(ROCKET)
    await expect.element(page.getByRole('button', { name: 'smile', exact: true })).not.toBeInTheDocument()
  })

  it('the slash item', async () => {
    const { markdown } = await mount()
    await userEvent.keyboard('/emoji')
    await expect.element(page.getByRole('option', { name: 'Emoji' })).toBeVisible()
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe(':')
  })
})
