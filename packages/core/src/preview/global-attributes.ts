import type { EditorState, Range } from '@codemirror/state'
import { Decoration } from '@codemirror/view'
import type { SyntaxNode } from '@lezer/common'
import type { HTMLAttributes } from '../editor/types.ts'
import { type FeatureNode, readNodeFields, type SyntaxNodeSpec } from '../extension/fields.ts'
import { nameMatches } from '../helpers/syntax.ts'

/**
 * Attributes added to other extensions' elements, such as an `id` on every heading. A block
 * feature gets them on its lines, an inline one on a span over its text.
 */
export interface GlobalAttributes {
  /** Feature names, such as `heading` or `link`. */
  readonly types: readonly string[]
  readonly attributes: (props: { readonly node: FeatureNode; readonly state: EditorState }) => HTMLAttributes
}

/** The global attributes for one feature. */
export interface FeatureAttributes {
  readonly feature: string
  readonly spec: SyntaxNodeSpec
  readonly sources: readonly GlobalAttributes['attributes'][]
}

/** Groups global attributes by feature, and looks them up by Lezer node name. */
export const attributesLookup = (
  all: readonly GlobalAttributes[],
  specs: ReadonlyMap<string, SyntaxNodeSpec>,
): ((name: string) => FeatureAttributes | null) => {
  const byFeature: FeatureAttributes[] = []
  for (const [feature, spec] of specs) {
    const sources = all.filter(g => g.types.includes(feature)).map(g => g.attributes)
    if (sources.length > 0) byFeature.push({ feature, spec, sources })
  }
  const cache = new Map<string, FeatureAttributes | null>()
  return name => {
    const hit = cache.get(name)
    if (hit !== undefined) return hit
    const found = byFeature.find(f => nameMatches(f.spec.node, name)) ?? null
    cache.set(name, found)
    return found
  }
}

const decorationOf = (attributes: HTMLAttributes, line: boolean): Decoration => {
  const { class: cls, ...rest } = attributes
  const spec = { ...(cls !== undefined && cls !== '' && { class: cls }), attributes: rest }
  return line ? Decoration.line(spec) : Decoration.mark(spec)
}

/** Draw `entry`'s attributes on `node`. */
export const drawGlobalAttributes = (
  state: EditorState,
  node: SyntaxNode,
  entry: FeatureAttributes,
  out: Range<Decoration>[],
): void => {
  const feature: FeatureNode = {
    name: entry.feature,
    from: node.from,
    to: node.to,
    fields: readNodeFields(state, node, entry.spec),
  }
  const first = state.doc.lineAt(node.from)
  const last = state.doc.lineAt(node.to)
  const block = state.sliceDoc(first.from, node.from).trim() === '' && node.to === last.to
  for (const source of entry.sources) {
    const attributes = source({ node: feature, state })
    if (Object.keys(attributes).length === 0) continue
    if (!block) {
      if (node.to > node.from) out.push(decorationOf(attributes, false).range(node.from, node.to))
      continue
    }
    const deco = decorationOf(attributes, true)
    for (let n = first.number; n <= last.number; n++) out.push(deco.range(state.doc.line(n).from))
  }
}
