import { Extension } from '../../extension/extension.ts'
import { htmlToMarkdown } from './html-to-markdown.ts'

/** Pasted HTML (from a web page, Google Docs, Word…) arrives as dialect Markdown. */
export const MarkdownPaste: Extension = Extension.create({
  name: 'markdownPaste',
  pasteHTML: html => {
    const markdown = htmlToMarkdown(html)
    return markdown === '' ? null : markdown
  },
})
