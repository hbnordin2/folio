import type { Editor } from '@folio-editor/core'

/** Open `href`: a `#` link goes to that heading in the document, and any other opens a new tab. */
export const openLink = (editor: Editor | null, href: string): void => {
  if (!href.startsWith('#')) {
    window.open(href, '_blank', 'noopener,noreferrer')
    return
  }
  if (editor?.rawCommands.scrollToHeading) editor.commands.scrollToHeading(href.slice(1))
}
