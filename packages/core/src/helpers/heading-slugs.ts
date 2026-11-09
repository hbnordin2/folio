import { ensureSyntaxTree, syntaxTree } from '@codemirror/language'
import type { EditorState } from '@codemirror/state'
import type { SyntaxNode } from '@lezer/common'

const HEADING = /^(?:ATX|Setext)Heading[1-6]$/

/** Syntax inside a heading that is not part of what it reads. */
const NOT_TEXT = /Mark$|^URL$|^LinkTitle$|^LinkLabel$/

/** How long opening a document may spend parsing to reach a heading below the viewport, in milliseconds. */
const PARSE_BUDGET = 200

/** GitHub's rule: lower-case, letters, numbers, `_` and `-` kept, and each space a `-`. */
export const slugify = (text: string): string =>
  text
    .trim()
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}\s_-]/gu, '')
    .replaceAll(/\s/g, '-')

/** What a heading reads, with its syntax left out. */
const textOf = (state: EditorState, heading: SyntaxNode): string => {
  let text = ''
  let at = heading.from
  const skips = heading.cursor()
  skips.iterate(ref => {
    if (!NOT_TEXT.test(ref.name)) return true
    text += state.sliceDoc(at, ref.from)
    at = ref.to
    return false
  })
  return text + state.sliceDoc(at, heading.to)
}

export interface HeadingSlug {
  readonly from: number
  readonly to: number
  readonly slug: string
}

const slugsByState = new WeakMap<EditorState, readonly HeadingSlug[]>()

/** Every heading's slug, in document order; a slug already taken gains `-1`, `-2`. */
export const headingSlugs = (state: EditorState): readonly HeadingSlug[] => {
  const known = slugsByState.get(state)
  if (known) return known
  const taken = new Map<string, number>()
  const slugs: HeadingSlug[] = []
  ;(ensureSyntaxTree(state, state.doc.length, PARSE_BUDGET) ?? syntaxTree(state)).iterate({
    enter: ref => {
      if (!HEADING.test(ref.name)) return true
      const base = slugify(textOf(state, ref.node))
      const count = taken.get(base) ?? 0
      taken.set(base, count + 1)
      slugs.push({ from: ref.from, to: ref.to, slug: count === 0 ? base : `${base}-${String(count)}` })
      return false
    },
  })
  slugsByState.set(state, slugs)
  return slugs
}

/** The slug of the heading on `pos`'s line, or `null` when that line holds no heading. */
export const headingSlug = (state: EditorState, pos: number): string | null => {
  const line = state.doc.lineAt(pos)
  return headingSlugs(state).find(h => h.from <= line.to && h.to >= line.from)?.slug ?? null
}
