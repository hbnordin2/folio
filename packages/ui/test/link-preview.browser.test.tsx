import '@folio-editor/core/style.css'
import '@folio-editor/ui/style.css'
import { type LinkPreview, SimpleEditor, type SimpleEditorProps } from '@folio-editor/ui'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { render } from 'vitest-browser-react'

const PREVIEW: LinkPreview = { title: 'T', description: 'D', image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' }
const CARD = '.folio-ui-link-card'
const PREVIEW_BOX = '.folio-ui-link-preview'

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

const clickText = async (text: string): Promise<void> => {
  await page.getByText(text, { exact: true }).click()
  await expect.element(page.getByRole('dialog', { name: 'Link' })).toBeVisible()
}

const previewBox = (): Element | null => document.querySelector(`${CARD} ${PREVIEW_BOX}`)

/** A fetcher that answers only when told to, by URL. */
const deferred = () => {
  const answers = new Map<string, (preview: LinkPreview | null) => void>()
  const fetcher = async (href: string): Promise<LinkPreview | null> =>
    new Promise(resolve => {
      answers.set(href, resolve)
    })
  return { fetcher, answer: (href: string, preview: LinkPreview | null) => answers.get(href)?.(preview) }
}

describe('link previews', () => {
  beforeEach(async () => {
    await page.viewport(1280, 800)
  })

  it('a preview shows in the link card', async () => {
    const { markdown } = await mount('[a](https://a.dev)', { linkPreview: async () => PREVIEW })
    await clickText('a')
    await expect.poll(previewBox).not.toBeNull()
    expect(previewBox()?.textContent).toContain('T')
    expect(previewBox()?.textContent).toContain('D')
    expect(previewBox()?.querySelector('img')).not.toBeNull()
    expect(markdown()).toBe('[a](https://a.dev)')
  })

  it('a URL is fetched once', async () => {
    const linkPreview = vi.fn(async () => PREVIEW)
    await mount('[a](https://a.dev) plain', { linkPreview })
    await clickText('a')
    await expect.poll(previewBox).not.toBeNull()
    await userEvent.keyboard('{End}')
    await expect.poll(() => document.querySelector(`${CARD}[data-state="closed"]`)).not.toBeNull()
    await clickText('a')
    await expect.poll(previewBox).not.toBeNull()
    expect(linkPreview).toHaveBeenCalledTimes(1)
  })

  it('a failed fetch leaves the plain card', async () => {
    const linkPreview = vi.fn(async () => {
      throw new Error('no')
    })
    await mount('[a](https://a.dev)', { linkPreview })
    await clickText('a')
    await expect.poll(() => linkPreview.mock.results.length).toBe(1)
    await expect.element(page.getByRole('link', { name: 'https://a.dev' })).toBeVisible()
    expect(previewBox()).toBeNull()
  })

  it('a null result leaves the plain card', async () => {
    const linkPreview = vi.fn(async () => null)
    await mount('[a](https://a.dev)', { linkPreview })
    await clickText('a')
    await expect.poll(() => linkPreview.mock.results.length).toBe(1)
    await expect.element(page.getByRole('link', { name: 'https://a.dev' })).toBeVisible()
    expect(previewBox()).toBeNull()
  })

  it('a heading link is not fetched', async () => {
    const linkPreview = vi.fn(async () => PREVIEW)
    await mount('[a](#b)', { linkPreview })
    await clickText('a')
    expect(linkPreview).not.toHaveBeenCalled()
  })

  it('a late answer for another link is ignored', async () => {
    const { fetcher, answer } = deferred()
    await mount('[a](https://a.dev) and [b](https://b.dev)', { linkPreview: fetcher })
    await clickText('a')
    await clickText('b')
    answer('https://b.dev', { ...PREVIEW, title: 'Second' })
    await expect.poll(() => previewBox()?.textContent).toContain('Second')
    answer('https://a.dev', { ...PREVIEW, title: 'First' })
    await expect.element(page.getByText('First')).not.toBeInTheDocument()
    expect(previewBox()?.textContent).toContain('Second')
  })

  it('without a fetcher the card is plain', async () => {
    await mount('[a](https://a.dev)')
    await clickText('a')
    expect(previewBox()).toBeNull()
  })
})
