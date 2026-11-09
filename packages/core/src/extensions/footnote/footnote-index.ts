import { StateField, type Text } from '@codemirror/state'

interface Note {
  /** The note's first line of text, for a tooltip. */
  readonly text: string
  /** Where the note's text starts, after `[^label]: `. */
  readonly start: number
  /** The whole definition, its continuation lines included. */
  readonly from: number
  readonly to: number
}

export interface FootnoteIndex {
  readonly notes: ReadonlyMap<string, Note>
  /** Each label with a note and a reference, numbered in the order of first reference. */
  readonly numbers: ReadonlyMap<string, number>
  /** How many references each label has, and where the first one ends. */
  readonly references: ReadonlyMap<string, { readonly count: number; readonly end: number }>
}

const DEFINITION = /^ {0,3}\[\^([^\]\s]+)\]:[ \t]?/
const REFERENCE = /(?<!\\)\[\^([^\]\s]+)\](?!:)/g
const CONTINUATION = /^(?: {4}|\t)/

const EMPTY: FootnoteIndex = { notes: new Map(), numbers: new Map(), references: new Map() }

/** Where the definition starting on line `first` ends, taking indented lines and blanks before them. */
const definitionEnd = (doc: Text, first: number): number => {
  let end = doc.line(first).to
  for (let n = first + 1; n <= doc.lines; n++) {
    const line = doc.line(n)
    if (CONTINUATION.test(line.text)) end = line.to
    else if (line.text.trim() !== '') break
  }
  return end
}

/**
 * Notes and references, from the text. The syntax tree may not have reached notes at the end of a
 * long document yet, and a reference needs its note to draw.
 */
const scan = (doc: Text): FootnoteIndex => {
  if (!doc.sliceString(0).includes('[^')) return EMPTY
  const notes = new Map<string, Note>()
  const references = new Map<string, { count: number; end: number }>()
  for (let n = 1; n <= doc.lines; n++) {
    const line = doc.line(n)
    const definition = DEFINITION.exec(line.text)
    const label = definition?.[1]
    const offset = definition?.[0].length ?? 0
    if (label !== undefined && !notes.has(label)) {
      const start = line.from + offset
      notes.set(label, { text: line.text.slice(offset), start, from: line.from, to: definitionEnd(doc, n) })
    }
    for (const match of line.text.slice(offset).matchAll(REFERENCE)) {
      const name = match[1] ?? ''
      const known = references.get(name)
      if (known) known.count++
      else references.set(name, { count: 1, end: line.from + offset + match.index + match[0].length })
    }
  }
  const numbers = new Map<string, number>()
  for (const name of references.keys()) if (notes.has(name)) numbers.set(name, numbers.size + 1)
  return { notes, numbers, references }
}

export const footnoteIndex: StateField<FootnoteIndex> = StateField.define<FootnoteIndex>({
  create: state => scan(state.doc),
  update: (index, tr) => (tr.docChanged ? scan(tr.newDoc) : index),
})

export { scan as scanFootnotes }

/** The lowest whole number no note or reference uses as its label. */
export const nextFootnoteLabel = (index: FootnoteIndex): string => {
  let label = 1
  while (index.notes.has(String(label)) || index.references.has(String(label))) label++
  return String(label)
}
