import { Facet } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'

/** The clipboard type that carries Folio's Markdown between Folio editors. */
export const FOLIO_MARKDOWN = 'text/x-folio-markdown'

/** What a paste carries: what it would insert, whether that came from HTML, and Folio's Markdown. */
interface PasteContent {
  readonly markdown: string
  readonly converted: boolean
  readonly folio: string
}

/** A paste in document mode: Folio Markdown as it is, converted HTML as it is, plain text literally. */
export type DocumentPaste = (view: EditorView, paste: PasteContent) => boolean

/** Document mode's paste handler, while document mode is on. The editor's paste handling asks it first. */
export const documentPaste: Facet<DocumentPaste, DocumentPaste | null> = Facet.define<
  DocumentPaste,
  DocumentPaste | null
>({
  combine: values => values[0] ?? null,
})

/** Document mode's deletion of the selection's visible text, while document mode is on. */
export const documentDelete: Facet<(view: EditorView) => boolean, ((view: EditorView) => boolean) | null> =
  Facet.define<(view: EditorView) => boolean, ((view: EditorView) => boolean) | null>({
    combine: values => values[0] ?? null,
  })
