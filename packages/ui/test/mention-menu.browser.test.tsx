import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { SimpleEditor, type SimpleEditorProps } from '@folio-editor/ui'
import { beforeEach, describe, expect, it } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const PEOPLE = ['Ada Lovelace', 'Grace Hopper']
const mentions = (query: string): readonly string[] => PEOPLE.filter(p => p.toLowerCase().includes(query.toLowerCase()))
const list = () => page.getByRole('listbox', { name: 'People' })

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
  await page.getByRole('textbox', { name: 'Document' }).click()
  await userEvent.keyboard('{End}')
  return { markdown: () => markdown }
}

describe('the at sign', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('choosing a person writes the mention', async () => {
    const { markdown } = await mount('Hi ', { mentions })
    await userEvent.keyboard('@Ad')
    await expect.element(list()).toBeVisible()
    await userEvent.keyboard('{Enter}')
    await expect.poll(markdown).toBe('Hi [[Ada Lovelace]]')
  })

  it('an email address opens nothing', async () => {
    const { markdown } = await mount('x ', { mentions })
    await userEvent.keyboard('a@Ad')
    await expect.poll(markdown).toBe('x a@Ad')
    await expect.element(list()).not.toBeInTheDocument()
  })

  it('without a host list nothing opens', async () => {
    const { markdown } = await mount('x ')
    await userEvent.keyboard('@Ad')
    await expect.poll(markdown).toBe('x @Ad')
    await expect.element(list()).not.toBeInTheDocument()
  })
})
