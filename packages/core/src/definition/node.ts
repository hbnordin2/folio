import type { SyntaxNode } from '@lezer/common'
import type { MarkdownConfig } from '@lezer/markdown'
import type { CommandProps } from '../editor/types.ts'
import { Extension, type ExtensionConfig } from '../extension/extension.ts'
import { type Field, groupField, groupNames, nodeAtSelection } from '../extension/fields.ts'
import { inTable, togglePrefix, unwrapLinesSpec, wrapLinesSpec } from '../helpers/text-commands.ts'
import { mergeAttributes, type PreviewHandlers } from '../preview/preview-context.ts'
import { type DefinitionKeys, type DefinitionOptions, generatedUi, htmlAttributes, isCommands } from './common.ts'
import { fenceSyntax } from './fence-syntax.ts'
import { escapeRegExp, kebabCase, pascalCase } from './names.ts'
import { fencePreview, patternPreview, prefixPreview } from './node-preview.ts'
import { patternSyntax } from './pattern-syntax.ts'
import { prefixSyntax } from './prefix-syntax.ts'

/** An inline atom matched by `pattern`. Its named groups are its fields. */
export interface PatternSyntax {
  readonly pattern: RegExp
}

/**
 * A block whose lines start with `prefix`, nesting like a quote. With `node`, it binds to a block
 * the grammar already parses, whose markers are `markNode`.
 */
export interface PrefixSyntax {
  readonly prefix: string
  readonly node?: string
  readonly markNode?: string
}

/**
 * A container from a line of `fence` and an info string to a bare fence. `info` must match the
 * info string (default: the extension's name), and its named groups are fields.
 */
export interface FenceSyntax {
  readonly fence: string
  readonly info?: RegExp
}

/** Syntax the grammar already parses, given a name and fields. */
export interface BoundSyntax {
  readonly node: string | RegExp
}

export type NodeSyntax = PatternSyntax | PrefixSyntax | FenceSyntax | BoundSyntax

export interface NodeConfig<Options, Storage> extends ExtensionConfig<Options, Storage>, DefinitionKeys {
  readonly syntax: NodeSyntax
}

/** What each kind of syntax generates. */
interface Parts {
  readonly node: string | RegExp
  readonly markdown?: MarkdownConfig
  readonly fields: Readonly<Record<string, Field>>
  readonly preview?: (attrs: Record<string, string>) => PreviewHandlers
  readonly command?: (props: CommandProps) => boolean
}

const anchored = (pattern: RegExp): RegExp =>
  new RegExp(`^(?:${pattern.source})`, pattern.flags.replaceAll(/[gy]/g, ''))

const groupFields = (pattern: RegExp, locate?: Parameters<typeof groupField>[2]): Record<string, Field> =>
  Object.fromEntries(groupNames(pattern).map(group => [group, groupField(pattern, group, locate)]))

const child = (node: SyntaxNode, name: string): SyntaxNode | null => {
  for (let c = node.firstChild; c; c = c.nextSibling) if (c.name === name) return c
  return null
}

const fenceParts = (name: string, node: string, syntax: FenceSyntax, cls: string): Parts => {
  const info = anchored(syntax.info ?? new RegExp(`${escapeRegExp(name)}\\b`))
  const spec = { node }
  return {
    node,
    markdown: fenceSyntax(node, syntax.fence, info),
    fields: groupFields(info, ({ node: n, state }) => {
      const at = child(n, `${node}Info`)
      return at && { from: at.from, text: state.sliceDoc(at.from, at.to) }
    }),
    preview: attrs => fencePreview(node, cls, attrs),
    command: ({ state, dispatch }) => {
      if (inTable(state)) return false
      const inside = nodeAtSelection(state, spec)
      const marks = inside ? inside.getChildren(`${node}Mark`) : []
      const close = marks.length > 1 ? (marks.at(-1)?.from ?? null) : null
      dispatch?.(
        inside
          ? unwrapLinesSpec(state, inside.from, close)
          : wrapLinesSpec(state, `${syntax.fence}${name}`, syntax.fence),
      )
      return true
    },
  }
}

const partsOf = (name: string, syntax: NodeSyntax, cls: string): Parts => {
  const node = pascalCase(name)
  if ('pattern' in syntax) {
    return {
      node,
      markdown: patternSyntax(node, syntax.pattern),
      fields: groupFields(syntax.pattern),
      preview: attrs => patternPreview(node, attrs),
    }
  }
  if ('prefix' in syntax) {
    const bound = syntax.node ?? node
    return {
      node: bound,
      ...(syntax.node === undefined && { markdown: prefixSyntax(node, syntax.prefix) }),
      fields: {},
      preview: attrs => prefixPreview(bound, syntax.prefix, attrs),
      command: props => togglePrefix(props, syntax.prefix),
    }
  }
  if ('fence' in syntax) return fenceParts(name, node, syntax, cls)
  return { node: syntax.node, fields: {} }
}

/**
 * Define a kind of Markdown syntax. A Folio node is syntax, not a schema node: it has no content
 * model, and any text stays a valid document. The kinds are a `pattern` atom, a `prefix` block, a
 * `fence` container, and a binding to a `node` the grammar already parses. Each generates its
 * parser, preview, fields and, for blocks, a `toggle<Name>` command; any key written in the config
 * replaces the generated one.
 */
export const Node: {
  readonly create: <Options = DefinitionOptions, Storage = unknown>(
    config: NodeConfig<Options, Storage>,
  ) => Extension<Options, Storage>
} = {
  create<Options = DefinitionOptions, Storage = unknown>(
    config: NodeConfig<Options, Storage>,
  ): Extension<Options, Storage> {
    const { syntax, fields, className, ...own } = config
    const cls = className ?? `folio-${kebabCase(own.name)}`
    const parts = partsOf(own.name, syntax, cls)
    const command = parts.command ? `toggle${pascalCase(own.name)}` : null
    const commands = command !== null && parts.command ? { [command]: () => parts.command } : {}
    const { markdown, preview } = parts
    const generated: ExtensionConfig<Options, Storage> = {
      name: own.name,
      ...(markdown && { addMarkdownSyntax: () => [markdown] }),
      ...(preview && {
        addPreview(this: { readonly options: Options }) {
          return preview(mergeAttributes({ class: cls }, htmlAttributes(this.options)))
        },
      }),
      addSyntaxNodes: () => ({ [own.name]: { node: parts.node, fields: { ...parts.fields, ...fields } } }),
      addCommands: () => (isCommands(commands) ? commands : {}),
      ...generatedUi<Options, Storage>(own.name, config, command),
    }
    return Extension.create<Options, Storage>({ ...generated, ...own })
  },
}
