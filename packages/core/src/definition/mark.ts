import { EditorSelection } from '@codemirror/state'
import { togglePending } from '../document/pending.ts'
import { inline } from '../editor/command-targets.ts'
import type { CommandProps } from '../editor/types.ts'
import { Extension, type ExtensionConfig } from '../extension/extension.ts'
import { toggleWrap } from '../helpers/text-commands.ts'
import { mergeAttributes } from '../preview/preview-context.ts'
import { type DefinitionKeys, type DefinitionOptions, generatedUi, htmlAttributes, isCommands } from './common.ts'
import { delimiterSyntax } from './delimiter-syntax.ts'
import { toggleMarkLines, toggleMarkSpec, wordAround } from './mark-toggle.ts'
import { kebabCase, pascalCase } from './names.ts'

/**
 * An inline mark between delimiters. With `node`, it binds to a node the grammar already parses
 * (`StrongEmphasis` for `**`), whose delimiters are `markNode`; otherwise Folio generates the parser.
 */
export interface MarkSyntax {
  readonly delimiter: string
  readonly node?: string
  readonly markNode?: string
  /** The content is literal, as in `` `code` ``: nothing inside it is drawn. */
  readonly atomic?: boolean
}

export interface MarkConfig<Options, Storage> extends ExtensionConfig<Options, Storage>, DefinitionKeys {
  readonly syntax: MarkSyntax
}

/**
 * Define an inline mark. `Mark.create({ name: 'highlight', syntax: { delimiter: '==' } })`
 * generates the parser, the preview, `isActive('highlight')`, `toggleHighlight()`, and with
 * `shortcut` and `meta` the keymap and the metadata. Any key written in the config replaces the
 * generated one.
 */
export const Mark: {
  readonly create: <Options = DefinitionOptions, Storage = unknown>(
    config: MarkConfig<Options, Storage>,
  ) => Extension<Options, Storage>
} = {
  create<Options = DefinitionOptions, Storage = unknown>(
    config: MarkConfig<Options, Storage>,
  ): Extension<Options, Storage> {
    const { syntax, fields, className, ...own } = config
    const node = syntax.node ?? pascalCase(own.name)
    const markNode = syntax.markNode ?? `${node}Mark`
    const command = `toggle${pascalCase(own.name)}`
    const cls = className ?? `folio-${kebabCase(own.name)}`
    const pending = { open: syntax.delimiter, close: syntax.delimiter, node }
    const mark = { node, delimiter: syntax.delimiter }
    // With a selection, the whole selection gets the mark once, or loses it. In document mode, with
    // nothing selected, a toggle inside a word formats the word, and between words the text typed next.
    const toggle = (props: CommandProps): boolean => {
      const sel = props.state.selection.main
      if (props.state.doc.lineAt(sel.from).number !== props.state.doc.lineAt(sel.to).number) {
        props.dispatch?.(toggleMarkLines(props.state, mark, sel))
        return true
      }
      const word = props.editor.mode === 'document' && sel.empty ? wordAround(props.state, sel.head) : null
      if (word) {
        const spec = toggleMarkSpec(props.state, mark, word)
        props.dispatch?.({
          ...spec,
          selection: EditorSelection.cursor(props.state.changes(spec.changes ?? []).mapPos(sel.head, 1)),
        })
        return true
      }
      if (props.editor.mode === 'document' && sel.empty) return togglePending(props, pending)
      if (sel.empty || syntax.atomic === true) return toggleWrap(props, syntax.delimiter)
      props.dispatch?.(toggleMarkSpec(props.state, mark, sel))
      return true
    }
    const commands = { [command]: () => inline(toggle) }
    const generated: ExtensionConfig<Options, Storage> = {
      name: own.name,
      ...(syntax.node === undefined && { addMarkdownSyntax: () => [delimiterSyntax(node, syntax.delimiter)] }),
      addPreview() {
        const attrs = mergeAttributes({ class: cls }, htmlAttributes(this.options))
        return {
          [node]: ctx => {
            ctx.inlineMark(attrs, markNode)
            if (syntax.atomic === true) ctx.skipChildren()
          },
        }
      },
      addSyntaxNodes: () => ({ [own.name]: { node, ...(fields && { fields }) } }),
      addCommands: () => (isCommands(commands) ? commands : {}),
      ...generatedUi<Options, Storage>(own.name, config, command),
    }
    return Extension.create<Options, Storage>({ ...generated, ...own })
  },
}
