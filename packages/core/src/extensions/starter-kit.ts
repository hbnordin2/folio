import { type AnyExtension, Extension } from '../extension/extension.ts'
import { BlockCommands } from './block-commands/block-commands.ts'
import type { BlockOptions, RawHtmlOptions } from './blocks.ts'
import { Blockquote, Escape, HorizontalRule, RawHtml } from './blocks.ts'
import type { CalloutOptions } from './callout.ts'
import { Callout } from './callout.ts'
import type { CodeBlockOptions } from './code-block.ts'
import { CodeBlock } from './code-block.ts'
import { DocsKeymap } from './docs-keymap.ts'
import { Find } from './find.ts'
import { Footnote } from './footnote/footnote.ts'
import { FormatPainter } from './format-painter.ts'
import { Frontmatter } from './frontmatter/frontmatter.ts'
import type { HeadingOptions } from './heading.ts'
import { Heading } from './heading.ts'
import type { HistoryOptions } from './history.ts'
import { History } from './history.ts'
import type { ImageOptions } from './image.ts'
import { Image } from './image.ts'
import type { MarkOptions } from './inline-marks.ts'
import { Bold, Code, Highlight, Italic, Strike } from './inline-marks.ts'
import type { LinkOptions } from './link.ts'
import { Link } from './link.ts'
import type { ListItemOptions } from './list-item.ts'
import { ListItem } from './list-item.ts'
import { BulletList, ListKeymap, OrderedList, TaskList } from './lists.ts'
import { MarkdownPaste } from './paste/markdown-paste.ts'
import type { TableOptions } from './table/table.ts'
import { Table } from './table/table.ts'

/** Each key takes `false` to leave that extension out, or options to configure it. */
export interface StarterKitOptions {
  readonly bold?: false | Partial<MarkOptions>
  readonly italic?: false | Partial<MarkOptions>
  readonly strike?: false | Partial<MarkOptions>
  readonly code?: false | Partial<MarkOptions>
  readonly highlight?: false | Partial<MarkOptions>
  readonly link?: false | Partial<LinkOptions>
  readonly heading?: false | Partial<HeadingOptions>
  readonly blockquote?: false | Partial<BlockOptions>
  readonly callout?: false | Partial<CalloutOptions>
  readonly listItem?: false | Partial<ListItemOptions>
  readonly bulletList?: false
  readonly orderedList?: false
  readonly taskList?: false
  readonly listKeymap?: false
  readonly codeBlock?: false | Partial<CodeBlockOptions>
  readonly horizontalRule?: false | Partial<BlockOptions>
  readonly image?: false | Partial<ImageOptions>
  readonly table?: false | Partial<TableOptions>
  readonly escape?: false
  readonly rawHtml?: false | Partial<RawHtmlOptions>
  readonly markdownPaste?: false
  readonly history?: false | Partial<HistoryOptions>
  readonly docsKeymap?: false
  readonly find?: false
  readonly formatPainter?: false
  readonly blockCommands?: false
  readonly footnote?: false
  readonly frontmatter?: false
}

const KIT: Readonly<Record<keyof StarterKitOptions, AnyExtension>> = {
  bold: Bold,
  italic: Italic,
  strike: Strike,
  code: Code,
  highlight: Highlight,
  link: Link,
  heading: Heading,
  blockquote: Blockquote,
  callout: Callout,
  listItem: ListItem,
  bulletList: BulletList,
  orderedList: OrderedList,
  taskList: TaskList,
  listKeymap: ListKeymap,
  codeBlock: CodeBlock,
  horizontalRule: HorizontalRule,
  image: Image,
  table: Table,
  escape: Escape,
  rawHtml: RawHtml,
  markdownPaste: MarkdownPaste,
  history: History,
  docsKeymap: DocsKeymap,
  find: Find,
  formatPainter: FormatPainter,
  blockCommands: BlockCommands,
  footnote: Footnote,
  frontmatter: Frontmatter,
}

/**
 * Every extension of the Folio dialect, configured for writing. Menus, the drag handle, the
 * placeholder, counts and math are separate, as in TipTap.
 */
export const StarterKit: Extension<StarterKitOptions> = Extension.create<StarterKitOptions>({
  name: 'starterKit',
  addOptions: () => ({}),
  addExtensions: function () {
    const options = this.options
    return Object.entries(KIT).flatMap(([key, ext]): AnyExtension[] => {
      const setting: unknown = Reflect.get(options, key)
      if (setting === false) return []
      return [typeof setting === 'object' && setting !== null ? ext.configure(setting) : ext]
    })
  },
})
