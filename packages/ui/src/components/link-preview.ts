import type { Editor } from '@folio-editor/core'
import { useEffect, useRef, useState } from 'react'

/** What a host knows about a page. Nothing here is stored in the Markdown. */
export interface LinkPreview {
  readonly title: string
  readonly description?: string
  readonly image?: string
}

/** Fetches a page's preview. `null`, or a rejection, leaves the card showing the address. */
export type LinkPreviewFetcher = (href: string) => Promise<LinkPreview | null>

const quietly = async (fetcher: LinkPreviewFetcher, href: string): Promise<LinkPreview | null> => {
  try {
    return await fetcher(href)
  } catch {
    return null
  }
}

/** The preview of the external link `href`, once it arrives; each address is asked for once. */
export const useLinkPreview = (
  editor: Editor | null,
  fetcher: LinkPreviewFetcher | undefined,
  href: string,
): LinkPreview | null => {
  const known = useRef(new Map<string, Promise<LinkPreview | null>>())
  const [shown, setShown] = useState<{ readonly href: string; readonly preview: LinkPreview | null } | null>(null)
  useEffect(() => {
    if (!fetcher || href === '' || href.startsWith('#')) return
    let current = true
    const asked = known.current.get(href) ?? quietly(fetcher, href)
    known.current.set(href, asked)
    void asked.then(preview => {
      if (!current) return
      setShown({ href, preview })
      // The card has changed size, and it is placed on the editor's next update.
      editor?.view.dispatch({})
    })
    return () => {
      current = false
    }
  }, [editor, fetcher, href])
  return shown?.href === href ? shown.preview : null
}
