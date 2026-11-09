import { WidgetType } from '@codemirror/view'
import type { Input } from '@lezer/common'
import type { MarkdownConfig } from '@lezer/markdown'
import { Node } from '../../definition/node.ts'
import type { Extension } from '../../extension/extension.ts'
import type { PreviewContext } from '../../preview/preview-context.ts'
import { type FrontmatterBlock, parseFrontmatter, settingProperty } from './frontmatter-lines.ts'

declare module '@folio-editor/core' {
  interface Commands<ReturnType> {
    frontmatter: {
      /** Set a property, changing only its line. False when the block has lines the panel cannot read. */
      setProperty: (name: string, value: string) => ReturnType
      removeProperty: (name: string) => ReturnType
      /** Start a block of properties at the top of a document that has none. */
      insertFrontmatter: () => ReturnType
    }
  }
}

const OPENING_LINE = /^---[ \t]*$/
const NEW_BLOCK = '---\ntitle: \n---\n\n'

const isInput = (value: unknown): value is Input => typeof value === 'object' && value !== null && 'read' in value

/** A `---` block on the document's first line, which CommonMark reads as a rule and a heading. */
const frontmatterSyntax: MarkdownConfig = {
  defineNodes: [{ name: 'Frontmatter', block: true }],
  parseBlock: [
    {
      name: 'Frontmatter',
      before: 'HorizontalRule',
      parse(cx, line) {
        if (cx.lineStart !== 0 || !OPENING_LINE.test(line.text)) return false
        // A rule unless something closes it, so the parser has to look ahead of the lines it has reached.
        const input: unknown = Reflect.get(cx, 'input')
        if (!isInput(input)) return false
        const block = parseFrontmatter(input.read(0, input.length))
        if (!block) return false
        while (cx.lineStart < block.closeFrom && cx.nextLine()) {
          // Move to the closing line.
        }
        cx.addElement(cx.elt('Frontmatter', 0, block.to))
        cx.nextLine()
        return true
      },
    },
  ],
}

/** A read-only panel, for editors without `FrontmatterWithView`. */
class PropertiesWidget extends WidgetType {
  readonly source: string

  constructor(source: string) {
    super()
    this.source = source
  }

  override eq(other: PropertiesWidget): boolean {
    return other.source === this.source
  }

  toDOM(): HTMLElement {
    const panel = document.createElement('div')
    panel.className = 'folio-properties'
    const block = parseFrontmatter(this.source)
    if (block?.simple !== true) {
      const raw = document.createElement('pre')
      raw.textContent = this.source
      panel.append(raw)
      return panel
    }
    for (const { name, value } of block.properties) {
      const row = document.createElement('div')
      const key = document.createElement('span')
      key.className = 'folio-property-name'
      key.textContent = name
      const text = document.createElement('span')
      text.textContent = value
      row.append(key, text)
      panel.append(row)
    }
    return panel
  }
}

const drawFrontmatter = (ctx: PreviewContext): void => {
  ctx.skipChildren()
  if (ctx.exporting) ctx.collapse(ctx.from, ctx.to)
  else if (!ctx.touched) ctx.replace(ctx.from, ctx.to, new PropertiesWidget(ctx.text), { block: true })
}

/** The simple block that opens `doc`, or `null`. */
const editableBlock = (doc: string): FrontmatterBlock | null => {
  const block = parseFrontmatter(doc)
  return block?.simple === true ? block : null
}

/** YAML frontmatter, drawn as a panel of properties. */
export const Frontmatter: Extension = Node.create({
  name: 'frontmatter',
  syntax: { node: 'Frontmatter' },
  fields: { source: { read: ({ node, state }) => state.sliceDoc(node.from, node.to) } },
  addMeta: () => ({ frontmatter: { label: 'Properties', icon: 'list-tree', group: 'Insert' } }),
  addMarkdownSyntax: () => [frontmatterSyntax],
  addPreview: () => ({ Frontmatter: { block: true, handle: drawFrontmatter } }),
  addCommands: () => ({
    setProperty:
      (name, value) =>
      ({ state, dispatch }) => {
        const block = editableBlock(state.doc.toString())
        const changes = block && settingProperty(block, name, value)
        if (!changes) return false
        dispatch?.({ changes, userEvent: 'input.properties' })
        return true
      },
    removeProperty:
      name =>
      ({ state, dispatch }) => {
        const found = editableBlock(state.doc.toString())?.properties.find(p => p.name === name)
        if (!found) return false
        dispatch?.({ changes: { from: found.from, to: found.to + 1 }, userEvent: 'input.properties' })
        return true
      },
    insertFrontmatter:
      () =>
      ({ state, dispatch }) => {
        if (parseFrontmatter(state.doc.toString())) return false
        dispatch?.({ changes: { from: 0, insert: NEW_BLOCK }, userEvent: 'input.properties' })
        return true
      },
  }),
})
