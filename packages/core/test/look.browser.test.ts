import '@folio-editor/core/style.css'
import { describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'
import { focusAt, indexIn, makeEditor, until } from './helpers.ts'

/**
 * One fixture per block type. Each renders at a fixed width in light and dark, and must match its
 * reviewed screenshot. `cursor` places the caret, to hold the look of revealed syntax too.
 */
const FIXTURES: readonly { name: string; markdown: string; cursor?: string }[] = [
  {
    name: 'text',
    markdown:
      '# Getting started\n\nWelcome to **Folio**. This paragraph has *italic*, ~~struck~~, `inline code`, ==highlighted== text and a [link](https://example.com).\n\nA second paragraph, to show the space between blocks.',
  },
  { name: 'headings', markdown: '# Heading one\n\nText.\n\n## Heading two\n\nText.\n\n### Heading three\n\nText.' },
  { name: 'heading-revealed', markdown: '## Heading two\n\nText under it.', cursor: 'Heading' },
  {
    name: 'lists',
    markdown:
      '- A bullet item whose text is long enough to wrap onto a second line in a narrow column\n- Second\n  - Nested\n    - Deeper\n\n1. First\n2. Second',
  },
  { name: 'list-revealed', markdown: '- First\n- Second\n  - Nested', cursor: 'Second' },
  { name: 'tasks', markdown: '- [x] Done item\n- [ ] Open item\n- [ ] Another open item' },
  { name: 'quote', markdown: '> A quotation that runs long enough to wrap onto a second line of the column.' },
  { name: 'quote-revealed', markdown: '> A short quotation.', cursor: 'short' },
  {
    name: 'callouts',
    markdown:
      '> [!tip] A tip\n> With a body line.\n\n> [!warning] Careful\n> Body.\n\n> [!note]- Folded toggle\n> Hidden body.',
  },
  { name: 'code', markdown: '```ts\nconst greet = (name: string): string => `Hello, ${name}`\n```' },
  {
    name: 'table',
    markdown: '| Feature | Status |\n| :------ | -----: |\n| Tables  | **done** |\n| Math    | `$x$`  |',
  },
  { name: 'rule-and-html', markdown: 'Above the rule.\n\n---\n\nRaw <u>HTML</u> is flagged.' },
]

// Screenshots hold the settled look: transitions and the reveal animation would make frames differ.
const stillness = document.createElement('style')
stillness.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'
document.head.append(stillness)

const THEMES = ['light', 'dark'] as const
const BACKGROUND = { light: '#ffffff', dark: '#0e0e11' } as const

describe('look', () => {
  for (const theme of THEMES) {
    for (const fixture of FIXTURES) {
      it(`renders each block type as reviewed: ${fixture.name} (${theme})`, async () => {
        document.documentElement.dataset['theme'] = theme
        document.body.style.background = BACKGROUND[theme]
        document.body.style.margin = '0'
        const editor = makeEditor(fixture.markdown)
        editor.view.dom.style.width = '720px'
        editor.view.dom.dataset['testid'] = 'editor'
        if (fixture.cursor !== undefined) await focusAt(editor, indexIn(editor, fixture.cursor, 1))
        await document.fonts.ready
        await until(() => editor.view.contentDOM.childElementCount > 0)
        await expect.element(page.getByTestId('editor')).toMatchScreenshot(`${fixture.name}-${theme}`)
      })
    }
  }
})
