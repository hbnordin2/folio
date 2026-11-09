import type { Editor, HeadingLevel } from '@folio-editor/core'
import { TableGrid } from './insert-menu.tsx'
import { featureItem, type MenuNode, separator, submenu, type TopMenu, tidy } from './menu-tree.ts'

// Keyed by tag name so the levels are named values rather than bare numbers.
const LEVELS: readonly HeadingLevel[] = Object.values({ h1: 1, h2: 2, h3: 3, h4: 4, h5: 5, h6: 6 } as const)

/** A feature's toggle, such as `toggleBold`, run on the focused editor. */
const toggle = (editor: Editor, name: string) => (): void => {
  editor.chain().focus().toggleNode(name).run()
}

const tableItems = (editor: Editor): MenuNode[] =>
  editor.getMeta('table')
    ? [
        {
          kind: 'sub',
          label: 'Table',
          icon: 'table',
          items: [
            {
              kind: 'custom',
              label: 'Table size',
              render: close => (
                <TableGrid
                  onPick={(columns, rows) => {
                    close()
                    editor
                      .chain()
                      .focus()
                      .insertTable({ columns, rows: Math.max(1, rows - 1) })
                      .run()
                  }}
                />
              ),
            },
          ],
        },
      ]
    : []

/** Docs' Insert menu, with Docs' "Building blocks" holding the callout and the code block. */
export const insertMenu = (editor: Editor): TopMenu => ({
  label: 'Insert',
  items: tidy([
    ...featureItem(editor, 'image', () => editor.commands.openDialog('image'), { label: 'Image…' }),
    ...(editor.getMeta('image')
      ? [
          {
            kind: 'item' as const,
            label: 'Audio or video…',
            icon: 'video',
            run: () => editor.commands.openDialog('media'),
          },
        ]
      : []),
    ...tableItems(editor),
    ...submenu('Building blocks', [
      ...featureItem(editor, 'callout', toggle(editor, 'callout')),
      ...featureItem(editor, 'codeBlock', toggle(editor, 'codeBlock')),
    ]),
    separator,
    ...featureItem(editor, 'horizontalRule', () => editor.chain().focus().setHorizontalRule().run(), {
      label: 'Horizontal line',
    }),
    ...featureItem(editor, 'emoji', () => editor.commands.openDialog('emoji'), { label: 'Emoji…' }),
    ...(editor.can().insertFrontmatter()
      ? featureItem(editor, 'frontmatter', () => editor.commands.insertFrontmatter())
      : []),
    ...featureItem(editor, 'footnote', () => editor.chain().focus().insertFootnote().run()),
    ...featureItem(editor, 'mathematics', () => editor.chain().focus().insertMarkdown('$$\n\n$$').run(), {
      label: 'Equation',
    }),
    separator,
    ...featureItem(editor, 'link', () => editor.commands.openLinkEditor()),
  ]),
})

const paragraphStyles = (editor: Editor): MenuNode[] =>
  submenu('Paragraph styles', [
    ...featureItem(editor, 'paragraph', () => editor.chain().focus().setParagraph().run(), { label: 'Normal text' }),
    ...LEVELS.flatMap(level =>
      featureItem(editor, `heading${String(level)}`, () => editor.chain().focus().setHeading({ level }).run(), {
        label: `Heading ${String(level)}`,
      }),
    ),
    separator,
    ...featureItem(editor, 'blockquote', toggle(editor, 'blockquote')),
  ])

/** Docs' Format menu: text, paragraph styles, indent, lists and clear formatting. */
export const formatMenu = (editor: Editor): TopMenu => ({
  label: 'Format',
  items: tidy([
    ...submenu(
      'Text',
      ['bold', 'italic', 'strike', 'highlight', 'code'].flatMap(name =>
        featureItem(editor, name, toggle(editor, name)),
      ),
      'bold',
    ),
    ...paragraphStyles(editor),
    ...submenu(
      'Align & indent',
      [
        ...featureItem(editor, 'indent', () => editor.commands.indent()),
        ...featureItem(editor, 'outdent', () => editor.commands.outdent()),
      ],
      'indent-increase',
    ),
    ...submenu(
      'Bullets & numbering',
      [
        ...featureItem(editor, 'bulletList', toggle(editor, 'bulletList'), { label: 'Bulleted list' }),
        ...featureItem(editor, 'orderedList', toggle(editor, 'orderedList')),
        ...featureItem(editor, 'taskList', toggle(editor, 'taskList'), { label: 'Checklist' }),
      ],
      'list',
    ),
    separator,
    ...featureItem(editor, 'clearFormatting', () => editor.chain().focus().clearFormatting().run()),
  ]),
})
